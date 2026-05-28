# REALTIME SYSTEMS
## RoadSOS | WebSockets, Live Tracking & Push Events
*Version 1.0 | May 2026*

---

## 1. Real-Time Use Cases

| Use case | Users | Update frequency | Technology |
|---|---|---|---|
| Active incident status (family view) | Emergency contacts | Every 5s | WebSocket |
| Bystander portal incident tracking | Bystanders | Every 5s | WebSocket |
| Nearby hazard updates (driving) | Active drivers | Every 60s | HTTP polling |
| Dispatch status updates | SOS user | Push on event | FCM |
| Fleet live vehicle positions | Fleet managers | Every 30s (Phase 2) | WebSocket |

---

## 2. WebSocket Architecture

```python
# app/routers/realtime.py

from fastapi import WebSocket, WebSocketDisconnect
from app.services.connection_manager import ConnectionManager

manager = ConnectionManager()

@app.websocket("/ws/incident/{incident_id}")
async def incident_status_ws(websocket: WebSocket, incident_id: str):
    """
    Family member / bystander tracks active incident status in real-time.
    Authenticated via token in query param:
    ws://api.roadsos.app/ws/incident/INC-123?token=eyJ...
    """
    token = websocket.query_params.get("token")
    if not await validate_ws_token(token, incident_id):
        await websocket.close(code=4001)  # Unauthorized
        return

    await manager.connect(websocket, room=f"incident:{incident_id}")

    try:
        while True:
            # Send current status every 5 seconds
            status = await get_incident_status(incident_id)
            await websocket.send_json({
                "type": "incident_update",
                "data": status.dict(),
                "timestamp": datetime.utcnow().isoformat()
            })
            await asyncio.sleep(5)

    except WebSocketDisconnect:
        manager.disconnect(websocket, room=f"incident:{incident_id}")
```

### Connection Manager
```python
class ConnectionManager:
    def __init__(self):
        self.rooms: dict[str, set[WebSocket]] = defaultdict(set)

    async def connect(self, websocket: WebSocket, room: str):
        await websocket.accept()
        self.rooms[room].add(websocket)

    def disconnect(self, websocket: WebSocket, room: str):
        self.rooms[room].discard(websocket)
        if not self.rooms[room]:
            del self.rooms[room]

    async def broadcast(self, room: str, message: dict):
        """Push update to all subscribers of a room."""
        dead = set()
        for ws in self.rooms.get(room, set()):
            try:
                await ws.send_json(message)
            except Exception:
                dead.add(ws)
        for ws in dead:
            self.rooms[room].discard(ws)
```

---

## 3. Event Types & Schemas

### Incident Update Event
```json
{
  "type": "incident_update",
  "data": {
    "incident_id": "INC-20456",
    "status": "active",
    "severity_tier": "critical",
    "location": { "lat": 11.1085, "lng": 77.3411 },
    "dispatched_to": [
      { "name": "GH Tiruppur", "status": "notified", "eta_min": 8 }
    ],
    "contacts_status": [
      { "name": "Priya", "channel": "sms", "delivered": true }
    ],
    "elapsed_seconds": 47
  },
  "timestamp": "2026-05-27T14:32:58Z"
}
```

### Dispatch Status Event (FCM Push)
```json
{
  "notification": {
    "title": "🚨 Emergency Alert",
    "body": "Arjun may be in a crash. Location: NH544, Tiruppur"
  },
  "data": {
    "type": "dispatch_status",
    "incident_id": "INC-20456",
    "action": "view_incident",
    "severity": "critical",
    "location_url": "https://maps.google.com/?q=11.1085,77.3411"
  },
  "android": {
    "priority": "high",
    "notification": {
      "channel_id": "emergency_alerts",
      "sound": "alarm",
      "vibrate_timings_millis": [0, 500, 250, 500]
    }
  },
  "apns": {
    "headers": { "apns-priority": "10" },
    "payload": {
      "aps": {
        "sound": "emergency_alarm.caf",
        "badge": 1,
        "interruption-level": "critical"
      }
    }
  }
}
```

### Hazard Alert Event (SSE — Server-Sent Events for driving)
```javascript
// Mobile app subscribes while driving
const eventSource = new EventSource(
  `${API_URL}/v1/hazards/stream?lat=${lat}&lng=${lng}&radius=5`
);

eventSource.onmessage = (event) => {
  const hazard = JSON.parse(event.data);
  dispatch(addHazardToMap(hazard));
  if (hazard.distance_m < 500) triggerHazardAlert(hazard);
};
```

