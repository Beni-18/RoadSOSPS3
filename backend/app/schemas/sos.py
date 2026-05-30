"""SOS Pydantic schemas."""
from __future__ import annotations

from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field, model_validator


class LocationPayload(BaseModel):
    lat: float
    lng: float
    accuracy_m: Optional[float] = None
    plus_code: Optional[str] = None
    road_name: Optional[str] = None

    @model_validator(mode='after')
    def validate_not_null_island(self) -> 'LocationPayload':
        if self.lat == 0.0 and self.lng == 0.0:
            raise ValueError("Invalid coordinates: 0.0, 0.0 (Null Island) rejected.")
        return self


class SensorSnapshot(BaseModel):
    delta_v: Optional[float] = None
    impact_axis: Optional[str] = None
    pre_impact_speed: Optional[float] = None
    raw: Optional[Dict[str, Any]] = None


class SOSTriggerRequest(BaseModel):
    device_id: str
    incident_id: Optional[str] = None
    triggered_by: str = "auto_ml"  # auto_ml | manual | bystander
    severity_score: float = Field(..., ge=0.0, le=1.0)
    severity_tier: str  # noise | possible | probable | high | critical
    location: LocationPayload
    sensor_snapshot: Optional[SensorSnapshot] = None
    vehicle_id: Optional[str] = None


class DispatchedService(BaseModel):
    type: str
    name: str
    phone: str
    distance_km: Optional[float] = None
    eta_minutes: Optional[int] = None
    status: str


class SOSTriggerResponse(BaseModel):
    incident_id: str
    status: str
    dispatched_to: List[DispatchedService]
    contacts_notified: int
    bystander_url: str
    report_eta_minutes: int = 5


class SOSCancelRequest(BaseModel):
    reason: str = "false_positive"  # false_positive | user_ok | test


class SOSCancelResponse(BaseModel):
    cancelled: bool
    incident_id: str


class SOSResolveRequest(BaseModel):
    resolution: str = "services_arrived"


class SOSResolveResponse(BaseModel):
    resolved: bool


class SyncResult(BaseModel):
    incident_id: str
    status: str


class SOSSyncRequest(BaseModel):
    packets: List[SOSTriggerRequest]


class SOSSyncResponse(BaseModel):
    synced: int
    failed: int
    results: List[SyncResult]
