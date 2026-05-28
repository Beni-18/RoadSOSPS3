# BACKEND ARCHITECTURE
## RoadSOS | FastAPI Services
*Version 1.0 | May 2026*

---

## 1. Technology Stack

| Layer | Choice | Reason |
|---|---|---|
| Framework | FastAPI (Python 3.12) | Async, fast, OpenAPI built-in, ML-native |
| ASGI Server | Uvicorn + Gunicorn | Production-grade, multi-worker |
| ORM | SQLAlchemy 2.0 (async) | Type-safe, async DB access |
| Migrations | Alembic | Schema version control |
| Task Queue | Celery + Redis | Async jobs (reports, ML, cache refresh) |
| Caching | Redis (redis-py async) | Session, rate limit, dedup |
| Validation | Pydantic v2 | Request/response schemas |
| Auth | python-jose (JWT) + passlib | Stateless auth |
| HTTP Client | httpx (async) | OSM, Places, Twilio API calls |
| PDF Generation | WeasyPrint | Incident report PDFs |
| Routing | OSRM client | ETA calculation |
| Logging | structlog | JSON structured logs |
| Testing | pytest + pytest-asyncio | Full async test support |

---

## 2. Project Structure

```
/backend
├── app/
│   ├── main.py                 # FastAPI app factory
│   ├── config.py               # Settings (pydantic-settings)
│   ├── dependencies.py         # Shared FastAPI deps (DB, auth)
│   │
│   ├── routers/
│   │   ├── sos.py              # SOS trigger, confirm, cancel
│   │   ├── services.py         # Nearby services lookup
│   │   ├── profile.py          # User + medical profile
│   │   ├── telemetry.py        # Driving event upload
│   │   ├── hazards.py          # Hazard report + fetch
│   │   ├── incidents.py        # Incident history + reports
│   │   ├── bystander.py        # QR portal data serving
│   │   └── health.py           # Health check endpoint
│   │
│   ├── services/
│   │   ├── dispatch_engine.py  # Core dispatch orchestration
│   │   ├── severity_scorer.py  # Crash severity classification
│   │   ├── services_locator.py # OSM + Places integration
│   │   ├── notification_hub.py # SMS, WhatsApp, FCM, Voice
│   │   ├── report_generator.py # PDF incident reports
│   │   ├── osrm_client.py      # ETA routing
│   │   └── cache_manager.py    # Service cache refresh
│   │
│   ├── models/
│   │   ├── user.py
│   │   ├── incident.py
│   │   ├── service.py
│   │   ├── telemetry.py
│   │   └── hazard.py
│   │
│   ├── schemas/
│   │   ├── sos.py
│   │   ├── services.py
│   │   ├── profile.py
│   │   └── telemetry.py
│   │
│   ├── tasks/                  # Celery async tasks
│   │   ├── report_tasks.py
│   │   ├── cache_tasks.py
│   │   ├── ml_tasks.py
│   │   └── analytics_tasks.py
│   │
│   └── utils/
│       ├── geo.py              # Geo utilities, plus codes
│       ├── country_config.py   # BIMSTEC emergency numbers
│       └── encryption.py       # Medical data encryption
│
├── alembic/                    # DB migrations
├── tests/
├── Dockerfile
├── docker-compose.yml
└── requirements.txt
```

---

## 3. Core Service: Dispatch Engine

```python
# dispatch_engine.py

class DispatchEngine:
    """
    Orchestrates the full emergency dispatch flow.
    Receives a validated SOS packet, routes to all channels,
    and returns dispatch status for each.
    """

    async def dispatch(self, packet: SOSPacket, db: AsyncSession) -> DispatchResult:
        # 1. Deduplicate (prevent double-dispatch within 60s)
        if await self._is_duplicate(packet.device_id):
            raise DuplicateDispatchError()

        # 2. Rank nearby services by ETA
        services = await self.services_locator.get_ranked(
            lat=packet.location.lat,
            lng=packet.location.lng,
            severity=packet.severity.tier,
            country=packet.location.country_code
        )

        # 3. Enrich packet with ranked services
        packet.dispatched_to = services[:5]  # Top 5 services

        # 4. Persist incident (append-only)
        incident = await self._persist_incident(packet, db)

        # 5. Fan out notifications (async, non-blocking)
        dispatch_tasks = [
            self.notification_hub.notify_contacts(packet),
            self.notification_hub.notify_services(packet),
            self.notification_hub.auto_dial_emergency(packet),
        ]
        results = await asyncio.gather(*dispatch_tasks, return_exceptions=True)

        # 6. Queue async report generation
        generate_report.delay(incident.id)

        return DispatchResult(
            incident_id=incident.id,
            dispatched_to=services[:5],
            channels_attempted=len(dispatch_tasks),
            channels_succeeded=sum(1 for r in results if not isinstance(r, Exception))
        )

    async def _is_duplicate(self, device_id: str) -> bool:
        key = f"sos:dedup:{device_id}"
        exists = await redis.get(key)
        if exists:
            return True
        await redis.setex(key, 60, "1")
        return False
```

