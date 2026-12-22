import logging
from pathlib import Path
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from .rate_limit import limiter
from typing import List
from fastapi import FastAPI, Depends, HTTPException, UploadFile, File, Request
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session, selectinload
from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from app.security import (hash_password, verify_password, create_access_token)
from app.dependencies import get_current_user, require_admin, get_optional_current_user
from .calculator import calculate_cost
from . import models, schemas
from .database import get_db
from .uploads import UPLOAD_DIR, save_image
from . import uploads


app = FastAPI(title="СтройПрофи Москва API")

app.state.limiter = limiter

app.add_exception_handler(
    RateLimitExceeded,
    _rate_limit_exceeded_handler
)

app.mount("/uploads",StaticFiles(directory=str(UPLOAD_DIR)),name="uploads")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000"],
    allow_methods=["GET", "POST", "PATCH", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],)

logger = logging.getLogger(__name__)


@app.exception_handler(SQLAlchemyError)
async def database_exception_handler(
    request: Request,
    exc: SQLAlchemyError
):
    logger.error(
        "Database error: %s",
        type(exc).__name__
    )

    return JSONResponse(
        status_code=500,
        content={
            "detail": "Ошибка базы данных. Попробуйте позже"
        }
    )

@app.get("/api/services",
         response_model=List[schemas.ServiceOut],
         )
def list_services(db: Session = Depends(get_db)):
    return db.query(models.Service).all()


@app.get("/api/projects",
          response_model=List[schemas.PublicProjectOut],
         )
def list_projects(db: Session = Depends(get_db)):
    projects = db.scalars(select(models.Project).options(selectinload(models.Project.images)).where(models.Project.is_published.is_(True))).all()
    result = []
    for project in projects:
        output = schemas.PublicProjectOut.model_validate(project)
        output.images = sorted(output.images, key=lambda image: (not image.is_cover, image.sort_order, image.id))
        cover = next((image for image in output.images if image.is_cover), None)
        if cover:
            output.image_url = cover.image_url
        result.append(output)
    return result


@app.post("/api/applications",
          response_model=schemas.ApplicationOut,
          )
@limiter.limit("5/minute")
def create_application(request: Request,
    payload: schemas.ApplicationCreate,
    db: Session = Depends(get_db),
    current_user: models.User | None = Depends(
        get_optional_current_user
    )
):
    estimated_cost = None

    if (payload.service_id is None) != (payload.quantity is None):
        raise HTTPException(
            status_code=422,
            detail="Необходимо указать услугу и количество"
        )

    if payload.service_id is not None:
        service = db.get(models.Service, payload.service_id)

        if service is None:
            raise HTTPException(
                status_code=404,
                detail="Услуга не найдена"
            )

        discount_percent = (
            current_user.discount_percent
            if current_user else 0
        )

        result = calculate_cost(
            price_per_unit=service.price_per_unit,
            quantity=payload.quantity,
            discount_percent=discount_percent
        )

        estimated_cost = result["total"]

    new_app = models.Application(
        **payload.model_dump(exclude={"service_id", "quantity"}),
        user_id=current_user.id if current_user else None,
        service_id=service.id if payload.service_id is not None else None,
        service_title=service.title if payload.service_id is not None else None,
        quantity=payload.quantity,
        unit=service.unit if payload.service_id is not None else None,
        estimated_cost=estimated_cost
    )
    db.add(new_app)
    db.commit()
    db.refresh(new_app)
    return new_app


@app.post(
    "/api/auth/register",
    response_model=schemas.UserOut,
    status_code=201
)
@limiter.limit("5/minute")
def register(
    request: Request,
    user: schemas.UserCreate,
    db: Session = Depends(get_db)
):
    email = user.email.lower()

    existing_user = db.scalar(
        select(models.User).where(models.User.email == email)
    )

    if existing_user:
        raise HTTPException(
            status_code=409,
            detail="Пользователь с такой почтой уже существует"
        )

    new_user = models.User(
        name=user.name,
        email=email,
        password_hash=hash_password(user.password),
        role="user",
        is_active=True
    )

    db.add(new_user)

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Не удалось зарегистрировать пользователя"
        )

    db.refresh(new_user)

    return new_user


