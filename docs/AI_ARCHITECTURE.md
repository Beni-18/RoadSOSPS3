# AI ARCHITECTURE
## RoadSOS | Machine Learning & On-Device Intelligence
*Version 1.0 | May 2026*

---

## 1. The Strategic Reality

**The model is not the moat. The data flywheel is.**

Any team with ML skills can train a crash classifier. TFLite is public. The architecture is published. What competitors cannot replicate without an installed user base is:

- Real-world confirmed crash events (rare, irreplaceable)
- Real cancelled alerts labeled as negatives (equally valuable)
- Indian road surface signatures (pothole vs. crash)
- Region-specific driving patterns (two-wheelers in Tiruppur ≠ sedans in Berlin)

**The flywheel compounds:** Every 10,000 users adds ~500,000 driving-hours of labeled data per year. Every retrain improves precision and recall. The gap widens.

---

## 2. Model 1: Crash Detection Classifier (Primary)

### Input
```
Time-series window: 200 samples × 7 features = [200, 7] tensor
Sampling rate: 50Hz → 4-second window
Features: [ax, ay, az, gx, gy, gz, speed_mps]
```

### Architecture
```
Input [200, 7]
    │
    ▼
Conv1D (32 filters, kernel=5) + ReLU
    │
    ▼
MaxPool1D (pool_size=2) → [98, 32]
    │
    ▼
Conv1D (64 filters, kernel=3) + ReLU
    │
    ▼
MaxPool1D (pool_size=2) → [48, 64]
    │
    ▼
LSTM (64 units, return_sequences=False)
    │
    ▼
Dense (32) + ReLU + Dropout(0.3)
    │
    ▼
Dense (3) + Softmax
    │
    ▼
Output: [p_noise, p_probable, p_critical]
```

### Output Interpretation
```python
THRESHOLDS = {
    "noise":    (0.00, 0.35),   # Discard
    "possible": (0.35, 0.60),   # Quiet prompt
    "probable": (0.60, 0.84),   # 20s countdown
    "critical": (0.85, 1.00),   # 10s countdown + auto-dispatch
}
```

### Model Specs (TFLite INT8 Quantized)
```
Size:            ~850 KB
Inference time:  ~12ms (Qualcomm 680, mid-range Android)
RAM usage:       ~4 MB during inference
Accuracy target: Precision > 0.95, Recall > 0.92 (high-severity)
```

---

## 3. Model 2: Road Context Classifier (Secondary)

Classifies road type to shift crash detection thresholds.

### Input
```
GPS trace: 60 points × 3 features = [60, 3]
Features: [speed_mps, lat_delta, lng_delta]
```

### Output
```python
ROAD_TYPES = {
    "highway":    0,   # High speed, straight
    "urban":      1,   # Stop-start, dense
    "rural":      2,   # Irregular surface
    "ghat":       3,   # Sharp turns, gradient
}
```

### Threshold Adjustment per Road Type

| Road type | Crash score threshold (critical) | Reason |
|---|---|---|
| Highway | 0.78 | High-speed crash signature differs |
| Urban | 0.90 | Frequent hard braking ≠ crash |
| Rural | 0.82 | Rough surface noise expected |
| Ghat | 0.85 | Lateral G-forces on turns |

---

## 4. Feature Engineering Pipeline

```python
class FeatureExtractor:
    WINDOW_SIZE = 200      # 4 seconds at 50Hz
    OVERLAP = 50           # 50% overlap = new window every 2s

    def extract(self, raw_window: np.ndarray) -> dict:
        return {
            # Time-domain features
            "delta_v_magnitude": self._delta_v(raw_window),
            "peak_acceleration": np.max(np.abs(raw_window[:, :3])),
            "rms_acceleration": np.sqrt(np.mean(raw_window[:, :3]**2)),
            "impact_duration_ms": self._impact_duration(raw_window),

            # Frequency-domain features
            "dominant_frequency": self._fft_peak(raw_window),

            # Context features
            "pre_impact_speed": raw_window[0, 6],  # Speed at window start
            "post_impact_stillness": self._stillness_score(raw_window[-50:]),
            "impact_axis": self._classify_axis(raw_window),  # frontal/side/rear

            # Composite
            "crash_energy": self._crash_energy_score(raw_window),
        }

    def _delta_v(self, window):
        # Change in velocity magnitude across window
        v_start = window[0, 6]
        v_end = window[-1, 6]
        return abs(v_start - v_end)

    def _stillness_score(self, tail_window):
        # Measures post-impact stillness (vehicle stopped)
        return 1 - (np.std(tail_window[:, :3]) / 9.81)
```

---

## 5. False Positive Mitigation (Critical)

The single biggest product risk. A false positive that dispatches emergency services gets RoadSOS blacklisted. A false positive that just alarms the user gets it uninstalled.

### Root Causes of False Positives
```
Scenario                    IMU Signature               Risk
─────────────────────────────────────────────────────────
Phone dropped from hand    High peak, then stillness     HIGH
Speed bump / pothole       Short high-G spike            HIGH
Train tracks crossing      Repeated lateral spikes       MEDIUM
Heavy braking + pothole    Deceleration + G-spike combo  HIGH
Phone thrown in bag        Multi-axis random spikes      MEDIUM
Car door slam              Sharp impact, stationary      LOW
Carnival ride              Sustained G-forces            LOW
```

### 3-Layer Mitigation Stack

