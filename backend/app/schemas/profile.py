"""Profile Pydantic schemas."""
from __future__ import annotations

import uuid
from typing import List, Optional

from pydantic import BaseModel


class MedicalProfileOut(BaseModel):
    blood_group: Optional[str] = None
    allergies: List[str] = []
    conditions: List[str] = []
    medications: List[str] = []
    insurance_no: Optional[str] = None


class MedicalProfileUpdate(BaseModel):
    blood_group: Optional[str] = None
    allergies: List[str] = []
    conditions: List[str] = []
    medications: List[str] = []
    insurance_no: Optional[str] = None


class EmergencyContactOut(BaseModel):
    id: str
    name: str
    phone: str
    relationship: Optional[str] = None
    whatsapp_enabled: bool = True


class EmergencyContactCreate(BaseModel):
    name: str
    phone: str
    relationship: Optional[str] = None
    whatsapp_enabled: bool = True


class VehicleOut(BaseModel):
    id: str
    qr_code: Optional[str] = None
    type: str = "car"
    make: Optional[str] = None
    model: Optional[str] = None
    registration_no: Optional[str] = None


class VehicleCreate(BaseModel):
    type: str = "car"
    make: Optional[str] = None
    model: Optional[str] = None
    registration_no: Optional[str] = None


class ProfileOut(BaseModel):
    user_id: str
    name: Optional[str] = None
    phone: str
    medical: Optional[MedicalProfileOut] = None
    emergency_contacts: List[EmergencyContactOut] = []
    vehicles: List[VehicleOut] = []


class ProfileUpdate(BaseModel):
    name: Optional[str] = None
    fcm_token: Optional[str] = None


class QRResponse(BaseModel):
    qr_svg: str
    qr_url: str