---

## 4. Core Service: Services Locator

```python
# services_locator.py

OVERPASS_URL = "https://overpass-api.de/api/interpreter"

SERVICE_QUERIES = {
    "hospital": '[amenity=hospital][~"emergency"~"yes"]',
    "police": '[amenity=police]',
    "ambulance": '[emergency=ambulance_station]',
    "towing": '[shop=car_repair][~"towing"~"yes"]',
    "puncture": '[shop=tyres]',
    "fuel": '[amenity=fuel]',
}

class ServicesLocator:
    async def get_ranked(
        self,
        lat: float,
        lng: float,
        severity: str,
        country: str,
        radius_km: int = 25
    ) -> list[EmergencyService]:

        # Priority order based on severity
        if severity == "critical":
            priority_types = ["hospital", "ambulance", "police", "towing"]
        elif severity == "high":
            priority_types = ["hospital", "police", "ambulance", "towing"]
        else:
            priority_types = ["police", "hospital", "towing", "puncture"]

        services = []
        for stype in priority_types:
            fetched = await self._fetch_osm(lat, lng, radius_km, stype)
            services.extend(fetched)

        # Get ETAs from OSRM
        services_with_eta = await self._add_etas(lat, lng, services)

        # Sort by ETA, not distance
        return sorted(services_with_eta, key=lambda s: s.eta_minutes)

    async def _fetch_osm(self, lat, lng, radius_km, stype) -> list:
        query = f"""
        [out:json][timeout:10];
        node{SERVICE_QUERIES[stype]}
          (around:{radius_km * 1000},{lat},{lng});
        out body;
        """
        async with httpx.AsyncClient() as client:
            resp = await client.post(OVERPASS_URL, data={"data": query})
            return self._parse_osm_response(resp.json(), stype)
```

---

## 5. Notification Hub

```python
# notification_hub.py

class NotificationHub:
    """
    Cascade notification strategy:
    1. API push (FCM) — needs internet
    2. WhatsApp — needs 2G data
    3. SMS (Twilio) — needs cellular only
    4. Voice call — needs cellular
    """

    async def notify_contacts(self, packet: SOSPacket) -> None:
        contacts = packet.victim_profile.emergency_contacts
        message = self._build_message(packet)
        whatsapp_url = self._build_location_url(packet)

        tasks = []
        for contact in contacts:
            tasks.extend([
                self._send_whatsapp(contact.phone, message, whatsapp_url),
                self._send_sms(contact.phone, message),
                self._send_push(contact.fcm_token, packet),
            ])
        await asyncio.gather(*tasks, return_exceptions=True)

    def _build_message(self, packet: SOSPacket) -> str:
        return (
            f"EMERGENCY: {packet.victim_profile.name} may have been in a crash. "
            f"Location: https://maps.google.com/?q={packet.location.lat},{packet.location.lng} "
            f"Blood Group: {packet.victim_profile.blood_group}. "
            f"Call 108 immediately. Incident: {packet.incident_id[:8]}"
        )
```

---

## 6. WebSocket Real-Time Server

```python
# main.py (WebSocket setup)

from fastapi import WebSocket
manager = ConnectionManager()

@app.websocket("/ws/incident/{incident_id}")
async def incident_tracking(websocket: WebSocket, incident_id: str):
    await manager.connect(websocket, incident_id)
    try:
        while True:
            # Push dispatch status updates to bystander portal
            status = await get_incident_status(incident_id)
            await websocket.send_json(status.dict())
            await asyncio.sleep(5)
    except WebSocketDisconnect:
        manager.disconnect(websocket, incident_id)
```

---

## 7. Known Drawbacks & Mitigations

| Drawback | Root Cause | Mitigation |
|---|---|---|
| OSM Overpass rate limits (1 req/s free) | Public API limits | Self-host Overpass instance OR cache aggressively on SQLite |
| Twilio SMS latency in India (~3–5s) | International routing | Use Twilio India DLT registered sender + local number pool |
| OSRM cold start on Fly.io free tier | Container sleep | Keep-alive ping every 5 min; pre-warm on SOS trigger |
| PDF generation blocking (WeasyPrint) | CPU-intensive | Always async via Celery; never in request path |
| Python GIL limits true parallelism | Threading model | Uvicorn multi-process (--workers 4) + async I/O |
| No horizontal scaling on Render free | Single instance | Rate limit + queue; upgrade only when users > 1000 |