**Layer 1 — Sensor Fusion (pre-model)**
```python
def pre_filter(window, gps_speed):
    # Rule: Vehicle must have been moving before impact
    if gps_speed < 5.0:   # km/h
        return False, "vehicle_stationary"

    # Rule: GPS must show velocity change, not just IMU spike
    gps_delta_v = abs(gps_speed - window[-1].gps_speed)
    if gps_delta_v < 10.0 and window.peak_accel < 15.0:
        return False, "low_energy_event"

    return True, None
```

**Layer 2 — Countdown + Cancel UX**
- 10–20 second window where alert can be cancelled
- Large, high-contrast cancel button
- Voice cancellation ("Cancel", "I'm OK", "Stop")
- Haptic + sound to wake unconscious user who is NOT unconscious

**Layer 3 — Server-side Deduplication**
```python
# 60-second dedup window per device
# If same device triggers 3+ times in 5 minutes → flag for human review
# Don't auto-dispatch flagged incidents until reviewed
```

---

## 6. Training Data Strategy

### Phase 1 (Pre-Launch): Synthetic + Public Data
```
Sources:
├── NHTSA crash database (US) — ~400K crash events
├── University driving datasets (Stanford, MIT) — labeled IMU data
├── Controlled drop tests — simulate phone-falls vs. crash
├── Synthetic crashes — physics-based simulation (PyBullet)
└── Public Kaggle driving datasets

Data augmentation:
├── Time warping (±10% speed variation)
├── Magnitude scaling (different vehicle masses)
├── Noise injection (OEM sensor noise profiles)
└── Rotation augmentation (phone mount orientations)
```

### Phase 2 (Post-Launch): Real Labeled Data
```
Positive labels:
├── Confirmed SOS events (user did NOT cancel countdown)
└── Bystander-confirmed incidents

Negative labels:
├── Cancelled SOS events (user cancelled = false positive)
├── Pothole events (from hazard report + co-location)
└── High-speed-brake events that were confirmed safe

Collection consent:
├── Explicit opt-in during onboarding
├── Granular: "Share crash events only" vs. "Share all driving data"
└── Revocable at any time from Settings
```

### Retraining Pipeline
```
Trigger: Weekly batch OR when > 5,000 new labeled examples
Process:
1. Pull labeled events from telemetry_events where label IS NOT NULL
2. Resample to balance classes (crash events << normal events)
3. Train on 80% / validate on 20% (temporal split, not random)
4. Compare metrics to production model:
   - If recall improves AND precision >= 0.90 → promote
   - If precision degrades → reject (false positives more dangerous)
5. Export to TFLite INT8 + upload to CDN
6. App delta-downloads new model on WiFi (< 200 KB delta)
```

---

## 7. On-Device Deployment

### Model Update Strategy
```
App bundle: Base model v1.0 (850 KB, bundled in APK)
Update:     Delta patches via CDN on WiFi
Format:     TFLite FlatBuffer + metadata JSON
            {
              "version": "1.4",
              "min_app_version": "2.1",
              "changelog": "Improved two-wheeler false positive rate",
              "model_hash": "sha256-abc...",
              "threshold_overrides": { "critical": 0.87 }
            }
```

### Memory Management
```python
# Pre-warm model on app launch (not on sensor event)
class CrashClassifier:
    _interpreter = None

    @classmethod
    def initialize(cls):
        cls._interpreter = tflite.Interpreter(model_path=MODEL_PATH)
        cls._interpreter.allocate_tensors()  # Pre-allocate memory

    def predict(self, window: np.ndarray) -> float:
        # Set input tensor
        self._interpreter.set_tensor(self.input_index, window.reshape(1, 200, 7))
        # Run inference
        self._interpreter.invoke()
        # Get output
        output = self._interpreter.get_tensor(self.output_index)
        return float(output[0][2])  # Critical probability
```

---

## 8. AI Report Generation (Cloud)

When incident is confirmed and online, use Claude API to generate human-readable incident summary:

```python
async def generate_incident_narrative(incident: Incident) -> str:
    prompt = f"""
    Generate a concise, factual incident report for emergency and insurance use.

    Incident data:
    - Time: {incident.created_at}
    - Location: {incident.road_name}, {incident.plus_code}
    - Severity: {incident.severity_tier} (score: {incident.severity_score})
    - Impact direction: {incident.impact_direction}
    - Vehicle type: {incident.vehicle_type}
    - Speed at impact: {incident.pre_impact_speed} km/h
    - Services dispatched: {incident.dispatched_to}

    Write 2-3 sentences suitable for FIR filing and insurance claim.
    Be factual, not alarmist. Use third person.
    """

    response = await anthropic.messages.create(
        model="claude-haiku-4-5-20251001",
        max_tokens=200,
        messages=[{"role": "user", "content": prompt}]
    )
    return response.content[0].text
```

---

## 9. Known AI/ML Drawbacks & Mitigations

| Drawback | Root Cause | Mitigation |
|---|---|---|
| Class imbalance (crashes rare) | Real crashes uncommon | Weighted loss, oversampling, SMOTE |
| No real crash data at launch | Cold start | Synthetic + NHTSA data + controlled tests |
| Phone position varies (pocket/mount) | Sensor orientation differs | Rotation-invariant features (magnitude, not axis) |
| Two-wheeler vs car signature diff | Vehicle dynamics differ | Per-vehicle-type threshold tuning |
| TFLite lower accuracy than full model | INT8 quantization | Calibrate on target hardware; accept ±2% tradeoff |
| Model overfit to Indian roads | Training data bias | Explicitly test on NHTSA (US) data; ensure no regression |
| Voice SOS misactivation | Background noise | 2-word confirm ("Cancel SOS") not just "Cancel" |
| Battery drain from 50Hz sampling | Continuous sensor access | Duty cycle: 50Hz only when speed > 5 km/h |
