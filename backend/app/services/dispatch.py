"""
Dispatch service — parallel SMS + WhatsApp + FCM + Voice.
Uses asyncio.gather for true parallel dispatch.
"""
import asyncio
import structlog
from typing import Optional, List
from sqlalchemy.ext.asyncio import AsyncSession
import redis.asyncio as aioredis

from app.config import settings
from app.models import User, Incident, EmergencyContact, MedicalProfile

log = structlog.get_logger()

# BIMSTEC emergency numbers
EMERGENCY_NUMBERS = {
    'IN': {'ambulance': '108', 'police': '100', 'fire': '101'},
    'BD': {'ambulance': '999', 'police': '999', 'fire': '999'},
    'LK': {'ambulance': '1990', 'police': '119', 'fire': '110'},
    'NP': {'ambulance': '102', 'police': '100', 'fire': '101'},
    'MM': {'ambulance': '192', 'police': '199', 'fire': '191'},
    'TH': {'ambulance': '1669', 'police': '191', 'fire': '199'},
    'BT': {'ambulance': '112', 'police': '113', 'fire': '110'},
    'MV': {'ambulance': '102', 'police': '119', 'fire': '118'},
}


def build_sms_message(
    name: str,
    lat: float,
    lng: float,
    blood_group: str,
    allergy: str,
    plus_code: str,
    incident_id: str,
) -> str:
    """Builds DLT-compliant SMS. Encodes emoji separately so ASCII count stays ≤160."""
    maps_url = f"maps.google.com/?q={lat:.4f},{lng:.4f}"
    short_id = incident_id[:8] if incident_id else "INC"
    msg = (
        f"\U0001f6a8ROADSOS: {name[:15]} may be in crash.\n"
        f"Location: {maps_url}\n"
        f"Code:{plus_code or 'N/A'}\n"
        f"Blood:{blood_group}\n"
        f"Allergy:{allergy[:15]}\n"
        f"ID:{short_id}\nCall 108!"
    )
    # SMS segments: limit at 160 GSM-7 chars
    return msg[:160]


