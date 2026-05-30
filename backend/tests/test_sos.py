"""
Tests for SOS router: trigger, cancel, resolve, dedup.
Matches: backend/app/routers/sos.py + backend/app/schemas/sos.py
"""
import pytest
from unittest.mock import AsyncMock, patch
from httpx import AsyncClient


def _sos_payload(device_id: str = "device-test-001", **overrides) -> dict:
    """Build a valid SOSTriggerRequest payload."""
    payload = {
        "device_id": device_id,
        "triggered_by": "auto_ml",
        "severity_score": 0.90,
        "severity_tier": "critical",
        "location": {
            "lat": 13.0827,
            "lng": 80.2707,
            "accuracy_m": 10.0,
            "plus_code": "7M3X+QR",
            "road_name": "NH45 Highway",
        },
        "sensor_snapshot": {
            "delta_v": 12.5,
            "impact_axis": "frontal",
            "pre_impact_speed": 22.0,
        },
    }
    payload.update(overrides)
    return payload


# Mock the external service calls that happen during trigger
def _mock_dispatch_and_locator():
    """Return context managers that mock DispatchService and ServicesLocator."""
    mock_dispatch = patch(
        "app.routers.sos.DispatchService",
        return_value=AsyncMock(
            dispatch=AsyncMock(return_value={"channels": ["mock"], "success": True})
        ),
    )
    mock_locator = patch(
        "app.routers.sos.ServicesLocator",
        return_value=AsyncMock(
            get_nearby_services=AsyncMock(return_value=[
                {
                    "id": "test-hosp-1",
                    "name": "Test Hospital",
                    "type": "hospital",
                    "lat": 13.09,
                    "lng": 80.28,
                    "phone": "108",
                    "distance_km": 1.5,
                    "eta_minutes": 5,
                }
            ])
        ),
    )
    return mock_dispatch, mock_locator


class TestTriggerSOS:
    """POST /v1/sos/trigger"""

    async def test_trigger_sos_authenticated(
        self, client: AsyncClient, auth_headers
    ):
        """Authenticated trigger → creates incident, returns dispatching response."""
        mock_dispatch, mock_locator = _mock_dispatch_and_locator()
        with mock_dispatch, mock_locator:
            resp = await client.post(
                "/v1/sos/trigger",
                json=_sos_payload(device_id="device-auth-001"),
                headers=auth_headers,
            )
        assert resp.status_code == 200
        data = resp.json()
        assert data["status"] == "dispatching"
        assert data["incident_id"].startswith("INC-")
        assert data["severity_tier"] == "critical"
        assert data["severity_score"] == 0.90

    async def test_trigger_sos_unauthenticated(self, client: AsyncClient):
        """Unauthenticated trigger (offline recovery) → still succeeds."""
        mock_dispatch, mock_locator = _mock_dispatch_and_locator()
        with mock_dispatch, mock_locator:
            resp = await client.post(
                "/v1/sos/trigger",
                json=_sos_payload(device_id="device-unauth-001"),
            )
        assert resp.status_code == 200
        data = resp.json()
        assert data["incident_id"].startswith("INC-")

    async def test_trigger_sos_dedup(self, client: AsyncClient, auth_headers):
        """Same device_id within DEDUP_WINDOW_SECONDS (60s) → 202 Accepted duplicate."""
        mock_dispatch, mock_locator = _mock_dispatch_and_locator()
        device_id = "device-dedup-001"

        with mock_dispatch, mock_locator:
            resp1 = await client.post(
                "/v1/sos/trigger",
                json=_sos_payload(device_id=device_id),
                headers=auth_headers,
            )
        assert resp1.status_code == 200
        incident_id = resp1.json()["incident_id"]

        # Second request with same device_id
        with mock_dispatch, mock_locator:
            resp2 = await client.post(
                "/v1/sos/trigger",
                json=_sos_payload(device_id=device_id),
                headers=auth_headers,
            )
        assert resp2.status_code == 202
        data = resp2.json()
        assert data["incident_id"] == incident_id
        assert data["status"] == "dispatching"

    async def test_trigger_sos_different_devices(
        self, client: AsyncClient, auth_headers
    ):
        """Different device_ids → both succeed (no dedup collision)."""
        mock_dispatch, mock_locator = _mock_dispatch_and_locator()

        with mock_dispatch, mock_locator:
            resp1 = await client.post(
                "/v1/sos/trigger",
                json=_sos_payload(device_id="device-A"),
                headers=auth_headers,
            )
        assert resp1.status_code == 200

        with mock_dispatch, mock_locator:
            resp2 = await client.post(
                "/v1/sos/trigger",
                json=_sos_payload(device_id="device-B"),
                headers=auth_headers,
            )
        assert resp2.status_code == 200

    async def test_trigger_sos_invalid_severity(self, client: AsyncClient):
        """severity_score > 1.0 → 422 validation error."""
        resp = await client.post(
            "/v1/sos/trigger",
            json=_sos_payload(severity_score=1.5),
        )
        assert resp.status_code == 422

    async def test_trigger_sos_missing_location(self, client: AsyncClient):
        """Missing location field → 422."""
        payload = _sos_payload()
        del payload["location"]
        resp = await client.post("/v1/sos/trigger", json=payload)
        assert resp.status_code == 422


