"""
Tests for bystander router: QR victim info, rate limiting, edge cases.
Matches: backend/app/routers/bystander.py
"""
import pytest
from unittest.mock import patch, AsyncMock
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import User, Vehicle, MedicalProfile, EmergencyContact


async def _create_bystander_test_data(db: AsyncSession, name: str = "Victim User"):
    """Create a user with vehicle, medical profile, and emergency contact."""
    user = User(
        id="bystander-test-user",
        phone="+919876500100",
        name=name,
        is_active=True,
    )
    db.add(user)
    await db.flush()

    vehicle = Vehicle(
        id="bystander-test-vehicle",
        user_id=user.id,
        type="car",
        make="Toyota",
        model="Camry",
        registration_no="TN01AB1234",
        qr_code="QR-A1B2C3D4",
    )
    db.add(vehicle)

    medical = MedicalProfile(
        id="bystander-test-medical",
        user_id=user.id,
        blood_group="O+",
        allergies=["Penicillin", "Aspirin"],
        conditions=["Diabetes"],
        medications=["Metformin"],
    )
    db.add(medical)

    contact = EmergencyContact(
        id="bystander-test-contact",
        user_id=user.id,
        name="Emergency Contact",
        phone="+919876500101",
        relationship="Spouse",
    )
    db.add(contact)

    await db.flush()
    await db.commit()
    return user, vehicle, medical, contact


class TestGetVictimInfo:
    """GET /v1/bystander/{qr_code}"""

    async def test_get_victim_info(self, client: AsyncClient, db_session: AsyncSession):
        """Valid QR code → returns medical data, contacts, bystander token."""
        user, vehicle, medical, contact = await _create_bystander_test_data(db_session)

        resp = await client.get(f"/v1/bystander/{vehicle.qr_code}")
        assert resp.status_code == 200
        data = resp.json()

        assert data["victim_name"] == "Victim"  # First name only
        assert data["blood_group"] == "O+"
        assert "Penicillin" in data["critical_allergies"]
        assert len(data["critical_allergies"]) <= 3
        assert "Diabetes" in data["conditions"]
        assert data["vehicle_type"] == "car"
        assert "bystander_sos_token" in data
        assert data["emergency_numbers"]["ambulance"] == "108"

        # Emergency contacts should be masked
        assert len(data["emergency_contacts"]) >= 1
        ec = data["emergency_contacts"][0]
        assert "***" in ec["phone_masked"]
        assert ec["name"] == "Emergency Contact"

    async def test_bystander_invalid_qr_format(self, client: AsyncClient):
        """QR code without QR- prefix → 404."""
        resp = await client.get("/v1/bystander/INVALID-FORMAT")
        assert resp.status_code == 404
        assert "QR code not found" in resp.json()["detail"]

    async def test_bystander_qr_too_long(self, client: AsyncClient):
        """QR code longer than 20 chars → 404 (enumeration protection)."""
        resp = await client.get("/v1/bystander/QR-TOOLONGCODEEXCEEDS20")
        assert resp.status_code == 404

    async def test_bystander_nonexistent_qr(self, client: AsyncClient):
        """Valid format but non-existent QR → 404."""
        resp = await client.get("/v1/bystander/QR-ZZZZZZZZ")
        assert resp.status_code == 404
        assert "QR code not found" in resp.json()["detail"]

    async def test_bystander_rate_limit(self, client: AsyncClient):
        """More than 10 requests from same IP → 429."""
        for i in range(10):
            resp = await client.get("/v1/bystander/QR-RATELIMIT")
            # Will be 404 (nonexistent QR), but rate counter increments
            assert resp.status_code == 404

        # 11th request should be rate limited
        resp = await client.get("/v1/bystander/QR-RATELIMIT")
        assert resp.status_code == 429
        assert "Too many requests" in resp.json()["detail"]

    async def test_bystander_empty_name(self, client: AsyncClient, db_session: AsyncSession):
        """User with empty/None name → returns 'Unknown', not 500."""
        # Create user with empty name
        user = User(
            id="bystander-empty-name",
            phone="+919876500200",
            name="",
            is_active=True,
        )
        db_session.add(user)
        await db_session.flush()

        vehicle = Vehicle(
            id="bystander-empty-vehicle",
            user_id=user.id,
            type="bike",
            qr_code="QR-EMPTYNAME",
        )
        db_session.add(vehicle)
        await db_session.flush()
        await db_session.commit()

        resp = await client.get("/v1/bystander/QR-EMPTYNAME")
        assert resp.status_code == 200
        data = resp.json()
        assert data["victim_name"] == "Unknown"

    async def test_bystander_none_name(self, client: AsyncClient, db_session: AsyncSession):
        """User with None name → returns 'Unknown', not 500."""
        user = User(
            id="bystander-none-name",
            phone="+919876500300",
            name=None,
            is_active=True,
        )
        db_session.add(user)
        await db_session.flush()

        vehicle = Vehicle(
            id="bystander-none-vehicle",
            user_id=user.id,
            type="car",
            qr_code="QR-NONENAME1",
        )
        db_session.add(vehicle)
        await db_session.flush()
        await db_session.commit()

        resp = await client.get("/v1/bystander/QR-NONENAME1")
        assert resp.status_code == 200
        assert resp.json()["victim_name"] == "Unknown"

    async def test_bystander_whitespace_name(self, client: AsyncClient, db_session: AsyncSession):
        """User with whitespace-only name → returns 'Unknown'."""
        user = User(
            id="bystander-ws-name",
            phone="+919876500400",
            name="   ",
            is_active=True,
        )
        db_session.add(user)
        await db_session.flush()

        vehicle = Vehicle(
            id="bystander-ws-vehicle",
            user_id=user.id,
            type="car",
            qr_code="QR-WSNAME001",
        )
        db_session.add(vehicle)
        await db_session.flush()
        await db_session.commit()

        resp = await client.get("/v1/bystander/QR-WSNAME001")
        assert resp.status_code == 200
        assert resp.json()["victim_name"] == "Unknown"
