"""portfolio workflow, application snapshots and project images"""
from alembic import op
import sqlalchemy as sa

revision = "9f2a4b1c7d8e"
down_revision = "e84aac45ee3d"
branch_labels = None
depends_on = None

def upgrade():
    op.add_column("applications", sa.Column("service_id", sa.Integer(), nullable=True))
    op.add_column("applications", sa.Column("service_title", sa.String(150), nullable=True))
    op.add_column("applications", sa.Column("quantity", sa.Numeric(10, 2), nullable=True))
    op.add_column("applications", sa.Column("unit", sa.String(20), nullable=True))
    op.create_foreign_key("fk_applications_service_id", "applications", "services", ["service_id"], ["id"], ondelete="SET NULL")
    op.add_column("projects", sa.Column("application_id", sa.Integer(), nullable=True))
    op.add_column("projects", sa.Column("quantity", sa.Numeric(10, 2), nullable=True))
    op.add_column("projects", sa.Column("unit", sa.String(20), nullable=True))
    op.alter_column("projects", "location", nullable=True)
    op.alter_column("projects", "area_sqm", nullable=True)
    op.alter_column("projects", "image_url", nullable=True)
    op.create_unique_constraint("uq_projects_application_id", "projects", ["application_id"])
    op.create_foreign_key("fk_projects_application_id", "projects", "applications", ["application_id"], ["id"], ondelete="SET NULL")
    op.create_table("project_images",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("project_id", sa.Integer(), nullable=False),
        sa.Column("image_url", sa.String(255), nullable=False),
        sa.Column("is_cover", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("sort_order", sa.Integer(), nullable=False, server_default="0"),
        sa.ForeignKeyConstraint(["project_id"], ["projects.id"], ondelete="CASCADE"))
    op.execute("UPDATE applications a SET service_title=s.title, unit=s.unit FROM services s WHERE a.service_id=s.id")
    op.execute("INSERT INTO project_images(project_id,image_url,is_cover,sort_order) SELECT id,image_url,true,0 FROM projects WHERE image_url IS NOT NULL AND image_url <> ''")
    op.execute("""INSERT INTO projects(application_id,title,description,quantity,unit,area_sqm,is_published)
        SELECT a.id, COALESCE(a.service_title, 'Проект по заявке №' || a.id), a.description, a.quantity, a.unit,
        CASE WHEN a.unit='м²' THEN a.quantity ELSE NULL END, false
        FROM applications a WHERE a.status='Завершена' AND NOT EXISTS
        (SELECT 1 FROM projects p WHERE p.application_id=a.id)""")

def downgrade():
    op.drop_table("project_images")
    op.drop_constraint("fk_projects_application_id", "projects", type_="foreignkey")
    op.drop_constraint("uq_projects_application_id", "projects", type_="unique")
    op.drop_column("projects", "application_id"); op.drop_column("projects", "quantity"); op.drop_column("projects", "unit")
    op.alter_column("projects", "location", nullable=False); op.alter_column("projects", "area_sqm", nullable=False); op.alter_column("projects", "image_url", nullable=False)
    op.drop_constraint("fk_applications_service_id", "applications", type_="foreignkey")
    for c in ("service_id", "service_title", "quantity", "unit"): op.drop_column("applications", c)
