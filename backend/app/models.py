"""
Database models — SQLAlchemy 2.0 async ORM.
All models use mapped_column with type annotations.
"""
import uuid
from datetime import datetime
from typing import Optional, List, Any
from sqlalchemy import (
    String, Boolean, Float, Integer, Text, DateTime,
    ForeignKey, JSON, Index, Column, func
)
from sqlalchemy.orm import DeclarativeBase, mapped_column, Mapped, relationship as orm_relationship
from sqlalchemy.dialects.postgresql import UUID, ARRAY

# PostGIS support — optional dependency.
# geoalchemy2 is only required when running against a PostGIS-enabled database.
try:
    from geoalchemy2 import Geometry
    HAS_GEOALCHEMY2 = True
except ImportError:
    HAS_GEOALCHEMY2 = False
    Geometry = None  # type: ignore[assignment,misc]


class Base(DeclarativeBase):
    pass


def gen_uuid() -> str:
    return str(uuid.uuid4())


class User(Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=gen_uuid)
    phone: Mapped[str] = mapped_column(String(20), unique=True, nullable=False, index=True)
    name: Mapped[Optional[str]] = mapped_column(String(100))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    fcm_token: Mapped[Optional[str]] = mapped_column(String(500))

    medical_profile: Mapped[Optional["MedicalProfile"]] = orm_relationship("MedicalProfile", back_populates="user", uselist=False, lazy="select")
    emergency_contacts: Mapped[List["EmergencyContact"]] = orm_relationship("EmergencyContact", back_populates="user", lazy="select")
    vehicles: Mapped[List["Vehicle"]] = orm_relationship("Vehicle", back_populates="user", lazy="select")
    incidents: Mapped[List["Incident"]] = orm_relationship("Incident", back_populates="user", lazy="select")


class UserSettings(Base):
    __tablename__ = "user_settings"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=gen_uuid)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), unique=True)
    auto_detect: Mapped[bool] = mapped_column(Boolean, default=True)
    sensitivity: Mapped[str] = mapped_column(String(10), default="medium")
    auto_dial_108: Mapped[bool] = mapped_column(Boolean, default=False)
    countdown_seconds: Mapped[int] = mapped_column(Integer, default=15)
    voice_language: Mapped[str] = mapped_column(String(10), default="auto")
    telemetry_opt_in: Mapped[bool] = mapped_column(Boolean, default=False)
    theme: Mapped[str] = mapped_column(String(10), default="system")
    locale: Mapped[str] = mapped_column(String(5), default="en")
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class MedicalProfile(Base):
    __tablename__ = "medical_profiles"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=gen_uuid)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), unique=True)
    blood_group: Mapped[Optional[str]] = mapped_column(String(5))
    allergies: Mapped[Optional[List[str]]] = mapped_column(JSON, default=list)
    conditions: Mapped[Optional[List[str]]] = mapped_column(JSON, default=list)
    medications: Mapped[Optional[List[str]]] = mapped_column(JSON, default=list)
    insurance_no: Mapped[Optional[str]] = mapped_column(String(100))
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    user: Mapped["User"] = orm_relationship("User", back_populates="medical_profile")


class EmergencyContact(Base):
    __tablename__ = "emergency_contacts"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=gen_uuid)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"))
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    phone: Mapped[str] = mapped_column(String(20), nullable=False)
    relationship: Mapped[Optional[str]] = mapped_column(String(50))
    whatsapp_enabled: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    user: Mapped["User"] = orm_relationship("User", back_populates="emergency_contacts")


class Vehicle(Base):
    __tablename__ = "vehicles"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=gen_uuid)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"))
    type: Mapped[str] = mapped_column(String(20), default="car")
    make: Mapped[Optional[str]] = mapped_column(String(50))
    model: Mapped[Optional[str]] = mapped_column(String(50))
    registration_no: Mapped[Optional[str]] = mapped_column(String(20))
    qr_code: Mapped[str] = mapped_column(String(40), unique=True)  # UUID format: QR-{uuid4}
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    user: Mapped["User"] = orm_relationship("User", back_populates="vehicles")


