from datetime import datetime
from sqlalchemy import Column, Integer, String, Float, Text, DateTime, Boolean, CheckConstraint, ForeignKey, Numeric
from sqlalchemy.orm import relationship
from .database import Base

class Service(Base):
    __tablename__ = "services"
    __table_args__ = (CheckConstraint("price_per_unit > 0",name="ck_services_positive_price"),
        CheckConstraint("unit IN ('м²', 'м³', 'пог. м', 'шт.')",name="ck_services_valid_unit"))

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(150), nullable=False)
    category = Column(String(100), nullable=False)
    description = Column(Text, nullable=False)
    price_per_unit = Column(Numeric(12, 2), nullable=False)
    unit = Column(String(20),nullable=False,default="м²",server_default="м²")
    image_url = Column(String(255), default="/images/default-service.jpg")


class Project(Base):
    __tablename__ = "projects"
    id = Column(Integer, primary_key=True, index=True)
    application_id = Column(Integer, ForeignKey("applications.id", ondelete="SET NULL"), unique=True, nullable=True)
    title = Column(String(150), nullable=False)
    location = Column(String(150), nullable=True)
    area_sqm = Column(Float, nullable=True)
    description = Column(Text, nullable=False)
    image_url = Column(String(255), nullable=True)
    quantity = Column(Numeric(10, 2), nullable=True)
    unit = Column(String(20), nullable=True)
    is_published = Column(Boolean, nullable=False, default=False, server_default="false")
    application = relationship("Application", back_populates="project")
    images = relationship("ProjectImage", back_populates="project", cascade="all, delete-orphan", order_by="ProjectImage.sort_order")


class Application(Base):
    __tablename__ = "applications"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", name="fk_applications_user_id"), nullable=True, index=True)
    service_id = Column(Integer,ForeignKey("services.id",name="fk_applications_service_id",ondelete="SET NULL"),nullable=True)
    service_title = Column(String(150), nullable=True)
    quantity = Column(Numeric(10, 2), nullable=True)
    unit = Column(String(20), nullable=True)
    client_name = Column(String(100), nullable=False)
    phone = Column(String(30), nullable=False)
    email = Column(String(100), nullable=True)
    description = Column(Text, nullable=False)
    estimated_cost = Column(Numeric(20, 2), nullable=True)
    status = Column(String(30), default="Новая заявка")
    created_at = Column(DateTime, default=datetime.utcnow)
    project = relationship("Project", back_populates="application", uselist=False)


class ProjectImage(Base):
    __tablename__ = "project_images"
    id = Column(Integer, primary_key=True)
    project_id = Column(Integer, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    image_url = Column(String(255), nullable=False)
    is_cover = Column(Boolean, nullable=False, default=False, server_default="false")
    sort_order = Column(Integer, nullable=False, default=0, server_default="0")
    project = relationship("Project", back_populates="images")


class User(Base):
    __tablename__ = "users"
    __table_args__ = (CheckConstraint("discount_percent BETWEEN 0 AND 100",name="ck_users_discount_percent"),)
    id = Column(Integer, primary_key=True)
    name = Column(String(100), nullable=False)
    email = Column(String(100), nullable=False, unique=True)
    password_hash = Column(String, nullable=False)
    role = Column(String, nullable=False, default="user")
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    discount_percent = Column(Integer, nullable=False, default=0, server_default="0")




