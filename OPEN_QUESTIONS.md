# OPEN QUESTIONS
## RoadSOS — Design decisions requiring team/stakeholder input
*Updated: 2026-05-28*

---

## OQ-01: i18n — In scope for current pass?

**Question:** Should internationalization (Hindi, Tamil, English) be implemented now, or deferred to post-hackathon?

**Context:**
- Docs/plan specify en/hi/ta support as a requirement
- All UI strings are currently hardcoded English
- Adding i18n requires: `i18next` + `react-i18next`, string extraction across all screens, translation files
- Estimated effort: 4-6 hours for extraction + basic en/hi/ta translations

**Options:**
1. ✅ Implement now — core requirement, BIMSTEC demo differentiator
2. ⏸️ Defer — use English-only for hackathon, implement in Phase 2
3. 🔀 Partial — add i18n framework but only provide English strings (easy to extend later)

**Recommendation:** Defer (option 2) for hackathon. Note in demo: "Multi-language support for Hindi, Tamil, and 5 other BIMSTEC languages is architecture-ready and will be deployed in Phase 2."

---

## OQ-02: SMS dispatch — user-tap vs. auto-send

**Question:** Should the SMS dispatch require user tap (current: expo-sms compose dialog) or be fully automated (backend Twilio/Fast2SMS)?

**Context:**
- `expo-sms` opens the SMS compose dialog — user must manually tap Send
- This is a UX blocker during crash scenario (user may be unconscious)
- Auto-SMS requires backend telephony integration (Twilio/Fast2SMS API)
- Backend SMS dispatch already planned in `BACKEND_ARCHITECTURE.md`

**Current behavior:** SOS → SMS dialog opens → user must tap Send
**Expected behavior:** SOS → SMS sent automatically (no user action)

**Resolution needed:** Is the backend SMS API (Twilio/Fast2SMS) configured for demo?
If yes: move SMS sending to backend `POST /sos/trigger` response.
If no: explain to judges that auto-SMS uses backend telephony (show the API code).

---

## OQ-03: App icons and splash screen — are real assets needed for demo?

**Question:** The `icon.png`, `adaptive-icon.png`, `notification-icon.png`, and `splash.png` are all 68-byte placeholder PNGs. Is this acceptable for the demo?

**Context:**
- For Expo Go / development: placeholder icons are fine
- For EAS Build / APK distribution: real icons are required
- Real icon should be 1024×1024 PNG, splash should be 1284×2778 PNG

**Options:**
1. Use AI-generated RoadSOS icons (can generate with image generation tool)
2. Accept placeholders for hackathon Expo Go demo
3. Create minimal icons from the `🚨` emoji

---

## OQ-04: Backend connectivity for demo — local vs. deployed?

**Question:** Will the demo backend be running locally (requires LAN IP in .env) or deployed to a public URL?

**Context:**
- Current `.env`: `EXPO_PUBLIC_API_URL=http://10.95.91.30:8000` (LAN IP)
- On judges' devices or Expo Snack: this IP won't work
- For a reliable demo: backend should be deployed to a public HTTPS URL

**Options:**
1. 🌐 Deploy backend to Railway/Render/Cloud Run — most reliable
2. 🏠 Run locally, connect judges to demo hotspot — fragile
3. 🎭 Use mock data flag — show UI without live backend

**Recommendation:** Deploy backend to a public URL. Update `.env` before demo.

---

## OQ-05: Vehicle `add vehicle` API response shape

**Question:** What fields does `POST /profile/vehicles` return in the response?

**Context:**
- `api.profile.addVehicle()` returns `any`
- The `profile/vehicle.tsx` screen assumes `resp.id` and `resp.qr_code` in the response
- If backend returns different field names, QR code won't be saved

**Clarification needed:** Check `backend/` route handler for `/profile/vehicles` and confirm response schema matches `API_CONTRACTS.md`.

---

## OQ-06: Crash score thresholds — calibrated for India?

**Question:** Should the crash score thresholds (0.35/0.60/0.85) be adjusted for Indian road conditions (potholes, speed bumps)?

**Context:**
- Current thresholds match `AI_ARCHITECTURE.md` spec (designed for general use)
- Indian roads have frequent potholes and speed bumps that generate high-G events
- Without real Indian driving data, the rule-based fallback may over-trigger

**Recommendation:** Keep current thresholds for demo. After launch, use real cancelled SOS events (false positives) to calibrate per `AI_ARCHITECTURE.md` Section 6.2.

---

## OQ-07: Background crash detection on iOS

**Question:** Has iOS background location + accelerometer behavior been tested?

**Context:**
- iOS limits background execution more severely than Android
- expo-task-manager background tasks may be throttled after ~15 minutes
- The Apple Significant Location Change API is more battery-friendly but lower accuracy

**Risk:** iOS demo may not show crash detection working in background.
**Mitigation:** Demo on Android (more permissive background execution). Note iOS limitation.