@app.post("/api/auth/login", response_model=schemas.Token)
@limiter.limit("10/minute")
def login(
    request: Request,
    user: schemas.UserLogin,
    db: Session = Depends(get_db)
):
    db_user = db.scalar(
        select(models.User).where(
            models.User.email == user.email.lower()
        )
    )

    if not db_user or not verify_password(
        user.password, db_user.password_hash
    ):
        raise HTTPException(
            status_code=401,
            detail="Неверная почта или пароль"
        )

    if not db_user.is_active:
        raise HTTPException(
            status_code=403,
            detail="Аккаунт заблокирован"
        )

    token = create_access_token(db_user.id)

    return schemas.Token(access_token=token)


@app.get("/api/auth/me", response_model=schemas.UserOut)
def get_me(
    current_user: models.User = Depends(get_current_user)
):
    return current_user


@app.get("/api/admin/check")
def check_admin(
    admin: models.User = Depends(require_admin)
):
    return {"message": "Доступ разрешён"}


@app.get("/api/admin/applications",
         response_model=List[schemas.ApplicationOut],
         dependencies=[Depends(require_admin)],
         )
def admin_list_applications(db: Session = Depends(get_db)):
    return db.query(models.Application).order_by(models.Application.created_at.desc()).all()


@app.patch("/api/admin/applications/{app_id}",
           response_model=schemas.ApplicationOut,
           dependencies=[Depends(require_admin)],
           )
def admin_update_status(app_id: int,
                        payload: schemas.StatusUpdate,
                        db: Session = Depends(get_db),
                        ):
    item = db.execute(
        select(models.Application)
        .where(models.Application.id == app_id)
        .with_for_update()
    ).scalar_one_or_none()
    if not item:
        raise HTTPException(status_code=404, detail="Заявка не найдена")
    item.status = payload.status
    if payload.status == "Завершена" and item.project is None:
        project = models.Project(
            application_id=item.id,
            title=item.service_title or f"Проект по заявке №{item.id}",
            description=item.description,
            quantity=item.quantity,
            unit=item.unit,
            area_sqm=float(item.quantity) if item.unit == "м²" and item.quantity is not None else None,
            is_published=False,
        )
        db.add(project)
    db.commit()
    db.refresh(item)
    return item


@app.get("/api/admin/projects",
    response_model=List[schemas.ProjectOut],
    dependencies=[Depends(require_admin)],
)
def admin_list_projects(db: Session = Depends(get_db)):
    query = select(models.Project).options(selectinload(models.Project.images)).order_by(models.Project.id.desc())

    return db.scalars(query).all()


@app.post("/api/admin/projects",
          response_model=schemas.ProjectOut,
          dependencies=[Depends(require_admin)],
)
def add_project(payload: schemas.ProjectCreate,
                db: Session = Depends(get_db),
):
    new_project = models.Project(**payload.model_dump())
    db.add(new_project)
    db.commit()
    db.refresh(new_project)
    return new_project


@app.patch("/api/admin/projects/{project_id}",
           response_model=schemas.ProjectOut,
           dependencies=[Depends(require_admin)],
)
def update_projects(project_id: int,
                    payload: schemas.ProjectUpdate,
                    db: Session = Depends(get_db)
):
    item = db.query(models.Project).filter(models.Project.id == project_id).first()

    if item is None:
        raise HTTPException(status_code=404, detail="Проект не найден")

    changes = payload.model_dump(exclude_unset=True)
    for field in ("title", "description", "is_published"):
        if field in changes and changes[field] is None:
            raise HTTPException(status_code=422, detail=f"Поле {field} не может быть null")
    for field, value in changes.items():
        setattr(item, field, value)
    if item.is_published:
        if item.application_id and not payload.public_description_checked:
            raise HTTPException(status_code=422, detail="Подтвердите проверку публичного описания и адреса")
        all_images_valid = all(_stored_image_exists(image.image_url) for image in item.images)
        stored_images = [image for image in item.images if _stored_image_exists(image.image_url)]
        legacy_exists = bool(item.image_url and _stored_image_exists(item.image_url))
        if (not item.title or not item.description or not item.location
                or not all_images_valid or (not stored_images and not legacy_exists)):
            raise HTTPException(status_code=422, detail="Для публикации нужны название, описание, адрес и фотография")
        if item.unit in ("м³", "пог. м", "шт."):
            valid_volume = item.quantity is not None
        else:
            valid_volume = item.area_sqm is not None or item.quantity is not None
        if not valid_volume:
            raise HTTPException(status_code=422, detail="Не указаны объём выполненных работ или площадь")
    db.commit()
    db.refresh(item)
    return item

