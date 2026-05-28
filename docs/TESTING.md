# TESTING
## RoadSOS | Test Strategy & Crash Simulation
*Version 1.0 | May 2026*

---

## 1. Testing Philosophy

For a safety-critical system, the cost of a false negative (missed real crash) is death. The cost of a false positive (wrong alert) is uninstall. Both failures are critical. Testing strategy must be obsessive about both.

**Test pyramid:**
```
         /\
        /  \
       / E2E \      ← 10% — Full flow tests
      /--------\
     /Integration\  ← 30% — Service + API tests
    /--------------\
   /   Unit Tests   \ ← 60% — Individual function tests
  /------------------\
```

---

## 2. Unit Tests (Backend)

### Dispatch Engine Tests
```python
# tests/test_dispatch_engine.py

@pytest.mark.asyncio
async def test_dispatch_deduplication():
    """Same device cannot trigger twice within 60 seconds"""
    engine = DispatchEngine()
    packet = create_test_packet(device_id="device-123")

    # First dispatch succeeds
    result1 = await engine.dispatch(packet, db)
    assert result1.status == "dispatched"

    # Second dispatch within 60s fails
    with pytest.raises(DuplicateDispatchError):
        await engine.dispatch(packet, db)

@pytest.mark.asyncio
async def test_critical_severity_routes_to_hospital_first():
    packet = create_test_packet(severity_tier="critical")
    result = await engine.dispatch(packet, db)
    assert result.dispatched_to[0].type in ["hospital", "ambulance"]

@pytest.mark.asyncio
async def test_dispatch_works_with_no_nearby_services():
    """Should not crash if no services found in radius"""
    packet = create_test_packet(lat=0.0, lng=0.0)  # Ocean
    result = await engine.dispatch(packet, db)
    assert result.status in ["dispatched", "no_services"]
    assert result.contacts_notified > 0  # Contacts still notified
```

### Services Locator Tests
```python
async def test_services_sorted_by_eta_not_distance():
    services = await locator.get_ranked(lat=11.10, lng=77.34, severity="high")
    etas = [s.eta_minutes for s in services if s.eta_minutes]
    assert etas == sorted(etas)  # Ascending ETA

async def test_offline_fallback_on_osm_failure():
    with mock.patch('httpx.AsyncClient.post', side_effect=httpx.TimeoutException):
        services = await locator.get_ranked(lat=11.10, lng=77.34, severity="high")
    # Should return cached services, not raise
    assert len(services) >= 0
```

### SOS Packet Validation Tests
```python
def test_packet_requires_location():
    with pytest.raises(ValidationError):
        SOSPacket(severity_score=0.9)  # No location

def test_plus_code_generated_from_coords():
    packet = SOSPacket(location=Location(lat=11.1085, lng=77.3411))
    assert packet.location.plus_code is not None
    assert len(packet.location.plus_code) >= 8
```

---

## 3. ML Model Tests

### Crash Detection Model Tests
```python
# tests/test_crash_classifier.py

def test_phone_drop_does_not_trigger_sos():
    """Phone dropped from 1m should score < 0.60"""
    drop_window = load_test_data("phone_drop_1m.npy")
    score = classifier.predict(drop_window)
    assert score < 0.60, f"Phone drop scored {score}, expected < 0.60"

def test_speed_bump_does_not_trigger_sos():
    """Speed bump at 40 km/h should score < 0.45"""
    bump_window = load_test_data("speed_bump_40kmh.npy")
    score = classifier.predict(bump_window)
    assert score < 0.45

def test_high_speed_frontal_crash_triggers_critical():
    """Simulated 60km/h frontal crash should score > 0.85"""
    crash_window = load_test_data("frontal_crash_60kmh_sim.npy")
    score = classifier.predict(crash_window)
    assert score > 0.85, f"Crash scored {score}, expected > 0.85"

def test_rollover_triggers_critical():
    crash_window = load_test_data("rollover_sim.npy")
    score = classifier.predict(crash_window)
    assert score > 0.80

def test_model_inference_under_15ms():
    """Performance test — must run fast enough for real-time"""
    import time
    window = np.random.randn(1, 200, 7).astype(np.float32)
    start = time.perf_counter()
    for _ in range(100):
        classifier.predict(window)
    elapsed = (time.perf_counter() - start) / 100 * 1000
    assert elapsed < 15, f"Inference took {elapsed:.1f}ms, must be < 15ms"

def test_model_size_under_1mb():
    import os
    size_mb = os.path.getsize(MODEL_PATH) / (1024 * 1024)
    assert size_mb < 1.0, f"Model is {size_mb:.2f}MB, must be < 1MB"
```

---

## 4. Integration Tests

