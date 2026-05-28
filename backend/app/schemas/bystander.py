"""Bystander Pydantic schemas."""
from __future__ import annotations

from typing import Dict, List, Optional

from pydantic import BaseModel


class MaskedContact(BaseModel):
    name: str
    phone_masked: str


class BystanderProfileResponse(BaseModel):
    victim_name: str
    blood_group: Optional[str] = None
    critical_allergies: List[str] = []
    conditions: List[str] = []
    emergency_contacts: List[MaskedContact] = []
    emergency_numbers: Dict[str, str] = {}
    first_aid_guide: str
    bystander_sos_token: str


class BystanderLocation(BaseModel):
    lat: float
    lng: float


class BystanderSOSRequest(BaseModel):
    bystander_sos_token: str
    bystander_location: BystanderLocation
    description: Optional[str] = None


class BystanderSOSResponse(BaseModel):
    incident_id: str
    dispatched: bool
