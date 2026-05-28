# QUICKSTART — RoadSOS MVP
> Get the full system running locally in under 5 minutes.

## Prerequisites
- Docker Desktop (running)
- Node.js 20+
- Python 3.12 (for ML only)
- Expo CLI: `npm install -g @expo/cli`
- A physical Android device (recommended) or emulator

---

## Step 1 — Clone & Configure

```bash
# Already in: c:\Users\itzni\OneDrive\Desktop\RoadSOS\
cp backend/.env.example backend/.env
# Edit backend/.env if you have Twilio credentials (optional for demo)
```

**For demo mode** (no Twilio needed): The default `.env` uses `SKIP_SMS_IN_DEV=true`.
OTP bypass code: `123456`

---

## Step 2 — Start Backend Services (Docker)

```bash
docker-compose up -d
```

Wait ~30 seconds, then verify:
```bash
curl http://localhost:8000/health
# → {"status": "ok", "database": "ok"}
```

Swagger UI: http://localhost:8000/docs

---

## Step 3 — Start Bystander PWA

```bash
cd pwa
npm install
npm run dev
# → http://localhost:3000
```

---

## Step 4 — Start Mobile App

```bash
cd mobile
npm install
npx expo start
```

- **Android**: Scan QR with Expo Go app, OR press `a` for emulator
- **iOS**: Press `i` for simulator (Mac only)

---

## Step 5 — Complete Onboarding

1. Enter phone number → OTP code: **`123456`**
2. Enter your name
3. Add blood group (e.g., O+)
4. Add emergency contact (real phone for SMS demo)
5. Add vehicle → QR code generated

---

## Step 6 — Test Core Flow

### Online SOS:
1. Home screen → tap **EMERGENCY SOS** button
2. Countdown appears → let it run to zero
3. SMS sent to your emergency contact
4. Confirmed screen shows dispatch status

### Offline SOS:
1. Enable Airplane Mode on device
2. Tap **EMERGENCY SOS**
3. SMS sent via direct Android API
4. Disable Airplane Mode → packet syncs automatically

### Crash Simulation (Dev Mode):
1. On Home screen → bottom dev panel
2. Tap "Score: 0.9" to simulate critical crash
3. Full countdown → auto-dispatch triggered

### Bystander QR:
1. Profile tab → Vehicle → View QR Code
2. Scan QR with another phone (or open URL)
3. → http://localhost:3000/b/{QR_CODE}
4. Blood group shown → Trigger SOS button

---

## Environment Variables (backend/.env)

```env
DATABASE_URL=postgresql+asyncpg://roadsos:roadsos@db:5432/roadsos
REDIS_URL=redis://redis:6379
SECRET_KEY=dev-secret-key-change-in-production-min-32-chars
SKIP_SMS_IN_DEV=true
OTP_BYPASS_CODE=123456

# Optional — add for real SMS:
TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_AUTH_TOKEN=your_auth_token
TWILIO_PHONE_NUMBER=+14155238886
```

---

## Troubleshooting

| Issue | Fix |
|---|---|
| Docker not starting | Ensure Docker Desktop is running |
| Port 8000 in use | `docker-compose down && docker-compose up` |
| OTP not arriving | Use bypass code `123456` |
| SMS not sending | Set `SKIP_SMS_IN_DEV=false` and add real Twilio creds |
| App crashes on sensors | Grant all permissions in phone Settings |
| Background service killed (Xiaomi) | Settings → Battery → No restrictions → RoadSOS |

---

## Useful URLs

| Service | URL |
|---|---|
| API | http://localhost:8000 |
| Swagger UI | http://localhost:8000/docs |
| Health Check | http://localhost:8000/health |
| Bystander PWA | http://localhost:3000 |
| Demo QR | http://localhost:3000/b/{QR_CODE} |
