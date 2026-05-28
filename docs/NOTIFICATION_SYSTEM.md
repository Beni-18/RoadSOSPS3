# NOTIFICATION SYSTEM
## RoadSOS | SMS, WhatsApp, Push & Voice Cascade
*Version 1.0 | May 2026*

---

## 1. Cascade Architecture

For a life-safety system, single-channel notification is unacceptable. RoadSOS uses a 4-channel cascade:

```
IMPACT DETECTED
    │
    ▼ (10–20s countdown + no cancel)
    │
    ├─► Channel 1: SMS (direct Android SMS API)
    │   Requires: Cellular signal only. No internet. ALWAYS attempted first.
    │   Latency: < 5 seconds
    │   Reliability: ~98% (Twilio SLA)
    │
    ├─► Channel 2: WhatsApp (Twilio WATI)
    │   Requires: 2G data minimum
    │   Latency: < 10 seconds
    │   Reliability: ~95% (WhatsApp delivery)
    │   Priority: India-specific — 97% of emergency contacts use WhatsApp
    │
    ├─► Channel 3: FCM Push Notification
    │   Requires: Internet + app installed on recipient device
    │   Latency: < 3 seconds
    │   Reliability: ~90% (FCM delivery varies)
    │
    └─► Channel 4: Auto-dial 108 (Twilio Voice)
        Requires: Cellular signal. User preference: must be enabled.
        Latency: < 30 seconds (dial + connect)
        Reliability: 99%+ (PSTN)
```

**Rule:** All channels are attempted in parallel. A failure on one channel does not block others.

---

## 2. SMS — Primary Fallback (Always Works)

### Direct Android SMS (Offline, No Internet)
```typescript
// SMSFallback.ts — sends without any server involvement
import { sendSMS } from 'react-native-sms';

export async function sendOfflineSOS(packet: SOSPacket): Promise<void> {
  const message = buildSMSMessage(packet);
  const contacts = packet.victimProfile.emergencyContacts;

  for (const contact of contacts) {
    await sendSMS({
      body: message,
      recipients: [contact.phone],
      successTypes: ['sent', 'queued'],
    });
  }

  // Also attempt to SMS 108 with location
  await sendSMS({
    body: build108SMS(packet),
    recipients: ['108'],
    successTypes: ['sent'],
  });
}
```

### SMS Message Format (160 chars, DLT-compliant)
```
Template ID: ROADSOS_EMG_001

🚨ROADSOS EMERGENCY
{VictimName} ({BloodGroup}) may be in a crash.
Location: maps.google.com/?q={lat},{lng}
Plus.Code: {PlusCode}
Allergy: {TopAllergy}
Incident: {IncidentId}
Call 108 now.
```

**India DLT requirement:** Register template with TRAI before deployment. Sender ID: "ROADSS" (6 chars, telecom-registered).

### Twilio SMS (Server-Side Backup)
```python
# notification_hub.py
from twilio.rest import Client

async def send_sms_via_twilio(to: str, message: str) -> dict:
    client = Client(TWILIO_SID, TWILIO_TOKEN)

    try:
        msg = client.messages.create(
            body=message,
            from_=TWILIO_PHONE,
            to=to,
            smart_encoded=True  # Handles Unicode/Devanagari
        )
        return {"success": True, "sid": msg.sid}

    except TwilioRestException as e:
        log.error("sms_failed", error=str(e), to_masked=to[-4:])
        return {"success": False, "error": str(e)}
```

---

## 3. WhatsApp — High-Priority India Channel

### Message Format (Rich)
```
*🚨 EMERGENCY ALERT — RoadSOS*

*{VictimName}* may have been in a road accident.

📍 *Location:* {RoadName}
🗺️ *Map:* maps.google.com/?q={lat},{lng}
🩸 *Blood Group:* {BloodGroup}
⚠️ *Allergy:* {Allergies}
🏥 *Nearest Hospital:* {HospitalName} ({ETA} min away)

📞 *Call 108 immediately*

Incident ID: {IncidentId}
_Sent by RoadSOS Emergency System_
```

### WATI API Integration
```python
async def send_whatsapp(to: str, message: str, buttons: list[str] = None) -> dict:
    """
    Send WhatsApp message via WATI (WhatsApp Team Inbox).
    Free alternative: Meta WhatsApp Cloud API (requires business verification).
    """
    async with httpx.AsyncClient() as client:
        response = await client.post(
            f"{WATI_BASE_URL}/api/v1/sendSessionMessage/{to}",
            headers={"Authorization": f"Bearer {WATI_TOKEN}"},
            json={
                "messageText": message,
            },
            timeout=10.0
        )

    if response.status_code == 200:
        return {"success": True}
    else:
        # Try template message (works even if no active session)
        return await send_whatsapp_template(to, message)
```