def _stored_image_exists(image_url: str | None) -> bool:
    if not image_url or not image_url.startswith("/uploads/"):
        return False
    name = image_url.removeprefix("/uploads/")
    path = (uploads.UPLOAD_DIR / name).resolve()
    return Path(name).name == name and path.parent == uploads.UPLOAD_DIR.resolve() and path.is_file()

@app.post("/api/admin/projects/{project_id}/images", response_model=schemas.ProjectImageOut,
          dependencies=[Depends(require_admin)], status_code=201)
def add_project_image(project_id: int, image_url: str, db: Session = Depends(get_db)):
    project = db.execute(
        select(models.Project).where(models.Project.id == project_id).with_for_update()
    ).scalar_one_or_none()
    if not project:
        raise HTTPException(status_code=404, detail="Проект не найден")
    if not image_url.startswith("/uploads/"):
        raise HTTPException(status_code=422, detail="Недопустимый путь к фотографии")
    relative_name = image_url.removeprefix("/uploads/")
    candidate = (uploads.UPLOAD_DIR / relative_name).resolve()
    upload_root = uploads.UPLOAD_DIR.resolve()
    if candidate.parent != upload_root or not candidate.is_file() or Path(relative_name).name != relative_name:
        raise HTTPException(status_code=422, detail="Фотография не найдена в upload-хранилище")
    existing_images = db.execute(
        select(models.ProjectImage).where(models.ProjectImage.project_id == project_id)
        .with_for_update()
    ).scalars().all()
    image = models.ProjectImage(project_id=project_id, image_url=image_url,
                                is_cover=not bool(existing_images), sort_order=len(existing_images))
    db.add(image)
    if not project.image_url:
        project.image_url = image_url
    db.commit(); db.refresh(image)
    return image

@app.delete("/api/admin/project-images/{image_id}", dependencies=[Depends(require_admin)])
def delete_project_image(image_id: int, db: Session = Depends(get_db)):
    image_ref = db.get(models.ProjectImage, image_id)
    if not image_ref:
        raise HTTPException(status_code=404, detail="Фотография не найдена")
    project = db.execute(
        select(models.Project).where(models.Project.id == image_ref.project_id).with_for_update()
    ).scalar_one()
    images = db.execute(
        select(models.ProjectImage).where(models.ProjectImage.project_id == project.id)
        .with_for_update()
    ).scalars().all()
    image = next((item for item in images if item.id == image_id), None)
    if not image:
        raise HTTPException(status_code=404, detail="Фотография не найдена")
    if project.is_published and len(project.images) <= 1:
        raise HTTPException(status_code=422, detail="Сначала снимите проект с публикации")
    was_cover = image.is_cover
    remaining = [item for item in images if item.id != image.id]
    db.delete(image); db.flush()
    if remaining:
        cover = next((item for item in remaining if item.is_cover), None)
        if was_cover or cover is None:
            cover = remaining[0]
        for item in remaining:
            item.is_cover = item.id == cover.id
        project.image_url = cover.image_url
    else:
        project.image_url = None
    db.commit()
    return {"message": "Фотография удалена"}

@app.patch("/api/admin/project-images/{image_id}/cover", response_model=schemas.ProjectImageOut,
           dependencies=[Depends(require_admin)])
def set_project_cover(image_id: int, db: Session = Depends(get_db)):
    image_ref = db.get(models.ProjectImage, image_id)
    if not image_ref:
        raise HTTPException(status_code=404, detail="Фотография не найдена")
    project = db.execute(
        select(models.Project).where(models.Project.id == image_ref.project_id).with_for_update()
    ).scalar_one()
    images = db.execute(
        select(models.ProjectImage).where(models.ProjectImage.project_id == project.id)
        .with_for_update()
    ).scalars().all()
    image = next((item for item in images if item.id == image_id), None)
    if not image:
        raise HTTPException(status_code=404, detail="Фотография не найдена")
    db.execute(
        update(models.ProjectImage)
        .where(models.ProjectImage.project_id == project.id)
        .values(is_cover=False)
    )
    db.execute(
        update(models.ProjectImage)
        .where(models.ProjectImage.id == image.id)
        .values(is_cover=True)
    )
    project.image_url = image.image_url
    db.commit(); db.refresh(image)
    return image


