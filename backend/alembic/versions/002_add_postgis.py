"""Add PostGIS geometry columns to emergency_services and hazards.

Revision ID: 002_add_postgis
Revises: 001_initial
"""
from alembic import op
import sqlalchemy as sa

revision = '002_add_postgis'
down_revision = '001_initial'
branch_labels = None
depends_on = None


def upgrade() -> None:
    # PostGIS extension is already enabled in 001_initial, but be safe
    op.execute("CREATE EXTENSION IF NOT EXISTS postgis;")

    # ── Add geometry column to emergency_services ────────────────────
    op.execute("""
        ALTER TABLE emergency_services
        ADD COLUMN IF NOT EXISTS geom geometry(POINT, 4326);
    """)

    # Populate geometry from existing lat/lng data
    op.execute("""
        UPDATE emergency_services
        SET geom = ST_SetSRID(ST_MakePoint(lng, lat), 4326)
        WHERE lat IS NOT NULL AND lng IS NOT NULL AND geom IS NULL;
    """)

    # Create GiST spatial index
    op.execute("""
        CREATE INDEX IF NOT EXISTS ix_emergency_services_geom
        ON emergency_services USING GIST (geom);
    """)

    # ── Add geometry column to hazards ───────────────────────────────
    op.execute("""
        ALTER TABLE hazards
        ADD COLUMN IF NOT EXISTS geom geometry(POINT, 4326);
    """)

    # Populate geometry from existing lat/lng data
    op.execute("""
        UPDATE hazards
        SET geom = ST_SetSRID(ST_MakePoint(lng, lat), 4326)
        WHERE lat IS NOT NULL AND lng IS NOT NULL AND geom IS NULL;
    """)

    # Create GiST spatial index
    op.execute("""
        CREATE INDEX IF NOT EXISTS ix_hazards_geom
        ON hazards USING GIST (geom);
    """)

    # ── Trigger function: auto-populate geom on INSERT/UPDATE ────────
    op.execute("""
        CREATE OR REPLACE FUNCTION sync_geom_from_latlng()
        RETURNS TRIGGER AS $$
        BEGIN
            IF NEW.lat IS NOT NULL AND NEW.lng IS NOT NULL THEN
                NEW.geom := ST_SetSRID(ST_MakePoint(NEW.lng, NEW.lat), 4326);
            END IF;
            RETURN NEW;
        END;
        $$ LANGUAGE plpgsql;
    """)

    # Apply trigger to emergency_services
    op.execute("DROP TRIGGER IF EXISTS trg_emergency_services_geom ON emergency_services;")
    op.execute("""
        CREATE TRIGGER trg_emergency_services_geom
        BEFORE INSERT OR UPDATE OF lat, lng ON emergency_services
        FOR EACH ROW
        EXECUTE FUNCTION sync_geom_from_latlng();
    """)

    # Apply trigger to hazards
    op.execute("DROP TRIGGER IF EXISTS trg_hazards_geom ON hazards;")
    op.execute("""
        CREATE TRIGGER trg_hazards_geom
        BEFORE INSERT OR UPDATE OF lat, lng ON hazards
        FOR EACH ROW
        EXECUTE FUNCTION sync_geom_from_latlng();
    """)


def downgrade() -> None:
    # Drop triggers
    op.execute("DROP TRIGGER IF EXISTS trg_hazards_geom ON hazards;")
    op.execute("DROP TRIGGER IF EXISTS trg_emergency_services_geom ON emergency_services;")

    # Drop trigger function
    op.execute("DROP FUNCTION IF EXISTS sync_geom_from_latlng();")

    # Drop spatial indexes
    op.execute("DROP INDEX IF EXISTS ix_hazards_geom;")
    op.execute("DROP INDEX IF EXISTS ix_emergency_services_geom;")

    # Drop geometry columns
    op.execute("ALTER TABLE hazards DROP COLUMN IF EXISTS geom;")
    op.execute("ALTER TABLE emergency_services DROP COLUMN IF EXISTS geom;")
