"""Initial schema — all tables.

Revision ID: 001_initial
"""
from alembic import op
import sqlalchemy as sa

revision = '001_initial'
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Enable PostGIS
    op.execute("CREATE EXTENSION IF NOT EXISTS postgis;")
    op.execute('CREATE EXTENSION IF NOT EXISTS "uuid-ossp";')

    op.create_table('users',
        sa.Column('id', sa.String(36), primary_key=True),
        sa.Column('phone', sa.String(20), nullable=False),
        sa.Column('name', sa.String(100)),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column('is_active', sa.Boolean(), default=True),
        sa.Column('fcm_token', sa.String(500)),
    )
    op.create_index('ix_users_phone', 'users', ['phone'], unique=True)

    op.create_table('medical_profiles',
        sa.Column('id', sa.String(36), primary_key=True),
        sa.Column('user_id', sa.String(36), sa.ForeignKey('users.id', ondelete='CASCADE'), unique=True),
        sa.Column('blood_group', sa.String(5)),
        sa.Column('allergies', sa.JSON(), default=list),
        sa.Column('conditions', sa.JSON(), default=list),
        sa.Column('medications', sa.JSON(), default=list),
        sa.Column('insurance_no', sa.String(100)),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
    )

    op.create_table('emergency_contacts',
        sa.Column('id', sa.String(36), primary_key=True),
        sa.Column('user_id', sa.String(36), sa.ForeignKey('users.id', ondelete='CASCADE')),
        sa.Column('name', sa.String(100), nullable=False),
        sa.Column('phone', sa.String(20), nullable=False),
        sa.Column('relationship', sa.String(50)),
        sa.Column('whatsapp_enabled', sa.Boolean(), default=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
    )

    op.create_table('vehicles',
        sa.Column('id', sa.String(36), primary_key=True),
        sa.Column('user_id', sa.String(36), sa.ForeignKey('users.id', ondelete='CASCADE')),
        sa.Column('type', sa.String(20), default='car'),
        sa.Column('make', sa.String(50)),
        sa.Column('model', sa.String(50)),
        sa.Column('registration_no', sa.String(20)),
        sa.Column('qr_code', sa.String(20), unique=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
    )
    op.create_index('ix_vehicles_qr', 'vehicles', ['qr_code'], unique=True)

    op.create_table('incidents',
        sa.Column('id', sa.String(20), primary_key=True),
        sa.Column('user_id', sa.String(36), sa.ForeignKey('users.id')),
        sa.Column('device_id', sa.String(100)),
        sa.Column('triggered_by', sa.String(20), default='auto_ml'),
        sa.Column('severity_score', sa.Float()),
        sa.Column('severity_tier', sa.String(20)),
        sa.Column('lat', sa.Float()),
        sa.Column('lng', sa.Float()),
        sa.Column('plus_code', sa.String(20)),
        sa.Column('road_name', sa.String(200)),
        sa.Column('accuracy_m', sa.Float()),
        sa.Column('status', sa.String(20), default='active'),
        sa.Column('dispatched_to', sa.JSON(), default=list),
        sa.Column('contacts_notified', sa.Integer(), default=0),
        sa.Column('vehicle_id', sa.String(36), sa.ForeignKey('vehicles.id')),
        sa.Column('sensor_snapshot', sa.JSON()),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column('resolved_at', sa.DateTime(timezone=True)),
        sa.Column('resolution_type', sa.String(20)),
    )
    op.create_index('ix_incidents_user', 'incidents', ['user_id'])
    op.create_index('ix_incidents_status', 'incidents', ['status'])
    op.create_index('ix_incidents_created', 'incidents', ['created_at'])

    op.create_table('incident_events',
        sa.Column('id', sa.String(36), primary_key=True),
        sa.Column('incident_id', sa.String(20), sa.ForeignKey('incidents.id')),
        sa.Column('event_type', sa.String(50)),
        sa.Column('channel', sa.String(50)),
        sa.Column('recipient', sa.String(100)),
        sa.Column('status', sa.String(20)),
        sa.Column('metadata', sa.JSON()),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
    )
    op.create_index('ix_incident_events_incident', 'incident_events', ['incident_id'])

    op.create_table('otp_codes',
        sa.Column('id', sa.String(36), primary_key=True),
        sa.Column('phone', sa.String(20)),
        sa.Column('code', sa.String(6)),
        sa.Column('expires_at', sa.DateTime(timezone=True)),
        sa.Column('used', sa.Boolean(), default=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
    )
    op.create_index('ix_otp_phone', 'otp_codes', ['phone'])

    op.create_table('emergency_services',
        sa.Column('id', sa.String(50), primary_key=True),
        sa.Column('name', sa.String(200)),
        sa.Column('type', sa.String(50)),
        sa.Column('sub_type', sa.String(50)),
        sa.Column('lat', sa.Float(), nullable=False),
        sa.Column('lng', sa.Float(), nullable=False),
        sa.Column('phone', sa.String(50)),
        sa.Column('address', sa.Text()),
        sa.Column('country_code', sa.String(2), default='IN'),
        sa.Column('verified', sa.Boolean(), default=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
    )
    op.create_index('ix_services_type', 'emergency_services', ['type'])
    op.create_index('ix_services_country', 'emergency_services', ['country_code'])

    op.create_table('hazards',
        sa.Column('id', sa.String(36), primary_key=True),
        sa.Column('type', sa.String(50)),
        sa.Column('lat', sa.Float()),
        sa.Column('lng', sa.Float()),
        sa.Column('severity', sa.Integer(), default=1),
        sa.Column('reported_count', sa.Integer(), default=1),
        sa.Column('reported_by', sa.String(36), sa.ForeignKey('users.id')),
        sa.Column('expires_at', sa.DateTime(timezone=True)),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
    )


def downgrade() -> None:
    for table in ['hazards', 'emergency_services', 'otp_codes', 'incident_events',
                  'incidents', 'vehicles', 'emergency_contacts', 'medical_profiles', 'users']:
        op.drop_table(table)
