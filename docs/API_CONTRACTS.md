# API CONTRACTS
## RoadSOS | REST API Specification
*Version 1.0 | May 2026 | Base URL: https://api.roadsos.app/v1*

---

## Authentication
All endpoints (except `/auth/*` and `/bystander/*`) require:
```
Authorization: Bearer <access_token>
```
Access tokens expire in 15 minutes. Use `/auth/refresh` to renew.

---

## 1. Auth Endpoints

### POST `/auth/otp/send`
Send OTP to phone number.
```json
Request: { "phone": "+91-9876543210" }
Response 200: { "otp_sent": true, "expires_in": 300 }
```

### POST `/auth/otp/verify`
Verify OTP and get tokens.
```json
Request: { "phone": "+91-9876543210", "otp": "123456" }
Response 200: {
  "access_token": "eyJ...",
  "refresh_token": "eyJ...",
  "user_id": "uuid",
  "is_new_user": true
}
```

### POST `/auth/refresh`
```json
Request: { "refresh_token": "eyJ..." }
Response 200: { "access_token": "eyJ..." }
```

---

## 2. SOS Endpoints

### POST `/sos/trigger`
Create and dispatch a new SOS incident.
```json
Request:
{
  "device_id": "device-uuid",
  "triggered_by": "auto_ml",       // auto_ml | manual | bystander
  "severity_score": 0.87,
  "severity_tier": "critical",
  "location": {
    "lat": 11.1085,
    "lng": 77.3411,
    "accuracy_m": 12,
    "plus_code": "7J4VQJFQ+MR",
    "road_name": "NH544"
  },
  "sensor_snapshot": {             // For ML training (opt-in)
    "delta_v": 18.4,
    "impact_axis": "frontal",
    "pre_impact_speed": 62.3
  },
  "vehicle_id": "vehicle-uuid"
}

Response 200:
{
  "incident_id": "INC-20456",
  "status": "dispatched",
  "dispatched_to": [
    {
      "type": "hospital",
      "name": "GH Tiruppur",
      "phone": "04212234567",
      "distance_km": 3.2,
      "eta_minutes": 8,
      "status": "notified"
    },
    {
      "type": "ambulance",
      "name": "108 Service",
      "phone": "108",
      "status": "dialing"
    },
    {
      "type": "police",
      "name": "Tiruppur North PS",
      "phone": "04212229100",
      "status": "notified"
    }
  ],
  "contacts_notified": 2,
  "bystander_url": "https://sos.roadsos.app/b/QR-XXXXX",
  "report_eta_minutes": 5
}

Error 429: { "error": "duplicate_dispatch", "retry_after": 60 }
```

### POST `/sos/{incident_id}/cancel`
Cancel an in-progress SOS (before dispatch completes).
```json
Request: { "reason": "false_positive" }   // false_positive | user_ok | test
Response 200: { "cancelled": true, "incident_id": "INC-20456" }
```

### POST `/sos/{incident_id}/resolve`
Mark incident as resolved (services arrived).
```json
Request: { "resolution": "services_arrived" }
Response 200: { "resolved": true }
```

### POST `/sos/sync`
Sync offline-queued SOS packets (called on network reconnect).
```json
Request: {
  "packets": [ { ...SOSPacket }, { ...SOSPacket } ]
}
Response 200: {
  "synced": 2,
  "failed": 0,
  "results": [{ "incident_id": "X", "status": "dispatched" }]
}
```

---

## 3. Services Endpoints

### GET `/services/nearby`
Fetch ranked nearby emergency services.
```
Query params:
  lat=11.1085
  lng=77.3411
  severity=critical         // possible | probable | high | critical
  radius_km=25              // default: 25
  types=hospital,ambulance  // optional filter
  country=IN                // optional, auto-detected from lat/lng
```
```json
Response 200:
{
  "services": [
    {
      "id": "osm-node-12345",
      "name": "GH Tiruppur",
      "type": "hospital",
      "sub_type": "trauma_centre",
      "lat": 11.1020,
      "lng": 77.3390,
      "phone": "04212234567",
      "distance_km": 3.2,
      "eta_minutes": 8,
      "address": "Dr. Nanjappa Rd, Tiruppur",
      "verified": true
    }
  ],
  "total": 14,
  "cached": false
}
```

### GET `/services/cache`
Download offline service cache for a region (called on WiFi).
```
Query: lat=11.10 lng=77.34 radius_km=100
```
```json
Response 200:
{
  "services": [...],  // Full list, all types
  "total": 247,
  "cache_valid_until": "2026-06-03T00:00:00Z",
  "region_hash": "sha256-abc123"
}
```

---

## 4. Profile Endpoints

