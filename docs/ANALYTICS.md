# ANALYTICS
## RoadSOS | Event Tracking, Dashboards & KPIs
*Version 1.0 | May 2026*

---

## 1. Analytics Philosophy

Track what matters for safety and business. Don't track everything just because you can.

**Primary purpose:** Measure the 3 metrics that define company success:
1. False-positive rate per 1,000 driving hours
2. Detection recall on confirmed crash events
3. Time-to-dispatch from impact

**Secondary purpose:** Product improvement and fleet/insurance reporting.

---

## 2. Core Events to Track

### Safety Events (Critical — Never disable)
```typescript
// Every SOS trigger
analytics.track('sos_triggered', {
  incident_id: incidentId,
  triggered_by: 'auto_ml' | 'manual' | 'bystander',
  severity_tier: 'critical' | 'probable' | 'possible',
  ml_score: 0.87,
  country: 'IN',
  road_type: 'highway' | 'urban' | 'rural',
  network_state: 'online' | 'offline' | '2g',
  // NOT included: exact lat/lng (privacy)
});

// SOS cancelled (false positive indicator)
analytics.track('sos_cancelled', {
  incident_id: incidentId,
  cancelled_at_second: 14,
  cancel_method: 'button' | 'voice',
  ml_score: 0.68,
});

// Time-to-dispatch (primary KPI)
analytics.track('dispatch_completed', {
  incident_id: incidentId,
  elapsed_ms: 28400,    // 28.4 seconds from impact
  channels_attempted: 4,
  channels_succeeded: 3,
  sms_delivered: true,
  whatsapp_delivered: true,
});
```

### Product Events (For improvement)
```typescript
analytics.track('crash_detection_started');      // Background service started
analytics.track('crash_detection_stopped', { reason }); // Service killed / stopped
analytics.track('offline_cache_used', { services_count, staleness_hours });
analytics.track('bystander_portal_opened', { qr_code_age_hours });
analytics.track('bystander_sos_triggered');
analytics.track('voice_sos_activated', { language, success });
analytics.track('report_downloaded', { incident_id });
analytics.track('hazard_reported', { type, severity });
```

### Funnel Events (For retention)
```typescript
analytics.track('onboarding_started');
analytics.track('onboarding_completed', { time_seconds });
analytics.track('medical_profile_filled', { completeness_pct });
analytics.track('emergency_contacts_added', { count });
analytics.track('qr_sticker_generated');
analytics.track('app_session_started', { is_driving: true | false });
```

---

## 3. Analytics Implementation

### Tool Choice (Free for MVP)
```
PostHog (self-hosted or cloud) — open source, free up to 1M events/month
Alternative: Mixpanel free tier (1K tracked users)
DO NOT USE: Firebase Analytics alone (not enough custom event flexibility)
```

### React Native Setup
```typescript
// analytics.ts
import PostHog from 'posthog-react-native';

const posthog = new PostHog('phc_your_key', {
  host: 'https://app.posthog.com',
  disabled: __DEV__,              // Don't track in development
  persistence: 'memory',          // Don't store device ID long-term (privacy)
  captureScreenViews: false,      // Manual tracking only
});

export function track(event: string, properties?: Record<string, unknown>) {
  // Never include PII or exact GPS coordinates
  posthog.capture(event, {
    ...sanitize(properties),
    app_version: APP_VERSION,
    platform: Platform.OS,
    country: getCountryCode(),
  });
}

function sanitize(props: Record<string, unknown>) {
  // Remove any fields that could be PII
  const { lat, lng, phone, name, email, ...safe } = props as any;
  return safe;
}
```

---

## 4. Key Dashboards

### Dashboard 1: Safety Performance (Primary)

| Metric | Formula | Target | Current |
|---|---|---|---|
| False positive rate | Cancelled SOS / driving hours | < 0.5 / 1000h | Track |
| Detection recall | Confirmed SOS / total crashes | > 92% | Track |
| Time-to-dispatch | Avg dispatch_completed.elapsed_ms | < 45,000ms | Track |
| Offline dispatch rate | SMS-only / total dispatches | Track | Track |
| Background uptime | Sessions active / sessions started | > 95% | Track |

### Dashboard 2: Product Health

| Metric | Target |
|---|---|
| D1 retention | > 80% |
| D7 retention | > 60% |
| D30 retention | > 40% |
| Onboarding completion rate | > 85% |
| Medical profile completion | > 70% |
| Emergency contacts added | > 90% of users |
| QR code generated | > 80% of users |
| Telemetry opt-in rate | > 30% (incentivize) |

### Dashboard 3: Incident Operations

| Metric | Description |
|---|---|
| Active incidents (now) | Real-time count |
| Incidents today / week / month | Volume trend |
| Avg services dispatched per incident | Dispatch coverage |
| Bystander activations | QR usage rate |
| Reports generated | Documentation completion |
| Offline-to-sync gap | Avg time from crash to server sync |

### Dashboard 4: Fleet (B2B)

| Metric | Description |
|---|---|
| Fleet vehicles monitored (active) | Contracted vs. active |
| Incidents per fleet per month | Safety KPI for fleet manager |
| Avg response time by region | Coverage quality |
| False positive rate by fleet | Trust indicator |
| Reports downloaded | Engagement |

---

## 5. Celery Analytics Jobs

```python
# tasks/analytics_tasks.py

@celery.task
def compute_daily_safety_metrics():
    """Runs at midnight. Computes key safety KPIs for the previous day."""

    yesterday = date.today() - timedelta(days=1)

    # 1. Count total driving hours from telemetry sessions
    driving_hours = db.query(
        func.sum(DrivingSession.duration_seconds) / 3600
    ).filter(func.date(DrivingSession.ended_at) == yesterday).scalar()

    # 2. Count cancelled SOS events (false positives)
    false_positives = db.query(Incident).filter(
        func.date(Incident.created_at) == yesterday,
        Incident.resolution_type == 'user_cancelled'
    ).count()

    # 3. False positive rate
    fp_rate = (false_positives / driving_hours * 1000) if driving_hours else 0

    # 4. Avg time-to-dispatch
    avg_dispatch = db.query(
        func.avg(func.extract('epoch', IncidentEvent.created_at - Incident.created_at))
    ).join(...).scalar()

    # 5. Store metrics
    db.add(DailyMetric(
        date=yesterday,
        driving_hours=driving_hours,
        false_positive_rate=fp_rate,
        avg_dispatch_seconds=avg_dispatch,
    ))
    db.commit()

    # 6. Alert if FP rate exceeds threshold
    if fp_rate > 1.0:
        send_internal_alert(f"⚠️ FP rate spiked: {fp_rate:.2f} per 1000h on {yesterday}")
```

---

## 6. Known Analytics Drawbacks & Mitigations

| Drawback | Root Cause | Mitigation |
|---|---|---|
| Recall impossible to measure accurately | Real crashes rare; not all confirmed | Proxy: % of triggered SOS that complete dispatch (not cancelled) |
| DPDP compliance risk | Event data may contain PII | Strict sanitize() function; no lat/lng in events; consent check |
| PostHog free tier caps at 1M events | High driving event volume | Only track safety + funnel events; not every GPS ping |
| Analytics SDK adds battery drain | Background processing | Queue events, batch-upload on WiFi only |
| Dashboard data stale | Celery job timing | Run at 1AM IST; alerts if job fails |
