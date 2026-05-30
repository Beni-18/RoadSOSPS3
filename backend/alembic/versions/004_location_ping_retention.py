"""GPS location_pings table with automatic daily cleanup support.

Revision ID: 004_location_ping_retention
Down revision: 003_vehicle_qr_uuid

Adds:
  - location_pings table for GPS tracking data
  - Indexes optimised for the 24-hour cleanup job (created_at)
  - Indexes for per-user and per-incident queries
"""
from alembic import op
import sqlalchemy as sa

revision = '004_location_ping_retention'
down_revision = '003_vehicle_qr_uuid'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        'location_pings',
        sa.Column('id', sa.String(36), primary_key=True),
        sa.Column('user_id', sa.String(36), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False),
        sa.Column('incident_id', sa.String(20), sa.ForeignKey('incidents.id', ondelete='SET NULL'), nullable=True),
        sa.Column('lat', sa.Float(), nullable=False),
        sa.Column('lng', sa.Float(), nullable=False),
        sa.Column('accuracy_m', sa.Float()),
        sa.Column('speed_mps', sa.Float()),
        sa.Column('heading_deg', sa.Float()),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )

    # Primary cleanup index: allows efficient batch DELETE by age
    op.create_index(
        'ix_location_pings_created',
        'location_pings',
        ['created_at'],
    )

    # Per-user queries (history, last known location)
    op.create_index(
        'ix_location_pings_user_created',
        'location_pings',
        ['user_id', 'created_at'],
    )

    # Per-incident replay (route reconstruction)
    op.create_index(
        'ix_location_pings_incident',
        'location_pings',
        ['incident_id'],
    )


def downgrade() -> None:
    op.drop_index('ix_location_pings_incident', table_name='location_pings')
    op.drop_index('ix_location_pings_user_created', table_name='location_pings')
    op.drop_index('ix_location_pings_created', table_name='location_pings')
    op.drop_table('location_pings')
