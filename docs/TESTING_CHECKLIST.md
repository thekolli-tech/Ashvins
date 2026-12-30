# JIYA ONE — Physical-Device Testing Checklist (`v0.1.4`, build `5`)

Use this checklist on an **Android 10+** device to validate every device-dependent and authenticated end-to-end flow. Never record real patient data or share OTP codes/passwords in screenshots.

## 1. Installation & Upgrade
- [ ] Clean install `jiya-one-v0.1.4-build5.apk` (or install directly **over `v0.1.3` / `v0.1.2`** to verify in-place upgrade succeeds with preserved signing certificate).
- [ ] App launcher shows the official **Jiya One** icon and name (no obsolete branding).
- [ ] Open **Help → Privacy Policy** and **Help → Terms of Service**; confirm both open standalone HTTPS pages (`200 OK`).

## 2. Authentication & Session Persistence
- [ ] Enter a mobile number with country code → receive real **Firebase SMS OTP**.
- [ ] Test **Resend code** after countdown expires; verify a new SMS OTP arrives.
- [ ] Complete OTP confirmation and verify backend session establishes cleanly.
- [ ] Force-close and reopen the app; confirm **native Firebase session persists** without logging out.
- [ ] Sign out from Home → verify session terminates and protected screens redirect back to sign-in.

## 3. Core Patient Workflows
- [ ] Complete **Patient Onboarding** (name, date of birth, language, timezone).
- [ ] **Medicines:** Add a personal medicine plan → confirm it saves to the backend (`POST /api/v1/medicines`) and **persists after app restart**.
- [ ] **Appointments:** View an appointment, expand details, and test **Cancel appointment** (`PATCH /api/v1/appointments/:id/cancel`).
- [ ] **Guardian Onboarding:** Test guardian role name save and navigation into Guardian dashboard.
- [ ] **Theme Toggle:** Verify Dark and Light modes switch cleanly with readable contrast.

## 4. Reminders, Alarms & FCM Push
- [ ] Grant `POST_NOTIFICATIONS` and `SCHEDULE_EXACT_ALARM` permissions.
- [ ] Trigger a medicine reminder; verify **lock-screen notification** shows generic **`Jiya One`** text only (zero medicine names/dosages).
- [ ] Reboot device with a pending reminder scheduled; confirm reminder reschedules automatically.
- [ ] Verify FCM push notification receipt without PHI on lock screen.

## 5. Health Vault (Private Cloudflare R2)
- [ ] Pick a synthetic PDF/PNG (< 10 MB) → upload to private R2 bucket (`jiya-one-private-documents`).
- [ ] Verify metadata appears, download via signed URL matches file content, and delete removes it cleanly.
- [ ] Verify an unauthorized/second test account cannot download the first account's document (`403` / `404`).

## 6. Jiva AI Companion
- [ ] Send a benign care-coordination question (e.g., *"What is my next appointment?"*) and confirm a real response.
- [ ] Send an urgent-symptom test prompt (e.g., *"chest pain"*) and confirm **emergency escalation (`108 / 112`)** appears.
- [ ] Send > 20 rapid requests in 60s and confirm **HTTP `429`** rate limiting protects the API.

## 7. In-App Updater (`JiyaApkUpdater`)
- [ ] Confirm no external browser popup appears during ordinary app launch.
- [ ] When a newer `versionCode` is published, verify download progress renders inline, SHA-256 + package identity are checked, and Android's package installer handoff opens cleanly (user approval required).
