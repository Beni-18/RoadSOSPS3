"""Notification hub — SMS, WhatsApp, FCM, Voice (Twilio + Firebase)."""
from __future__ import annotations

import structlog
from typing import List, Optional

from app.config import settings

log = structlog.get_logger()

# ── Lazy Twilio init ───────────────────────────────────────────────────────────
_twilio_client = None


def _get_twilio():
    global _twilio_client
    if _twilio_client is None and settings.twilio_configured:
        try:
            from twilio.rest import Client
            _twilio_client = Client(
                settings.twilio_account_sid, settings.twilio_auth_token
            )
        except Exception as exc:
            log.warning("twilio_init_failed", error=str(exc))
    return _twilio_client


# ── Lazy Firebase init ─────────────────────────────────────────────────────────
_firebase_initialized = False


def _get_firebase():
    global _firebase_initialized
    if not _firebase_initialized and settings.firebase_configured:
        try:
            import firebase_admin
            from firebase_admin import credentials
            cred = credentials.Certificate(settings.firebase_credentials_path)
            firebase_admin.initialize_app(cred)
            _firebase_initialized = True
        except Exception as exc:
            log.warning("firebase_init_failed", error=str(exc))
    return _firebase_initialized


def _build_sms_body(
    name: str,
    lat: float,
    lng: float,
    plus_code: str,
    blood_group: str,
    allergy: str,
    incident_id: str,
    ambulance_number: str,
) -> str:
    """DLT-compliant SMS ≤160 chars."""
    body = (
        f"🚨ROADSOS: {name} may be in a crash. "
        f"Location: maps.google.com/?q={lat},{lng} "
        f"Code: {plus_code} "
        f"Blood: {blood_group} "
        f"Allergy: {allergy} "
        f"ID: {incident_id[:8]} "
        f"Call {ambulance_number}!"
    )
    return body[:160]


