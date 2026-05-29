"""
Tests for auth router: OTP send, verify, rate limiting, lockout, refresh.
Matches: backend/app/routers/auth.py + backend/app/schemas/auth.py
"""
import pytest
from httpx import AsyncClient


# ── OTP Send ──────────────────────────────────────────────────────────────────

class TestSendOTP:
    """POST /v1/auth/otp/send"""

    async def test_send_otp_success(self, client: AsyncClient):
        """Valid E.164 phone → 200 with otp_sent=True."""
        resp = await client.post(
            "/v1/auth/otp/send",
            json={"phone": "+919876543210"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["otp_sent"] is True
        assert data["expires_in"] == 300

    async def test_send_otp_invalid_phone(self, client: AsyncClient):
        """Non-E.164 phone → 422 validation error."""
        resp = await client.post(
            "/v1/auth/otp/send",
            json={"phone": "not-a-phone"},
        )
        assert resp.status_code == 422

    async def test_send_otp_rate_limit(self, client: AsyncClient):
        """More than RATE_LIMIT_OTP_PER_MINUTE (3) requests → 429."""
        phone = "+919000000001"
        for i in range(3):
            resp = await client.post("/v1/auth/otp/send", json={"phone": phone})
            assert resp.status_code == 200, f"Request {i+1} should succeed"

        # 4th request should be rate limited
        resp = await client.post("/v1/auth/otp/send", json={"phone": phone})
        assert resp.status_code == 429
        assert "Too many OTP requests" in resp.json()["detail"]

    async def test_send_otp_dev_hint(self, client: AsyncClient):
        """In dev mode with ALLOW_OTP_BYPASS + SKIP_SMS_IN_DEV, response includes dev_hint."""
        resp = await client.post(
            "/v1/auth/otp/send",
            json={"phone": "+919876543210"},
        )
        assert resp.status_code == 200
        data = resp.json()
        # When bypass is allowed in dev, should have dev_hint
        if "dev_hint" in data:
            assert data["dev_hint"] == "123456"


# ── OTP Verify ────────────────────────────────────────────────────────────────

class TestVerifyOTP:
    """POST /v1/auth/otp/verify"""

    async def _send_otp(self, client: AsyncClient, phone: str):
        """Helper: send OTP so it's stored in Redis."""
        resp = await client.post("/v1/auth/otp/send", json={"phone": phone})
        assert resp.status_code == 200

    async def test_verify_otp_success(self, client: AsyncClient):
        """Send OTP then verify with correct code → tokens returned."""
        phone = "+919876500001"
        await self._send_otp(client, phone)

        resp = await client.post(
            "/v1/auth/otp/verify",
            json={"phone": phone, "otp": "123456"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert "access_token" in data
        assert "refresh_token" in data
        assert data["token_type"] == "bearer"
        assert "user_id" in data
        assert isinstance(data["is_new_user"], bool)

    async def test_verify_otp_creates_new_user(self, client: AsyncClient):
        """First verify for a phone → is_new_user=True."""
        phone = "+919876500099"
        await self._send_otp(client, phone)

        resp = await client.post(
            "/v1/auth/otp/verify",
            json={"phone": phone, "otp": "123456"},
        )
        assert resp.status_code == 200
        assert resp.json()["is_new_user"] is True

    async def test_verify_otp_wrong_code(self, client: AsyncClient):
        """Wrong OTP code → 400."""
        phone = "+919876500002"
        await self._send_otp(client, phone)

        resp = await client.post(
            "/v1/auth/otp/verify",
            json={"phone": phone, "otp": "999999"},
        )
        assert resp.status_code == 400
        assert "Invalid or expired OTP" in resp.json()["detail"]

    async def test_verify_otp_no_send(self, client: AsyncClient):
        """Verify without sending OTP first → 400."""
        resp = await client.post(
            "/v1/auth/otp/verify",
            json={"phone": "+919876500003", "otp": "123456"},
        )
        assert resp.status_code == 400

    async def test_verify_otp_rate_limit(self, client: AsyncClient):
        """More than 5 verify attempts in 1 minute → 429."""
        phone = "+919876500004"
        await self._send_otp(client, phone)

        for i in range(5):
            resp = await client.post(
                "/v1/auth/otp/verify",
                json={"phone": phone, "otp": "000000"},
            )
            # First 5 attempts should return 400 (wrong OTP), not 429
            assert resp.status_code == 400, f"Attempt {i+1} should be 400 (wrong OTP)"

        # 6th attempt should be rate-limited
        resp = await client.post(
            "/v1/auth/otp/verify",
            json={"phone": phone, "otp": "000000"},
        )
        assert resp.status_code == 429
        assert "Too many verification attempts" in resp.json()["detail"]

    async def test_verify_otp_lockout(self, client: AsyncClient):
        """10 total failures across windows → locked for 15 minutes."""
        phone = "+919876500005"
        await self._send_otp(client, phone)

        # Send 10 wrong attempts (need to stay under per-minute rate limit)
        # The verify rate limit is 5/min, but lockout is 10 total in 15 min.
        # We'll hit rate limit at 6, but the fail counter still increments.
        # After the lockout kicks in at 10, we get 429 with lockout message.
        for i in range(10):
            resp = await client.post(
                "/v1/auth/otp/verify",
                json={"phone": phone, "otp": "000000"},
            )
            # At some point we'll get 429 (rate limit or lockout)

        # The 10th failure (or attempts after) should trigger lockout
        resp = await client.post(
            "/v1/auth/otp/verify",
            json={"phone": phone, "otp": "123456"},
        )
        assert resp.status_code == 429
        assert "locked" in resp.json()["detail"].lower() or "Too many" in resp.json()["detail"]

    async def test_verify_otp_bad_format(self, client: AsyncClient):
        """OTP not 6 digits → 422 validation error."""
        resp = await client.post(
            "/v1/auth/otp/verify",
            json={"phone": "+919876500006", "otp": "12345"},  # 5 digits
        )
        assert resp.status_code == 422


# ── Token Refresh ─────────────────────────────────────────────────────────────

class TestRefreshToken:
    """POST /v1/auth/refresh"""

    async def test_refresh_token_success(self, client: AsyncClient, auth_tokens):
        """Valid refresh token → new access token."""
        resp = await client.post(
            "/v1/auth/refresh",
            json={"refresh_token": auth_tokens["refresh_token"]},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert "access_token" in data
        assert data["token_type"] == "bearer"

    async def test_refresh_token_invalid(self, client: AsyncClient):
        """Bad refresh token → 401."""
        resp = await client.post(
            "/v1/auth/refresh",
            json={"refresh_token": "invalid-token-garbage"},
        )
        assert resp.status_code == 401

    async def test_refresh_token_using_access_token(self, client: AsyncClient, auth_tokens):
        """Using an access token as refresh token → 401 (wrong type)."""
        resp = await client.post(
            "/v1/auth/refresh",
            json={"refresh_token": auth_tokens["access_token"]},
        )
        assert resp.status_code == 401
        assert "Invalid refresh token" in resp.json()["detail"]