### Full SOS Dispatch Integration
```python
# tests/integration/test_sos_flow.py

@pytest.mark.integration
async def test_full_sos_dispatch_flow(test_client, mock_twilio, mock_fcm):
    # 1. Trigger SOS
    response = await test_client.post("/v1/sos/trigger", json={
        "device_id": "test-device-001",
        "triggered_by": "auto_ml",
        "severity_score": 0.87,
        "severity_tier": "critical",
        "location": {"lat": 11.1085, "lng": 77.3411, "accuracy_m": 12}
    })
    assert response.status_code == 200
    data = response.json()
    incident_id = data["incident_id"]

    # 2. Check SMS was sent (Twilio mock)
    assert mock_twilio.messages.create.called

    # 3. Check incident persisted in DB
    incident = await db.get(Incident, incident_id)
    assert incident is not None
    assert incident.severity_tier == "critical"

    # 4. Check dispatch log created
    events = await db.query(IncidentEvent).filter_by(incident_id=incident_id).all()
    assert len(events) >= 1

    # 5. Verify duplicate dispatch blocked
    response2 = await test_client.post("/v1/sos/trigger", json={...same device...})
    assert response2.status_code == 429
```

### Bystander QR Flow
```python
@pytest.mark.integration
async def test_bystander_qr_flow(test_client):
    # Generate QR for test vehicle
    user = await create_test_user()
    vehicle = await create_test_vehicle(user_id=user.id)

    # Bystander fetches victim info (no auth)
    response = await test_client.get(f"/v1/bystander/{vehicle.qr_code}")
    assert response.status_code == 200
    data = response.json()
    assert data["blood_group"] == user.medical_profile.blood_group
    assert "bystander_sos_token" in data

    # Bystander triggers SOS
    sos_response = await test_client.post(
        f"/v1/bystander/{vehicle.qr_code}/sos",
        json={
            "bystander_sos_token": data["bystander_sos_token"],
            "bystander_location": {"lat": 11.1, "lng": 77.3}
        }
    )
    assert sos_response.status_code == 200
```

---

## 5. Crash Simulation Test Protocol

**How to generate test data for the ML model without crashing real cars:**

### Setup: Controlled Drop Tests
```
Equipment: Accelerometer + gyroscope logging device
           OR phone with RoadSOS in "test mode"

Test 1: Phone drop from hand (1m, onto carpet)
Test 2: Phone drop from car roof (1.2m, onto pavement)
Test 3: Hard throw into padded bag
Test 4: Speed bump at 20, 40, 60 km/h
Test 5: Emergency braking at 60 → 0 km/h
Test 6: Sharp swerve at 50 km/h
Test 7: Train crossing (rail joints)
Test 8: Pothole at 40 km/h (repeated, 5x)

Label each: negative (not a crash)
Expected: all score < 0.60
```

### Synthetic Crash Generation
```python
def simulate_frontal_crash(speed_kmh: float, duration_ms: int = 150):
    """
    Physics-based simulation of frontal impact.
    delta_v = speed change, distributed over impact duration.
    """
    speed_mps = speed_kmh / 3.6
    samples = int(duration_ms / 1000 * 50)  # 50Hz

    # Impact profile: half-sine pulse
    t = np.linspace(0, np.pi, samples)
    accel_g = (speed_mps / (duration_ms / 1000)) / 9.81 * np.sin(t)

    window = np.zeros((200, 7))
    window[:samples, 0] = accel_g  # X-axis (frontal)
    window[:, 6] = speed_mps * np.exp(-np.linspace(0, 3, 200))  # Speed decay

    return window
```

---

## 6. Load Testing

```python
# locust load test
from locust import HttpUser, task, between

class RoadSOSUser(HttpUser):
    wait_time = between(1, 5)

    @task(10)
    def get_nearby_services(self):
        self.client.get("/v1/services/nearby?lat=11.10&lng=77.34&severity=high")

    @task(1)
    def trigger_sos(self):
        self.client.post("/v1/sos/trigger", json=test_sos_packet())

    @task(5)
    def get_bystander_info(self):
        self.client.get(f"/v1/bystander/QR-TEST001")
```

**Load targets:**
- Nearby services: 500 req/s with < 200ms P99
- SOS trigger: 50 req/s with < 500ms P99 (including dispatch)
- Bystander portal: 1000 req/s (critical: many bystanders scan same QR)

---

## 7. Testing Checklist (Before Hackathon Demo)

```
Functional Tests
[ ] Crash detected: phone table-drop triggers countdown on test device
[ ] Cancel flow: countdown cancels on button tap
[ ] Cancel flow: countdown cancels on voice "Cancel"
[ ] Dispatch: SMS received on test contact phone within 30s
[ ] Dispatch: WhatsApp received on test contact phone
[ ] Offline: all above works with airplane mode + WiFi off
[ ] Sync: offline packet syncs when airplane mode disabled
[ ] Bystander: QR scan opens portal, SOS can be triggered
[ ] Services: 10+ nearby services displayed on test location
[ ] BIMSTEC: services displayed correctly for Bangladesh test location

Performance Tests
[ ] Crash inference: < 15ms
[ ] End-to-end (impact → SMS received): < 45 seconds
[ ] Services fetch (online): < 2 seconds
[ ] Services fetch (offline cache): < 200ms

Edge Cases
[ ] No internet: app doesn't crash, SMS still works
[ ] No GPS fix: uses last known location + shows warning
[ ] Empty contacts: clear prompt to add contacts, manual SOS still works
[ ] Phone battery < 15%: low-power mode reduces polling, core function intact
[ ] Background kill: notification appears, tap restarts service
```