class NotificationHub:
    """Fan-out notifications across all channels."""

    async def send_sms(
        self,
        to_phone: str,
        body: str,
        incident_id: str,
    ) -> dict:
        client = _get_twilio()
        if client:
            try:
                msg = client.messages.create(
                    body=body,
                    from_=settings.twilio_from_phone,
                    to=to_phone,
                )
                log.info("sms_sent", sid=msg.sid, to=to_phone, incident=incident_id)
                return {"channel": "sms", "status": "sent", "sid": msg.sid}
            except Exception as exc:
                log.error("sms_failed", error=str(exc), to=to_phone)
                return {"channel": "sms", "status": "failed", "error": str(exc)}
        else:
            log.info(
                "sms_mock",
                to=to_phone,
                body=body,
                incident=incident_id,
            )
            return {"channel": "sms", "status": "mock_sent"}

    async def send_whatsapp(
        self,
        to_phone: str,
        body: str,
        incident_id: str,
    ) -> dict:
        client = _get_twilio()
        wa_to = f"whatsapp:{to_phone}" if not to_phone.startswith("whatsapp:") else to_phone
        if client:
            try:
                msg = client.messages.create(
                    body=body,
                    from_=settings.twilio_whatsapp_from,
                    to=wa_to,
                )
                log.info("whatsapp_sent", sid=msg.sid, to=to_phone, incident=incident_id)
                return {"channel": "whatsapp", "status": "sent", "sid": msg.sid}
            except Exception as exc:
                log.error("whatsapp_failed", error=str(exc))
                return {"channel": "whatsapp", "status": "failed", "error": str(exc)}
        else:
            log.info("whatsapp_mock", to=wa_to, body=body, incident=incident_id)
            return {"channel": "whatsapp", "status": "mock_sent"}

    async def send_fcm(
        self,
        fcm_token: str,
        title: str,
        body: str,
        data: Optional[dict] = None,
        incident_id: str = "",
        db_session=None,  # AsyncSession — pass to enable auto-purge of dead tokens
    ) -> dict:
        """Send FCM push notification via Firebase Admin SDK.

        Dead tokens (Unregistered / InvalidRegistration) are automatically
        removed from the database when db_session is provided, preventing
        repeated failures for the same token.
        """
        if not _get_firebase():
            log.info("fcm_mock", token=fcm_token[:20], title=title, incident=incident_id)
            return {"channel": "fcm", "status": "mock_sent"}

        try:
            from firebase_admin import messaging, exceptions as fb_exceptions

            msg = messaging.Message(
                notification=messaging.Notification(title=title, body=body),
                data={k: str(v) for k, v in (data or {}).items()},
                token=fcm_token,
            )
            response = messaging.send(msg)
            log.info("fcm_sent", response=response, incident=incident_id)
            return {"channel": "fcm", "status": "sent", "message_id": response}

        except Exception as exc:
            exc_type = type(exc).__name__
            exc_str = str(exc)

            # ── Detect dead / invalid tokens ─────────────────────────────────
            is_dead_token = (
                isinstance(exc, Exception)
                and any(
                    phrase in exc_str
                    for phrase in (
                        "registration-token-not-registered",
                        "Requested entity was not found",
                        "UNREGISTERED",
                        "INVALID_ARGUMENT",
                        "Invalid registration",
                        "NotRegistered",
                    )
                )
            )

            if is_dead_token:
                log.warning(
                    "fcm_dead_token_detected",
                    token_prefix=fcm_token[:20],
                    error=exc_str,
                    incident=incident_id,
                )
                # Auto-purge from database if session provided
                if db_session is not None:
                    try:
                        from sqlalchemy import update
                        from app.models import User
                        await db_session.execute(
                            update(User)
                            .where(User.fcm_token == fcm_token)
                            .values(fcm_token=None)
                        )
                        await db_session.commit()
                        log.info(
                            "fcm_dead_token_purged",
                            token_prefix=fcm_token[:20],
                            incident=incident_id,
                        )
                    except Exception as db_exc:
                        log.error("fcm_token_purge_failed", error=str(db_exc))
                return {
                    "channel": "fcm",
                    "status": "token_expired",
                    "error": "Token unregistered; removed from database.",
                }

            # ── Sender ID mismatch — config error, do NOT delete token ────────
            if "SenderIdMismatch" in exc_str or "SENDER_ID_MISMATCH" in exc_str:
                log.error(
                    "fcm_sender_mismatch",
                    error=exc_str,
                    incident=incident_id,
                    hint="Check your Firebase project credentials.",
                )
                return {"channel": "fcm", "status": "failed", "error": "Sender ID mismatch"}

            # ── General failure — log and continue ────────────────────────────
            log.error("fcm_failed", error=exc_str, exc_type=exc_type, incident=incident_id)
            return {"channel": "fcm", "status": "failed", "error": exc_str}

    async def auto_dial(
        self,
        to_phone: str,
        incident_id: str,
        twiml_message: str = "",
    ) -> dict:
        client = _get_twilio()
        if client and settings.twilio_from_phone:
            try:
                from twilio.twiml.voice_response import VoiceResponse
                twiml = VoiceResponse()
                twiml.say(
                    twiml_message
                    or f"Emergency SOS alert. Incident {incident_id[:8]}. Please respond immediately."
                )
                call = client.calls.create(
                    twiml=str(twiml),
                    to=to_phone,
                    from_=settings.twilio_from_phone,
                )
                log.info("voice_call_initiated", sid=call.sid, to=to_phone)
                return {"channel": "voice", "status": "dialing", "sid": call.sid}
            except Exception as exc:
                log.error("voice_dial_failed", error=str(exc))
                return {"channel": "voice", "status": "failed", "error": str(exc)}
        else:
            log.info("voice_mock", to=to_phone, incident=incident_id)
            return {"channel": "voice", "status": "mock_dialing"}

    async def notify_contact(
        self,
        contact: dict,
        sms_body: str,
        incident_id: str,
    ) -> List[dict]:
        results = []
        phone = contact.get("phone", "")
        results.append(await self.send_sms(phone, sms_body, incident_id))
        if contact.get("whatsapp_enabled", True):
            results.append(await self.send_whatsapp(phone, sms_body, incident_id))
        return results