### GET `/profile/me`
```json
Response 200:
{
  "user_id": "uuid",
  "name": "Arjun Kumar",
  "phone": "+91-9876543210",
  "medical": {
    "blood_group": "O+",
    "allergies": ["penicillin"],
    "conditions": ["diabetic"],
    "medications": ["metformin 500mg"]
  },
  "emergency_contacts": [
    { "name": "Priya", "phone": "+91-9876500001", "relationship": "mother" }
  ],
  "vehicles": [
    { "id": "v-uuid", "qr_code": "QR-XXXXX", "type": "two_wheeler" }
  ]
}
```

### PUT `/profile/medical`
```json
Request: {
  "blood_group": "O+",
  "allergies": ["penicillin"],
  "conditions": ["diabetic"],
  "medications": ["metformin 500mg"],
  "insurance_no": "BAJAJ-12345"
}
Response 200: { "updated": true }
```

### GET `/profile/qr`
Get vehicle QR code as SVG string.
```
Query: vehicle_id=v-uuid
Response 200: { "qr_svg": "<svg>...", "qr_url": "https://sos.roadsos.app/b/QR-XXXXX" }
```

---

## 5. Bystander Endpoints (No Auth Required)

### GET `/bystander/{qr_code}`
Fetch victim medical summary for bystander display.
```json
Response 200:
{
  "victim_name": "Arjun",          // First name only
  "blood_group": "O+",
  "critical_allergies": ["penicillin"],
  "conditions": ["diabetic"],
  "emergency_contacts": [
    { "name": "Priya (Mother)", "phone_masked": "+91-987***0001" }
  ],
  "emergency_numbers": {
    "ambulance": "108",
    "police": "100"
  },
  "first_aid_guide": "https://roadsos.app/aid/general",
  "bystander_sos_token": "tmp-token-xyz"  // 15-min token to trigger SOS
}
```

### POST `/bystander/{qr_code}/sos`
Bystander triggers SOS on behalf of victim.
```json
Request:
{
  "bystander_sos_token": "tmp-token-xyz",
  "bystander_location": { "lat": 11.1085, "lng": 77.3411 },
  "description": "Car rolled over, driver unconscious"
}
Response 200: { "incident_id": "INC-20457", "dispatched": true }
```

---

## 6. Hazard Endpoints

### GET `/hazards`
```
Query: lat=11.10 lng=77.34 radius_km=5
```
```json
Response 200:
{
  "hazards": [
    {
      "id": "hz-uuid",
      "type": "pothole",
      "lat": 11.1050,
      "lng": 77.3400,
      "severity": 3,
      "reported_count": 12,
      "expires_at": "2026-05-27T16:00:00Z"
    }
  ]
}
```

### POST `/hazards/report`
```json
Request: {
  "type": "pothole",              // pothole | animal | accident | waterlogging
  "lat": 11.1050,
  "lng": 77.3400,
  "severity": 3
}
Response 201: { "hazard_id": "hz-uuid", "expires_at": "..." }
```

---

## 7. Incident History

### GET `/incidents`
```json
Response 200:
{
  "incidents": [
    {
      "id": "INC-20456",
      "created_at": "2026-05-27T14:32:11Z",
      "severity_tier": "critical",
      "status": "resolved",
      "location_summary": "NH544, Tiruppur",
      "report_ready": true
    }
  ]
}
```

### GET `/incidents/{id}/report`
Returns PDF incident report URL or inline.
```json
Response 200: { "report_url": "https://cdn.roadsos.app/reports/INC-20456.pdf" }
Response 202: { "status": "generating", "eta_seconds": 30 }
```

---

## 8. Telemetry Endpoint

### POST `/telemetry/events`
Batch upload driving events for ML training (opt-in).
```json
Request:
{
  "session_id": "session-uuid",
  "consent_version": "1.2",
  "events": [
    {
      "event_type": "hard_brake",
      "timestamp": "2026-05-27T14:30:00Z",
      "road_segment_id": "osm-way-98765",  // Anonymized
      "ml_score": 0.12,
      "label": null,                        // No ground truth yet
      "vehicle_type": "two_wheeler"
    }
  ]
}
Response 200: { "received": 14, "queued_for_training": 14 }
```

---

## Error Codes

| Code | Meaning |
|---|---|
| 400 | Invalid request payload |
| 401 | Missing or expired token |
| 403 | Forbidden (e.g., accessing another user's data) |
| 404 | Resource not found |
| 409 | Conflict (e.g., duplicate incident) |
| 422 | Validation error (Pydantic) |
| 429 | Rate limit exceeded |
| 503 | External service unavailable (OSM, Twilio) |