class TestCancelSOS:
    """POST /v1/sos/{incident_id}/cancel"""

    async def _create_incident(self, client, auth_headers):
        """Helper: create an active incident and return its ID."""
        mock_dispatch, mock_locator = _mock_dispatch_and_locator()
        with mock_dispatch, mock_locator:
            resp = await client.post(
                "/v1/sos/trigger",
                json=_sos_payload(device_id=f"device-cancel-{id(self)}"),
                headers=auth_headers,
            )
        assert resp.status_code == 200
        return resp.json()["incident_id"]

    async def test_cancel_sos(self, client: AsyncClient, auth_headers):
        """Cancel an active incident → status=cancelled."""
        incident_id = await self._create_incident(client, auth_headers)
        resp = await client.post(
            f"/v1/sos/{incident_id}/cancel",
            json={"reason": "false_positive"},
            headers=auth_headers,
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["cancelled"] is True
        assert data["incident_id"] == incident_id

    async def test_cancel_nonexistent(self, client: AsyncClient, auth_headers):
        """Cancel non-existent incident → 404."""
        resp = await client.post(
            "/v1/sos/INC-DOESNTEXIST/cancel",
            json={"reason": "test"},
            headers=auth_headers,
        )
        assert resp.status_code == 404

    async def test_cancel_requires_auth(self, client: AsyncClient):
        """Cancel without auth → 401."""
        resp = await client.post(
            "/v1/sos/INC-FAKE/cancel",
            json={"reason": "test"},
        )
        assert resp.status_code == 401

    async def test_cancel_already_cancelled(self, client: AsyncClient, auth_headers):
        """Cancel an already-cancelled incident → 400."""
        incident_id = await self._create_incident(client, auth_headers)
        # Cancel once
        await client.post(
            f"/v1/sos/{incident_id}/cancel",
            json={"reason": "false_positive"},
            headers=auth_headers,
        )
        # Cancel again
        resp = await client.post(
            f"/v1/sos/{incident_id}/cancel",
            json={"reason": "false_positive"},
            headers=auth_headers,
        )
        assert resp.status_code == 400
        assert "already" in resp.json()["detail"].lower()


class TestResolveSOS:
    """POST /v1/sos/{incident_id}/resolve"""

    async def _create_incident(self, client, auth_headers):
        mock_dispatch, mock_locator = _mock_dispatch_and_locator()
        with mock_dispatch, mock_locator:
            resp = await client.post(
                "/v1/sos/trigger",
                json=_sos_payload(device_id=f"device-resolve-{id(self)}"),
                headers=auth_headers,
            )
        assert resp.status_code == 200
        return resp.json()["incident_id"]

    async def test_resolve_sos(self, client: AsyncClient, auth_headers):
        """Resolve an active incident → status=resolved."""
        incident_id = await self._create_incident(client, auth_headers)
        resp = await client.post(
            f"/v1/sos/{incident_id}/resolve",
            headers=auth_headers,
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["resolved"] is True
        assert data["incident_id"] == incident_id

    async def test_resolve_requires_auth(self, client: AsyncClient):
        """Resolve without auth → 401."""
        resp = await client.post("/v1/sos/INC-FAKE/resolve")
        assert resp.status_code == 401

    async def test_resolve_already_resolved(self, client: AsyncClient, auth_headers):
        """Resolve an already-resolved incident → 400."""
        incident_id = await self._create_incident(client, auth_headers)
        await client.post(f"/v1/sos/{incident_id}/resolve", headers=auth_headers)
        resp = await client.post(
            f"/v1/sos/{incident_id}/resolve", headers=auth_headers
        )
        assert resp.status_code == 400
        assert "already resolved" in resp.json()["detail"].lower()
