# JIYA ONE — Controlled Pilot Readiness & Activation Runbook (30–50 Bengaluru Families)

Product: **JIYA ONE** (*Care, connected.*) · AI Companion: **Jiva** · Owner: **Genemax IT Solution Private Limited**

---

## 1. Firebase Phone Auth Activation Checklist

1. **Project**: Create/select `jiya-one-dev`, `jiya-one-staging`, and `jiya-one-prod` in Firebase Console (never share prod credentials with dev).
2. **Phone Provider**: Enable **Authentication → Sign-in method → Phone**.
3. **Authorized Domains**: Add `ashvins-sand.vercel.app`, your custom production domain, and `localhost` (dev only).
4. **Android App**: Register package ID `com.genemax.ghealth`. Add debug and release **SHA-1** & **SHA-256** fingerprints. Download `google-services.json` into `apps/mobile/android/app/google-services.json` (Git-ignored).
5. **Web Config** (`apps/mobile` / Vercel): Set `EXPO_PUBLIC_FIREBASE_API_KEY`, `EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN`, `EXPO_PUBLIC_FIREBASE_PROJECT_ID`.
6. **Backend Admin SDK** (NestJS API host): Set `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, and `FIREBASE_PRIVATE_KEY` (with escaped `\n`). Never paste private keys into chat or commit to Git.
7. **Production Guard**: Ensure `EXPO_PUBLIC_APP_ENV=production` and **do not** set `EXPO_PUBLIC_ENABLE_PREVIEW_OTP`. Preview OTP `123456` is hard-blocked in code for production builds.

---

## 2. Cloudflare R2 Private Health Vault Setup

1. Create separate **private** buckets: `jiya-one-vault-dev`, `jiya-one-vault-staging`, `jiya-one-vault-prod`.
2. **Public access**: Keep **disabled**. Never enable `r2.dev` public URLs.
3. **API Token**: Create an object-read/write S3 token scoped strictly to the target bucket.
4. **Environment Variables** (NestJS API only — never exposed to mobile/web):
   - `R2_ACCOUNT_ID`
   - `R2_ACCESS_KEY_ID`
   - `R2_SECRET_ACCESS_KEY`
   - `R2_BUCKET_NAME`
   - `R2_SIGNED_URL_TTL_SECONDS=300` (5-minute maximum)
5. **CORS Policy** (for browser uploads via presigned `PUT` URLs):
   ```json
   [
     {
       "AllowedOrigins": ["https://ashvins-sand.vercel.app"],
       "AllowedMethods": ["GET", "PUT", "HEAD"],
       "AllowedHeaders": ["Content-Type", "x-amz-meta-sha256"],
       "MaxAgeSeconds": 300
     }
   ]
   ```
6. **Lifecycle**: Configure incomplete multipart upload abort after 1 day; retain soft-deleted vault objects according to legal medical-record retention requirements.

---

## 3. Pilot Onboarding Workflow (30–50 Bengaluru Families)

1. **Patient Registration**:
   - Install verified Android APK (or web link for pilot orientation).
   - Verify phone number via Firebase OTP.
   - Complete onboarding: full name, date of birth (calendar picker), preferred language (`English` / `Kannada` / world list), emergency contact, accessibility preferences.
2. **Guardian Invitation & Consent Explanation**:
   - Clearly explain: *linking a guardian does NOT grant record access*.
   - Patient selects exact resource scope (`medicine_plans`, `adherence`, `appointments`, `health_documents`, `care_notes`, `daily_checkins`), purpose, and optional expiry.
   - Demonstrate one-tap **Revoke** and confirm immediate denial on the guardian device.
3. **Reminders & Safety Orientation**:
   - Grant Android `POST_NOTIFICATIONS` and `SCHEDULE_EXACT_ALARM` permissions.
   - Explain lock-screen privacy (no medicine names/dosages on locked screen).
   - Reiterate Jiva safety boundary: no diagnosis, dosage changes, or emergency triage (call **108 / 112** for emergencies).
4. **Support & Incident Escalation**:
   - **L1 (Pilot coordinator)**: Login/OTP issues, reminder permissions, onboarding questions (target response < 4 hours).
   - **L2 (Engineering)**: API 5xx (attach `x-request-id` header from response), R2 upload errors, database issues.
   - **P0 Security / Privacy Incident**: Immediately revoke affected tokens/consents, inspect `audit_events` via `ghealth_audit_reader`, notify affected families and leadership within 24 hours.
5. **Data Deletion & Account Closure**:
   - Deactivate account via Admin/backend flow, revoke all active guardian consents and Firebase refresh tokens, soft-delete Health Vault records per retention policy, and record an immutable audit event.
6. **Feedback Collection**:
   - Weekly 5-minute check-in with pilot seniors and guardians covering reminder reliability, Kannada/English clarity, Jiva helpfulness, and font/touch comfort.

---

## 4. Current Verification Matrix (Go / No-Go Gate)

| Area | Status | Evidence / Notes |
| --- | --- | --- |
| **Vercel Web App (`https://ashvins-sand.vercel.app`)** | **VERIFIED** | `GET /` → `200`, `title: Jiya One` |
| **Jiva AI Endpoint (`POST /api/jiva`)** | **VERIFIED** | `200` with live OpenAI reply; `OPENAI_API_KEY` set in Vercel Production |
| **NestJS API Hosting (`GET /api/v1/health/ready`)** | **VERIFIED COMPLETE** | **Live on Render Free (Docker, Singapore):** `https://jiya-one-api.onrender.com` (deploy **`dep-dcp3uutckfvc73aj6dvg`**, commit `2de68f8`, `2026-12-28T10:54:21.314Z`). `GET /health` → `200`, `GET /health/ready` → `200` (**`status: "ready"`, `database: "connected"`** via restricted `ghealth_app`), `x-request-id: True`, unauth `/health-documents` → `401`. Connected to Vercel `EXPO_PUBLIC_API_BASE_URL` |
| **Monitoring (`x-request-id` & JSON logs)** | **VERIFIED (Local)** | Verified live on `GET /api/v1/health` & `/api/v1/health/ready` (`x-request-id` returned) |
| **CI `Typecheck & Build` (Ubuntu)** | **VERIFIED** | Run **`52267295751`** (`fbd80fc`) & **`52266371718`** (`bce2fab`) — **SUCCESS** |
| **Android Debug APK (`ubuntu-latest`)** | **VERIFIED (Downloaded)** | Artifact `18038017814` downloaded & validated locally via `aapt2` + `apksigner`: `com.genemax.ghealth`, `v0.1.0 (1)`, `Jiya One`, `compileSdk 35`, `targetSdk 34`, ABIs `arm64-v8a / armeabi-v7a / x86 / x86_64`, `128,067,240` bytes uncompressed |
| **Neon PostgreSQL RLS (`ghealth_app` role)** | **VERIFIED** | `6/6` suites, `31/31` tests passed against Neon dev |
| **Firebase Phone Auth (Live SMS OTP)** | **CONFIGURED (KEYS PENDING)** | Project **`jiya-one`** (Spark Free), Phone Auth **enabled**, `ashvins-sand.vercel.app` authorized, Android `com.genemax.ghealth` (SHA-1 & SHA-256 saved), Web App `Jiya One Web` registered, Vercel `PROJECT_ID` & `AUTH_DOMAIN` set. Remaining: save `google-services.json`, set `EXPO_PUBLIC_FIREBASE_API_KEY` (Vercel) & `FIREBASE_*` Admin keys (Render) |
| **Cloudflare R2 Private Vault (Live Upload)** | **BLOCKED** | Missing `R2_*` credentials; code fails closed (`503`) |
| **Android Device / Emulator Runtime** | **NOT VERIFIED** | No emulator or physical device attached (`adb devices` empty). Install command when connected: `adb install -r artifacts/apk/app-debug.apk` |
| **Pilot Decision** | **NO-GO (for real patients)** | Go-live requires: (1) physical device APK test, (2) hosted NestJS API (connect `render.yaml`), (3) Firebase Phone Auth live credentials, (4) private R2 bucket verified end-to-end |

---

## 5. Physical Android Device Testing Procedure

1. Enable **Developer Options → USB Debugging** on the Android test phone (Android 10+ recommended).
2. Connect via USB and confirm: `adb devices` lists the device as `device`.
3. Install the downloaded artifact:
   ```powershell
   adb install -r artifacts/apk/app-debug.apk
   ```
4. Launch **Jiya One** (`adb shell am start -n com.genemax.ghealth/.MainActivity`).
5. Capture startup logs: `adb logcat *:E ReactNativeJS:V`
6. Verify: Welcome screen, theme switch, phone/OTP entry, role selection, onboarding calendar/language picker, notification permission prompt, AlarmManager reminder scheduling, and app restart persistence.