---

## 4. Push Notification System

### Android Critical Notifications
```typescript
// Create high-priority notification channel on app startup
async function createEmergencyChannel() {
  await Notifications.setNotificationChannelAsync('emergency_alerts', {
    name: 'Emergency Alerts',
    importance: Notifications.AndroidImportance.MAX,
    vibrationPattern: [0, 500, 250, 500],
    lightColor: '#FF0000',
    sound: 'emergency_alarm',
    bypassDnd: true,        // Bypass Do Not Disturb
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
  });
}
```

### iOS Critical Alerts
```typescript
// Requires special Apple entitlement (apply for it)
const { status } = await Notifications.requestPermissionsAsync({
  ios: {
    allowAlert: true,
    allowBadge: true,
    allowSound: true,
    allowCriticalAlerts: true,  // Bypasses silent mode
  },
});
```

### FCM Server-Side (FastAPI)
```python
import firebase_admin
from firebase_admin import messaging

async def send_emergency_push(fcm_token: str, incident: Incident) -> bool:
    message = messaging.Message(
        token=fcm_token,
        notification=messaging.Notification(
            title="🚨 Emergency Alert",
            body=f"{incident.user.name} may be in a crash. Tap to see location."
        ),
        android=messaging.AndroidConfig(
            priority='high',
            notification=messaging.AndroidNotification(
                channel_id='emergency_alerts',
                sound='default',
                notification_priority=messaging.NotificationPriority.PRIORITY_HIGH,
            )
        ),
        apns=messaging.APNSConfig(
            headers={'apns-priority': '10'},
            payload=messaging.APNSPayload(
                aps=messaging.Aps(
                    sound='default',
                    badge=1,
                    content_available=True,
                )
            )
        ),
        data={
            'incident_id': incident.id,
            'type': 'emergency_dispatch',
            'lat': str(incident.lat),
            'lng': str(incident.lng),
        }
    )

    try:
        response = messaging.send(message)
        return True
    except messaging.UnregisteredError:
        # Token expired — remove from DB
        await remove_fcm_token(fcm_token)
        return False
```

---

## 5. Live Location Sharing

### Victim Location Stream (to family during SOS)
```typescript
// After SOS confirmed, victim's location updates every 10s to family
function startLocationSharing(incidentId: string) {
  const sub = watchPositionAsync({ accuracy: Location.Accuracy.High }, async (loc) => {
    await api.post(`/v1/incidents/${incidentId}/location`, {
      lat: loc.coords.latitude,
      lng: loc.coords.longitude,
      accuracy: loc.coords.accuracy,
    });
  });

  // Stop after 30 minutes (battery protection)
  setTimeout(() => sub.remove(), 30 * 60 * 1000);
  return sub;
}
```

### Family View — Real-Time Location Map (React Native)
```typescript
function FamilyTrackingScreen({ incidentId }) {
  const [location, setLocation] = useState(null);

  useEffect(() => {
    const ws = new WebSocket(
      `${WS_URL}/ws/incident/${incidentId}?token=${auth.token}`
    );

    ws.onmessage = (event) => {
      const update = JSON.parse(event.data);
      if (update.data.location) {
        setLocation(update.data.location);
      }
    };

    return () => ws.close();
  }, [incidentId]);

  return (
    <MapView>
      {location && <Marker coordinate={location} title="Arjun's last location" />}
    </MapView>
  );
}
```

---

## 6. Known Real-Time Drawbacks & Mitigations

| Drawback | Root Cause | Mitigation |
|---|---|---|
| WebSocket connections expensive (stateful) | Memory per connection | Limit WS to active incidents only; HTTP poll for low-frequency data |
| WebSocket drops on mobile network switch | 4G→WiFi transition | Client auto-reconnect with exponential backoff |
| FCM delivery not guaranteed | Google infrastructure | FCM + SMS + WhatsApp triple-channel (redundancy) |
| iOS silent mode blocks emergency sound | Default iOS behavior | Apply for Critical Alerts entitlement from Apple |
| GPS location updates drain battery | Continuous high-accuracy GPS | Stop sharing after 30 minutes; reduce accuracy after 15 min |
| WS server state lost on Render restart | In-memory connection map | Migrate to Redis Pub/Sub for connection state at Stage 3 |