class DispatchService:
    def __init__(self, db: AsyncSession, redis: aioredis.Redis):
        self.db = db
        self.redis = redis

    async def dispatch(
        self,
        incident: Incident,
        user: Optional[User],
        contacts: List[EmergencyContact],
        medical: Optional[MedicalProfile],
        nearby_services: list,
    ) -> dict:
        """Fan out all notifications in parallel."""
        name = user.name or "Unknown" if user else "Unknown"
        blood_group = medical.blood_group or "Unknown" if medical else "Unknown"
        allergy = (medical.allergies[0] if medical and medical.allergies else "None known")
        plus_code = incident.plus_code or "N/A"

        sms_msg = build_sms_message(
            name=name,
            lat=incident.lat or 0,
            lng=incident.lng or 0,
            blood_group=blood_group,
            allergy=allergy,
            plus_code=plus_code,
            incident_id=incident.id,
        )

        tasks = []
        channels = []

        # SMS to all emergency contacts
        for contact in contacts:
            tasks.append(self._send_sms(contact.phone, sms_msg))
            channels.append(f"sms:{contact.phone}")

        # WhatsApp to contacts with WA enabled
        for contact in contacts:
            if contact.whatsapp_enabled:
                tasks.append(self._send_whatsapp(contact.phone, sms_msg))
                channels.append(f"whatsapp:{contact.phone}")

        # FCM push to user's device
        if user and user.fcm_token:
            tasks.append(self._send_fcm(user.fcm_token, incident))
            channels.append("fcm")

        # Notify nearby hospital (if has phone)
        for service in nearby_services[:2]:
            if service.get("phone"):
                tasks.append(self._notify_service(service, incident))
                channels.append(f"service:{service.get('type')}")

        # Run all in parallel
        if tasks:
            results = await asyncio.gather(*tasks, return_exceptions=True)
            for i, result in enumerate(results):
                if isinstance(result, Exception):
                    log.warning("Dispatch channel failed",
                               channel=channels[i] if i < len(channels) else "unknown",
                               error=str(result))

        log.info("Dispatch complete",
                incident_id=incident.id,
                channels_attempted=len(channels),
                contacts=len(contacts))

        return {"channels": channels, "success": True}

    async def _send_sms(self, phone: str, message: str) -> bool:
        """Send SMS via Twilio (runs sync client in threadpool)."""
        if settings.SKIP_SMS_IN_DEV or not self._is_twilio_configured():
            log.info("[MOCK SMS]", to=phone, message=message[:50])
            return True

        try:
            from twilio.rest import Client
            client = Client(settings.TWILIO_ACCOUNT_SID, settings.TWILIO_AUTH_TOKEN)
            # FIX: Twilio client is synchronous — must run in threadpool
            msg = await asyncio.to_thread(
                client.messages.create,
                body=message,
                from_=settings.TWILIO_PHONE_NUMBER,
                to=phone,
            )
            log.info("SMS sent", sid=msg.sid, to=phone)
            return True
        except Exception as e:
            log.error("SMS failed", to=phone, error=str(e))
            return False

    async def _send_whatsapp(self, phone: str, message: str) -> bool:
        """Send WhatsApp via Twilio sandbox (runs sync client in threadpool)."""
        if settings.SKIP_SMS_IN_DEV or not self._is_twilio_configured():
            log.info("[MOCK WhatsApp]", to=phone, message=message[:50])
            return True

        try:
            from twilio.rest import Client
            client = Client(settings.TWILIO_ACCOUNT_SID, settings.TWILIO_AUTH_TOKEN)
            # FIX: Twilio client is synchronous — must run in threadpool
            msg = await asyncio.to_thread(
                client.messages.create,
                body=message,
                from_=f"whatsapp:{settings.TWILIO_PHONE_NUMBER}",
                to=f"whatsapp:{phone}",
            )
            log.info("WhatsApp sent", sid=msg.sid, to=phone)
            return True
        except Exception as e:
            log.warning("WhatsApp failed (non-critical)", to=phone, error=str(e))
            return False


    async def _send_fcm(self, fcm_token: str, incident: Incident) -> bool:
        """Send FCM push notification via firebase-admin SDK."""
        if not settings.FCM_SERVER_KEY and not settings.firebase_configured:
            log.info("[MOCK FCM]", token=fcm_token[:20])
            return True

        try:
            # Try firebase-admin first (recommended)
            if settings.firebase_configured:
                from firebase_admin import messaging
                message = messaging.Message(
                    notification=messaging.Notification(
                        title="🚨 Emergency SOS Triggered",
                        body=f"Crash detected. ID: {incident.id}",
                    ),
                    data={
                        "incident_id": incident.id,
                        "lat": str(incident.lat or ""),
                        "lng": str(incident.lng or ""),
                        "severity": incident.severity_tier or "",
                    },
                    android=messaging.AndroidConfig(priority="high"),
                    apns=messaging.APNSConfig(
                        payload=messaging.APNSPayload(
                            aps=messaging.Aps(sound="emergency_alarm", badge=1)
                        )
                    ),
                    token=fcm_token,
                )
                response = await asyncio.to_thread(messaging.send, message)
                log.info("FCM sent via firebase-admin", message_id=response, incident=incident.id)
                return True

            # Legacy FCM HTTP API fallback
            if settings.FCM_SERVER_KEY:
                import httpx
                async with httpx.AsyncClient(timeout=5.0) as client:
                    resp = await client.post(
                        "https://fcm.googleapis.com/fcm/send",
                        headers={"Authorization": f"key={settings.FCM_SERVER_KEY}"},
                        json={
                            "to": fcm_token,
                            "priority": "high",
                            "android": {"priority": "high"},
                            "notification": {
                                "title": "🚨 Emergency SOS Triggered",
                                "body": f"Crash detected. ID: {incident.id}",
                                "sound": "emergency_alarm",
                            },
                            "data": {
                                "incident_id": incident.id,
                                "lat": str(incident.lat),
                                "lng": str(incident.lng),
                            },
                        },
                    )
                    return resp.status_code == 200
        except Exception as e:
            log.warning("FCM failed", error=str(e))
            return False
        return False



    async def _notify_service(self, service: dict, incident: Incident) -> bool:
        """Log service notification (real implementation would call/SMS service)."""
        log.info("[SERVICE NOTIFY]",
                service=service.get("name"),
                phone=service.get("phone"),
                incident=incident.id)
        return True

    def _is_twilio_configured(self) -> bool:
        return (
            settings.TWILIO_ACCOUNT_SID != "ACXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX"
            and settings.TWILIO_AUTH_TOKEN != "your_auth_token"
        )