class Incident(Base):
    __tablename__ = "incidents"

    id: Mapped[str] = mapped_column(String(20), primary_key=True)
    user_id: Mapped[Optional[str]] = mapped_column(String(36), ForeignKey("users.id"), index=True)
    device_id: Mapped[Optional[str]] = mapped_column(String(100))
    triggered_by: Mapped[str] = mapped_column(String(20), default="auto_ml")
    severity_score: Mapped[Optional[float]] = mapped_column(Float)
    severity_tier: Mapped[Optional[str]] = mapped_column(String(20))
    lat: Mapped[Optional[float]] = mapped_column(Float)
    lng: Mapped[Optional[float]] = mapped_column(Float)
    plus_code: Mapped[Optional[str]] = mapped_column(String(20))
    road_name: Mapped[Optional[str]] = mapped_column(String(200))
    accuracy_m: Mapped[Optional[float]] = mapped_column(Float)
    status: Mapped[str] = mapped_column(String(20), default="active", index=True)
    dispatched_to: Mapped[Optional[list]] = mapped_column(JSON, default=list)
    contacts_notified: Mapped[int] = mapped_column(Integer, default=0)
    vehicle_id: Mapped[Optional[str]] = mapped_column(String(36), ForeignKey("vehicles.id"))
    sensor_snapshot: Mapped[Optional[dict]] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), index=True)
    resolved_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True))
    resolution_type: Mapped[Optional[str]] = mapped_column(String(20))

    user: Mapped[Optional["User"]] = orm_relationship("User", back_populates="incidents")
    events: Mapped[List["IncidentEvent"]] = orm_relationship("IncidentEvent", back_populates="incident", lazy="select")


class IncidentEvent(Base):
    __tablename__ = "incident_events"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=gen_uuid)
    incident_id: Mapped[str] = mapped_column(String(20), ForeignKey("incidents.id"), index=True)
    event_type: Mapped[Optional[str]] = mapped_column(String(50))
    channel: Mapped[Optional[str]] = mapped_column(String(50))
    recipient: Mapped[Optional[str]] = mapped_column(String(100))
    status: Mapped[Optional[str]] = mapped_column(String(20))
    event_metadata: Mapped[Optional[dict]] = mapped_column("metadata", JSON)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    incident: Mapped["Incident"] = orm_relationship("Incident", back_populates="events")





class EmergencyService(Base):
    __tablename__ = "emergency_services"

    id: Mapped[str] = mapped_column(String(50), primary_key=True)
    name: Mapped[str] = mapped_column(String(200))
    type: Mapped[str] = mapped_column(String(50), index=True)
    sub_type: Mapped[Optional[str]] = mapped_column(String(50))
    lat: Mapped[float] = mapped_column(Float, nullable=False)
    lng: Mapped[float] = mapped_column(Float, nullable=False)
    phone: Mapped[Optional[str]] = mapped_column(String(50))
    address: Mapped[Optional[str]] = mapped_column(Text)
    country_code: Mapped[str] = mapped_column(String(2), default="IN", index=True)
    verified: Mapped[bool] = mapped_column(Boolean, default=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    # PostGIS geometry column — only available when geoalchemy2 is installed
    if HAS_GEOALCHEMY2:
        geom = Column(Geometry(geometry_type="POINT", srid=4326), nullable=True)

    def sync_geometry(self) -> None:
        """Populate the geom column from lat/lng (call before flush)."""
        if HAS_GEOALCHEMY2 and self.lat is not None and self.lng is not None:
            from geoalchemy2.shape import from_shape
            from shapely.geometry import Point
            self.geom = from_shape(Point(self.lng, self.lat), srid=4326)


class Hazard(Base):
    __tablename__ = "hazards"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=gen_uuid)
    type: Mapped[str] = mapped_column(String(50))
    lat: Mapped[float] = mapped_column(Float)
    lng: Mapped[float] = mapped_column(Float)
    severity: Mapped[int] = mapped_column(Integer, default=1)
    reported_count: Mapped[int] = mapped_column(Integer, default=1)
    reported_by: Mapped[Optional[str]] = mapped_column(String(36), ForeignKey("users.id"))
    expires_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    # PostGIS geometry column — only available when geoalchemy2 is installed
    if HAS_GEOALCHEMY2:
        geom = Column(Geometry(geometry_type="POINT", srid=4326), nullable=True)

    def sync_geometry(self) -> None:
        """Populate the geom column from lat/lng (call before flush)."""
        if HAS_GEOALCHEMY2 and self.lat is not None and self.lng is not None:
            from geoalchemy2.shape import from_shape
            from shapely.geometry import Point
            self.geom = from_shape(Point(self.lng, self.lat), srid=4326)