@app.post("/api/admin/services",
          response_model=schemas.ServiceOut,
          dependencies=[Depends(require_admin)],
)
def admin_create_service(payload: schemas.ServiceCreate,
                         db: Session = Depends(get_db),
):
    srv = models.Service(**payload.model_dump())
    db.add(srv)
    db.commit()
    db.refresh(srv)
    return srv


@app.patch("/api/admin/services/{service_id}",
    response_model=schemas.ServiceOut,
    dependencies=[Depends(require_admin)]
)
def admin_update_service(service_id: int,
    payload: schemas.ServiceUpdate,
    db: Session = Depends(get_db)
):
    service = db.get(models.Service, service_id)

    if service is None:
        raise HTTPException(
            status_code=404,
            detail="Услуга не найдена"
        )

    changes = payload.model_dump(exclude_unset=True)

    for field, value in changes.items():
        if value is None:
            raise HTTPException(
                status_code=422,
                detail=f"Поле {field} не может быть null"
            )

    for field, value in changes.items():
        setattr(service, field, value)

    db.commit()
    db.refresh(service)

    return service


@app.delete("/api/admin/projects/{project_id}",
    dependencies=[Depends(require_admin)])
def admin_delete_project(
    project_id: int,
    db: Session = Depends(get_db)
):
    project = db.get(models.Project, project_id)

    if project is None:
        raise HTTPException(
            status_code=404,
            detail="Проект не найден"
        )

    db.delete(project)
    db.commit()

    return {"message": "Проект успешно удалён"}


@app.delete("/api/admin/services/{service_id}",
            dependencies=[Depends(require_admin)],)
def delete_service(service_id: int, db: Session = Depends(get_db)):
    service = db.query(models.Service).filter(
        models.Service.id == service_id).first()

    if not service:
        raise HTTPException(status_code=404, detail= "услуга не найденна")
    db.delete(service)
    db.commit()
    return {"message": "Услуга удаленна"}


@app.get("/api/admin/users",
    response_model=List[schemas.UserOut],
    dependencies=[Depends(require_admin)]
)
def admin_list_users(db: Session = Depends(get_db)):
    query = select(models.User).where(
        models.User.role == "user"
    )

    return db.scalars(query).all()


@app.patch("/api/admin/users/{user_id}/discount",
    response_model=schemas.UserOut,
    dependencies=[Depends(require_admin)]
)
def admin_update_discount(user_id: int,
    payload: schemas.DiscountUpdate,
    db: Session = Depends(get_db)
):
    user = db.get(models.User, user_id)

    if user is None or user.role != "user":
        raise HTTPException(
            status_code=404,
            detail="Клиент не найден"
        )

    user.discount_percent = payload.discount_percent

    db.commit()
    db.refresh(user)

    return user


@app.get("/api/admin/users/{user_id}/applications",
    response_model=List[schemas.ApplicationOut],
    dependencies=[Depends(require_admin)]
)
def admin_user_applications(user_id: int,
    db: Session = Depends(get_db)
):
    user = db.get(models.User, user_id)

    if user is None or user.role != "user":
        raise HTTPException(
            status_code=404,
            detail="Клиент не найден"
        )

    query = (
        select(models.Application)
        .where(models.Application.user_id == user_id)
        .order_by(models.Application.created_at.desc())
    )

    return db.scalars(query).all()


@app.post("/api/calculator", response_model=schemas.CalculatorResponse)
def calculate(
    payload: schemas.CalculatorRequest,
    db: Session = Depends(get_db),
    current_user: models.User | None = Depends(get_optional_current_user)
):
    service = db.get(models.Service, payload.service_id)

    if service is None:
        raise HTTPException(
            status_code=404,
            detail="Услуга не найдена"
        )

    discount_percent = (
        current_user.discount_percent
        if current_user else 0
    )

    result = calculate_cost(
        price_per_unit=service.price_per_unit,
        quantity=payload.quantity,
        discount_percent=discount_percent
    )

    return {
        "service_id": service.id,
        "service_title": service.title,
        "unit": service.unit,
        "quantity": payload.quantity,
        "price_per_unit": service.price_per_unit,
        **result
    }

@app.post("/api/admin/upload",
    dependencies=[Depends(require_admin)],
    status_code=201
)
async def upload_image(
    file: UploadFile = File(...)
):
    image_url = await save_image(file)

    return {"image_url": image_url}