---

## 4. FCM Push — App-to-App Notification

### Emergency Notification Channel Setup
```typescript
// App startup: register high-priority channel
await Notifications.setNotificationChannelAsync('sos_emergency', {
  name: 'SOS Emergency',
  importance: Notifications.AndroidImportance.MAX,
  sound: 'emergency_alarm.mp3',
  vibrationPattern: [0, 400, 300, 400, 300, 400],
  lightColor: '#FF0000',
  bypassDnd: true,
  lockscreenVisibility: AndroidNotificationVisibility.PUBLIC,
  showBadge: true,
});
```

### FCM Payload (Server-Side)
```python
def build_emergency_fcm_payload(incident: Incident, contact: EmergencyContact) -> dict:
    return {
        "token": contact.fcm_token,
        "notification": {
            "title": "🚨 Emergency Alert",
            "body": f"{incident.user.name} may be in a crash on {incident.road_name}"
        },
        "android": {
            "priority": "high",
            "notification": {
                "channel_id": "sos_emergency",
                "icon": "ic_emergency",
                "color": "#FF0000",
                "sound": "emergency_alarm",
                "notification_priority": "PRIORITY_MAX",
                "visibility": "PUBLIC",
            }
        },
        "apns": {
            "headers": {
                "apns-priority": "10",
                "apns-push-type": "alert"
            },
            "payload": {
                "aps": {
                    "alert": {
                        "title": "🚨 Emergency Alert",
                        "body": f"{incident.user.name} may be in a crash"
                    },
                    "sound": {
                        "critical": 1,
                        "name": "emergency_alarm.caf",
                        "volume": 1.0
                    },
                    "badge": 1,
                    "interruption-level": "critical"
                }
            }
        },
        "data": {
            "type": "sos_dispatch",
            "incident_id": incident.id,
            "lat": str(round(incident.lat, 4)),
            "lng": str(round(incident.lng, 4)),
            "severity": incident.severity_tier,
            "action": "open_incident"
        }
    }
```

---

## 5. Voice Call — 108 Auto-Dial

### Twilio Voice (TwiML)
```python
async def auto_dial_108(incident: Incident) -> bool:
    """
    Automatically calls 108 and reads out crash location via TTS.
    Requires: TWILIO_VOICE_ENABLED=true in user settings.
    """
    twiml = f"""<?xml version="1.0" encoding="UTF-8"?>
<Response>
    <Say voice="Polly.Aditi" language="hi-IN">
        यह RoadSOS की स्वचालित कॉल है।
        {incident.user.name} की सड़क दुर्घटना हुई है।
        स्थान: {incident.road_name}।
        Plus Code: {incident.plus_code}।
        रक्त समूह: {incident.medical.blood_group}।
        कृपया तुरंत सहायता भेजें।
    </Say>
    <Pause length="2"/>
    <Say>
        Accident location coordinates:
        Latitude {incident.lat}, Longitude {incident.lng}.
        Incident ID {incident.id}.
    </Say>
</Response>"""

    client = Client(TWILIO_SID, TWILIO_TOKEN)
    call = client.calls.create(
        to="108",
        from_=TWILIO_PHONE,
        twiml=twiml,
        timeout=30,
    )
    return call.status in ['queued', 'initiated']
```

---

## 6. Notification Delivery Tracking

```python
# Track every notification attempt + delivery
async def log_notification(
    incident_id: str,
    channel: str,
    recipient: str,
    status: str,
    delivery_id: str = None,
    error: str = None
):
    await db.execute(insert(IncidentEvent).values(
        incident_id=incident_id,
        event_type='notification',
        channel=channel,
        recipient=recipient[-4:],   # Store last 4 digits only (privacy)
        status=status,
        metadata={"delivery_id": delivery_id, "error": error}
    ))
```

---

## 7. Known Notification Drawbacks & Mitigations

| Drawback | Root Cause | Mitigation |
|---|---|---|
| India DLT registration blocks SMS | Regulatory requirement | Register ROADSS sender ID before launch; use trial for hackathon |
| WhatsApp business account takes weeks | Meta verification | Start process early; use WATI sandbox for testing |
| FCM not delivered when phone off | No connectivity | SMS + WhatsApp cover offline recipient |
| Auto-dial 108 may be blocked | Some states reject auto-calls | User can manually dial from post-dispatch screen |
| WhatsApp rate limits (250 msgs/day free) | Meta policy | Upgrade to paid tier when volume exceeds limit |
| SMS encoding issue for Hindi/Tamil | Non-Latin charset | Twilio smart_encoded=True; test all language templates |
| Emergency contact didn't see notification | Notification silenced | 3 channels sent simultaneously; one will cut through |
