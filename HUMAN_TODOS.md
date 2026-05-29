# HUMAN TODOS
## RoadSOS — Tasks requiring physical device, hardware, or human judgment
*Updated: 2026-05-28*

These items cannot be resolved by code changes alone. They require hardware testing, external accounts, or human decision-making.

---

## 🔴 CRITICAL

### HT-01: Train and export the TFLite crash detection model
**Priority:** Post-hackathon (deferred — see DECISIONS.md DL-ML-01)

**Steps:**
1. Set up Python environment: `cd ml && pip install -r requirements.txt`
2. Run training: `python quick_model.py`
3. This generates a real TFLite model at `ml/models/crash_detector_v1.tflite`
4. Copy to `mobile/assets/models/crash_detector_v1.tflite`
5. Add `react-native-fast-tflite` to `mobile/package.json` dependencies
6. Test inference on mid-range Android (≥ Qualcomm Snapdragon 680)
7. Validate: model file should be ~600-900 KB (not 8 bytes!)

**Verify:** `Get-Item mobile/assets/models/crash_detector_v1.tflite | Select-Object Length` shows > 500000 bytes.

---

### HT-02: Add a real emergency alarm sound
**Priority:** High (before Play Store submission)

**Steps:**
1. Source a royalty-free alarm sound (suggested: 3-second loud beep, WAV format, 44100 Hz, 16-bit)
   - Source: freesound.org (CC0 license), or generate via Audacity
2. Place at `mobile/assets/emergency_alarm.wav`
3. Re-add sound reference to `app.json`:
   ```json
   "sounds": ["./assets/emergency_alarm.wav"]
   ```
4. Test on physical Android device: trigger a notification and confirm sound plays
5. Test on iOS: confirm UILocalNotificationDefaultSoundName behavior

**Verify:** File size > 10KB. Playing the WAV file produces audible sound.

---

## 🟠 HIGH

### HT-03: Physical device crash detection testing
**Priority:** Pre-demo

**Test scenarios (DO NOT TEST WHILE DRIVING):**
1. **Simulated crash:** Drop phone from ~1m height onto padded surface → should NOT trigger (speed filter)
2. **Speed filter:** While in a moving vehicle (GPS > 5 km/h), apply sudden hard brake → may trigger at `possible` tier
3. **Cancel flow:** Verify the cancel button is reachable within 10 seconds for critical tier
4. **Background monitoring:** Lock phone → drive for 5 minutes → verify heartbeat is written to AsyncStorage
5. **OEM battery optimization (Xiaomi/Samsung/Oppo):** Add RoadSOS to battery whitelist — foreground service may be killed without this

**Log:** Run `adb logcat | grep -E "(CrashDetector|SensorPipeline|Dispatch)"` during testing.

---

### HT-04: Android cleartext traffic (http://) configuration
**Priority:** Dev testing

Android 9+ blocks HTTP (non-HTTPS) traffic by default via Network Security Config.

**For development only:**
Add to `mobile/app.json` in the `android` section:
```json
"androidStatusBar": { "backgroundColor": "#0F172A" }
```

Or create `android/app/src/main/res/xml/network_security_config.xml`:
```xml
<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
  <domain-config cleartextTrafficPermitted="true">
    <domain includeSubdomains="true">192.168.1.0</domain>
    <domain includeSubdomains="true">10.0.0.0</domain>
  </domain-config>
</network-security-config>
```

**For production:** MUST use `https://` — never ship cleartext in production.

---

### HT-05: iOS background location permission testing
**Priority:** Before iOS TestFlight

iOS has strict background location restrictions. Test:
1. Enable "Always" location permission (Settings → RoadSOS → Location → Always)
2. Background the app → wait 15 minutes (Apple's background refresh limit)
3. Verify the location task still fires
4. May need to use `Location.startLocationUpdatesAsync` (significant change API for battery)

---

### HT-06: SMS delivery testing (India)
**Priority:** Pre-demo

`expo-sms` opens the system SMS dialog — the user must TAP SEND. For auto-send without user interaction, a GSM modem / Twilio / Fast2SMS integration is required.

**Current behavior:** `sendSMSAsync` opens SMS compose dialog, user must manually send.
**Expected for demo:** Explain this to judges — it's an OS restriction on most Android versions.
**Production path:** Use Twilio SMS API from the backend (avoids this restriction entirely).

---

## 🟡 MEDIUM

### HT-07: FCM push notification setup
**Priority:** Before backend integration

1. Create Firebase project at console.firebase.google.com
2. Add Android app with package `app.roadsos.mobile`
3. Download `google-services.json` → place in `mobile/android/app/`
4. Configure FCM server key in backend `.env`
5. Test push notification arrives when app is in background

---

### HT-08: Implement expo-sqlite + Drizzle ORM layer
**Priority:** Post-hackathon Phase 2

Replace `mobile/src/db.ts` stub with real implementation.

**Schema reference:** `docs/DATABASE_DESIGN.md` Section 3 (On-Device Schema)
**Tables needed:**
- `services_cache` — 7-day cached emergency services
- `sos_queue` — Persistent offline SOS queue (currently AsyncStorage)
- `medical_profile` — Encrypted local medical data
- `hazard_cache` — Pre-downloaded hazard data
- `driving_sessions` — Telemetry batch upload queue

**Implementation guide:**
1. Define Drizzle schema in `mobile/src/db/schema.ts`
2. Add migration runner to `app/_layout.tsx` on mount
3. Replace AsyncStorage queue in `DispatchEngine.ts` with db queries
4. Add SQLite encryption via expo-sqlite's `passphrase` option

---

### HT-09: Google Maps / LAN IP API testing on physical device
**Priority:** Pre-demo

1. Find your dev machine's LAN IP: `ipconfig` (Windows) or `ifconfig` (Mac)
2. Update `mobile/.env`: `EXPO_PUBLIC_API_URL=http://<YOUR_LAN_IP>:8000`
3. Ensure both phone and computer are on the same WiFi network
4. Start backend: `cd backend && docker-compose up` (or `uvicorn main:app --host 0.0.0.0 --port 8000`)
5. Open Expo Go on phone → scan QR from `npm run start` in mobile/
6. Verify login → OTP flow works

---

## 🟢 LOW

### HT-10: i18n implementation (hi, ta, en)
**Priority:** Post-hackathon (see OPEN_QUESTIONS.md)

All UI strings are currently hardcoded English. The plan requires en/hi/ta support.

1. Add `i18next` and `react-i18next` to `package.json`
2. Create `mobile/src/i18n/en.json`, `hi.json`, `ta.json`
3. Extract all hardcoded strings from screen files
4. Wrap with `t('key')` function from `useTranslation` hook
5. Test with phone language set to Hindi/Tamil

---

### HT-11: Play Store / App Store submission checklist
**Priority:** Post-hackathon

Before submitting:
- [ ] Real TFLite model (HT-01)
- [ ] Real alarm sound (HT-02)
- [ ] HTTPS API URL (not http://)
- [ ] FCM configured (HT-07)
- [ ] Privacy policy URL in app.json
- [ ] App icon (currently placeholder 68-byte PNG)
- [ ] Splash screen (currently placeholder 68-byte PNG)
- [ ] `usesCleartextTraffic = false` in release build
- [ ] `__DEV__` conditional code verified stripped in production
