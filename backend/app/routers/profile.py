"""Profile management endpoints."""
import io
import qrcode
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, delete
from pydantic import BaseModel
from typing import Optional, List

from app.database import get_db
from app.dependencies import get_current_user
from app.models import User, MedicalProfile, EmergencyContact, Vehicle
from app.security import generate_qr_code

router = APIRouter()


class ProfileUpdateRequest(BaseModel):
    name: Optional[str] = None
    fcm_token: Optional[str] = None


class MedicalUpdateRequest(BaseModel):
    blood_group: Optional[str] = None
    allergies: Optional[List[str]] = None
    conditions: Optional[List[str]] = None
    medications: Optional[List[str]] = None
    insurance_no: Optional[str] = None


class ContactCreateRequest(BaseModel):
    name: str
    phone: str
    relationship: Optional[str] = None
    whatsapp_enabled: bool = True


class VehicleCreateRequest(BaseModel):
    type: str = "car"
    make: Optional[str] = None
    model: Optional[str] = None
    registration_no: Optional[str] = None


@router.get("/me")
async def get_profile(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    contacts_result = await db.execute(
        select(EmergencyContact).where(EmergencyContact.user_id == user.id)
    )
    vehicles_result = await db.execute(
        select(Vehicle).where(Vehicle.user_id == user.id)
    )

    contacts = contacts_result.scalars().all()
    vehicles = vehicles_result.scalars().all()
    medical = user.medical_profile

    return {
        "id": user.id,
        "phone": user.phone,
        "name": user.name,
        "medical_profile": {
            "blood_group": medical.blood_group if medical else None,
            "allergies": medical.allergies if medical else [],
            "conditions": medical.conditions if medical else [],
            "medications": medical.medications if medical else [],
        } if medical else None,
        "emergency_contacts": [
            {
                "id": c.id,
                "name": c.name,
                "phone": c.phone,
                "relationship": c.relationship,
                "whatsapp_enabled": c.whatsapp_enabled,
            }
            for c in contacts
        ],
        "vehicles": [
            {
                "id": v.id,
                "type": v.type,
                "make": v.make,
                "model": v.model,
                "registration_no": v.registration_no,
                "qr_code": v.qr_code,
            }
            for v in vehicles
        ],
    }


@router.put("/me")
async def update_profile(
    body: ProfileUpdateRequest,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    if body.name is not None:
        user.name = body.name
    if body.fcm_token is not None:
        user.fcm_token = body.fcm_token
    await db.commit()
    return {"updated": True}


@router.put("/medical")
async def update_medical(
    body: MedicalUpdateRequest,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(MedicalProfile).where(MedicalProfile.user_id == user.id)
    )
    medical = result.scalar_one_or_none()

    if not medical:
        medical = MedicalProfile(user_id=user.id)
        db.add(medical)

    if body.blood_group is not None:
        medical.blood_group = body.blood_group
    if body.allergies is not None:
        medical.allergies = body.allergies
    if body.conditions is not None:
        medical.conditions = body.conditions
    if body.medications is not None:
        medical.medications = body.medications
    if body.insurance_no is not None:
        medical.insurance_no = body.insurance_no

    await db.commit()
    return {"updated": True}


@router.post("/contacts")
async def add_contact(
    body: ContactCreateRequest,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    contact = EmergencyContact(
        user_id=user.id,
        name=body.name,
        phone=body.phone,
        relationship=body.relationship,
        whatsapp_enabled=body.whatsapp_enabled,
    )
    db.add(contact)
    await db.commit()
    return {"id": contact.id, "name": contact.name, "phone": contact.phone}


@router.delete("/contacts/{contact_id}")
async def delete_contact(
    contact_id: str,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(EmergencyContact).where(
            EmergencyContact.id == contact_id,
            EmergencyContact.user_id == user.id
        )
    )
    contact = result.scalar_one_or_none()
    if not contact:
        raise HTTPException(404, "Contact not found")
    await db.delete(contact)
    await db.commit()
    return {"deleted": True}


@router.post("/vehicles")
async def add_vehicle(
    body: VehicleCreateRequest,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    qr = generate_qr_code()
    vehicle = Vehicle(
        user_id=user.id,
        type=body.type,
        make=body.make,
        model=body.model,
        registration_no=body.registration_no,
        qr_code=qr,
    )
    db.add(vehicle)
    await db.commit()
    return {
        "id": vehicle.id,
        "qr_code": qr,
        "qr_url": f"https://sos.roadsos.app/b/{qr}",
    }


@router.get("/qr")
async def get_qr_code(
    vehicle_id: str,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Vehicle).where(Vehicle.id == vehicle_id, Vehicle.user_id == user.id)
    )
    vehicle = result.scalar_one_or_none()
    if not vehicle:
        raise HTTPException(404, "Vehicle not found")

    qr_url = f"https://sos.roadsos.app/b/{vehicle.qr_code}"

    # Generate QR image
    img = qrcode.make(qr_url)
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    buf.seek(0)

    return StreamingResponse(buf, media_type="image/png",
                             headers={"X-QR-URL": qr_url})
