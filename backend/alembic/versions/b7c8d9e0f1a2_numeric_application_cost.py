"""Use exact numeric type for application costs."""
from alembic import op
import sqlalchemy as sa

revision = "b7c8d9e0f1a2"
down_revision = "9f2a4b1c7d8e"
branch_labels = None
depends_on = None

def upgrade():
    op.alter_column("applications", "estimated_cost", existing_type=sa.Float(), type_=sa.Numeric(20, 2), postgresql_using="estimated_cost::numeric(20,2)")

def downgrade():
    op.alter_column("applications", "estimated_cost", existing_type=sa.Numeric(20, 2), type_=sa.Float(), postgresql_using="estimated_cost::double precision")
