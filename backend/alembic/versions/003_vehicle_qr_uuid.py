"""Vehicle QR code column expansion: String(20) -> String(40) for UUID support.

Revision ID: 003_vehicle_qr_uuid
Down revision: 002_add_postgis

Why: QR codes are migrated from QR-{8 hex chars} (32-bit entropy) to
     QR-{uuid4} (122-bit entropy), which requires 39 characters.
     All existing short codes continue to work — backward compatible.
"""
from alembic import op
import sqlalchemy as sa

revision = '003_vehicle_qr_uuid'
down_revision = '002_add_postgis'
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Widen the qr_code column to accommodate UUID format (39 chars + margin)
    op.alter_column(
        'vehicles',
        'qr_code',
        type_=sa.String(40),
        existing_type=sa.String(20),
        existing_nullable=False,
    )
    # Note: Existing short QR codes (QR-XXXXXXXX) remain valid.
    # The bystander router accepts both UUID and legacy hex formats.


def downgrade() -> None:
    # Warning: if any UUID-format QR codes exist (length > 20),
    # this downgrade will fail. Truncate or delete them first.
    op.alter_column(
        'vehicles',
        'qr_code',
        type_=sa.String(20),
        existing_type=sa.String(40),
        existing_nullable=False,
    )
