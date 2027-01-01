# JIYA ONE — External Tester Release Guide

**Product:** JIYA ONE (*Care, connected.*) · **AI Companion:** Jiva · **Owner:** Genemax IT Solution Private Limited  
**Package:** `com.genemax.ghealth` · **Version:** `0.1.19` (`versionCode: 20`)  
**Backend API:** `https://jiya-one-api.onrender.com/api/v1`

---

## Current Downloadable Build (v0.1.19 — M4.5 FCM Category Channels, Deep Links & Notification Centre UI)
- **Latest Release:** https://github.com/thekolli-tech/Ashvins/releases/tag/v0.1.19 (`make_latest: true`, tag `v0.1.19`)
- **Direct APK URL (HTTPS, public, unauthenticated):** https://github.com/thekolli-tech/Ashvins/releases/download/v0.1.19/jiya-one-v0.1.19-build20.apk (`68,546,704` bytes)
- **Latest Manifest URL (HTTPS, stable):** https://github.com/thekolli-tech/Ashvins/releases/latest/download/version-manifest.json
- **Checksum URL:** https://github.com/thekolli-tech/Ashvins/releases/download/v0.1.19/SHA256SUMS.txt
- **Workflow Run:** `53086855480` (`22d9ce0`)
- **SHA-256:** `2ac0c6ed840e8c95754e37b63ecaba31c5c46a20473ca302d823fe5451c94741`
- **Signing Status:** **V2 Production-Signed** (SHA-256 verified match against `version-manifest.json`).
- **What's Changed in v0.1.19:** Added 7 lock-screen-private Android FCM notification channels (`appointments`, `guardian`, `pharmacy`, `vault`, `jiva`, `account`, `care_alerts`) in `ReminderNotificationHelper.kt` (offline `ghealth_reminders` channel untouched), allowlisted deep-link routing in `native-fcm.ts`, `notifications-api.ts`, and Mobile In-App Notification Centre screen (`/(patient)/notifications` with unread count, mark read/all, archive, category filters, preferences & quiet hours).
- **Important Rollback Procedure:** To roll back an installed Android device without losing data, install the prior signed APK (`v0.1.18` `SHA-256: 892cf0fd3f08c178e45b892b93c18e68c2c47682f06aa2a712d4ffe6ac7f4556`) only via release history; for backend rollback on Render, redeploy prior live deploy **`dep-dcrialajnfac738sc220`** (`99f2857`).
- **Migration Status:** Additive migration **`0003_m4_5_notifications_foundation.sql`** is **APPLIED & LIVE-RLS-VERIFIED** on `ep-floral-block-brzj0x2l / ghealth` (`dep-dcrio6flot8c73f8eso0` live on Render).
- **Hardware Status (`RD-05`):** On Redmi `25057RN09I` (`v0.1.18`), exact `window=0` firing (`+81ms` precision), auto next-day reschedule, `POST_NOTIFICATIONS`, and zero duplicates **PASS**. Reboot restoration & Firebase Console FCM push receipt remain pending.
- **Updater Status:** Native Android module `JiyaApkUpdater` (`ApkUpdaterModule.kt` + `FileProvider`) streams HTTPS APK updates directly inside JIYA ONE with live progress, retry on interruption, SHA-256 verification, `PackageManager` package/version/signature validation, and 6-hour foreground throttling. Android still requests standard user approval via the system package installer.
- **Backend Status:** All 4 Render dependencies are live on **`dep-dcr1nrlckfvc73avjon0` (`1e1df64`)** (`database: "connected"`, `firebase: "configured"`, `r2Storage: "configured"`, `jivaOpenAi: "configured"`). Live CORS `GET` & `OPTIONS` verified for both Vercel portal origins.
- **Web Portals (Firebase Phone OTP + strict RBAC, GitHub auto-deploy disconnected to prevent Expo overwrite):**
  - **Admin Portal:** https://jiya-one-admin.vercel.app (`ADMIN` role required; token-paste login removed; human browser reCAPTCHA required for live OTP verification)
  - **Pharmacy Portal:** https://jiya-one-pharmacy.vercel.app (`PHARMACIST` role required; token-paste login removed; human browser reCAPTCHA required for live OTP verification)
- **Human-Assisted Portal OTP Verification Procedure:**
  1. Open https://jiya-one-admin.vercel.app → **Partner Verification**. Confirm **API Connected** badge (CORS green) and **Admin Sign In (Firebase Phone OTP)** form.
  2. Sign in with `+91 70130 10045` / `123456` (complete reCAPTCHA if prompted). Expected: **wrong-role rejection** (`Access denied. This portal requires the ADMIN role.`) and remains signed out.
  3. Repeat on https://jiya-one-pharmacy.vercel.app → **Auth Session**. Expected: **wrong-role rejection** (`Access denied. This portal requires the PHARMACIST role.`) and remains signed out.
  4. Once an `ADMIN` / `PHARMACIST` account is assigned via `POST /api/v1/admin/users/:userId/roles`, verify login, page refresh persistence, and **Sign out**.
- **Release Gate Report:** [PILOT_RELEASE_GATE_REPORT.md](./PILOT_RELEASE_GATE_REPORT.md) (10-gate status, migration `0003` owner checklist, manual Redmi `v0.1.19` QA steps).
- **Tester Docs:** Follow [TESTING_CHECKLIST.md](./TESTING_CHECKLIST.md) and review [KNOWN_LIMITATIONS.md](./KNOWN_LIMITATIONS.md).

## Installation Instructions (Android 10+)
1. Download **`jiya-one-v0.1.4-build5.apk`** from the [v0.1.4 Release](https://github.com/thekolli-tech/Ashvins/releases/tag/v0.1.4) (or direct link above).
2. Verify checksum (optional, Windows PowerShell):
   ```powershell
   Get-FileHash .\app-release.apk -Algorithm SHA256
   ```
3. Install via USB (`adb devices` must list the phone):
   ```powershell
   adb install -r .\app-release.apk
   ```
   *(Or copy the APK to the phone, allow "Install unknown apps" for your file manager, and tap to install.)*

## Tester Checklist
- [ ] **Launch & Branding:** App opens cleanly showing **Jiya One** icon & welcome screen (no obsolete branding).
- [ ] **Theme Toggle:** Dark and Light modes switch cleanly without text clipping.
- [ ] **Navigation:** Large touch targets work cleanly across Today, Medicines, Appointments, Health Vault, Ask Jiva, and Help.
- [ ] **Onboarding Form:** Role selector (4 roles), Date of birth input, and searchable world languages dropdown work smoothly.
- [ ] **Notification Permissions:** Grant `POST_NOTIFICATIONS` and `SCHEDULE_EXACT_ALARM` when prompted.
- [ ] **Reminder Privacy:** Confirm lock-screen notifications show generic **`Jiya One`** text only (no medicine names/dosages).
- [ ] **Live SMS OTP & Session Persistence:** *(Pending Firebase credentials & native module rebuild)* Phone entry → SMS OTP → Backend session → Logout → Re-login.

## Known Limitations
- Live SMS OTP requires `google-services.json` + `@react-native-firebase/{app,auth}` + Render `FIREBASE_*` Admin credentials.
- Health Vault live cloud uploads require Cloudflare R2 credentials (`R2_*`).
- Render Free tier sleeps when idle; first request after idle may take ~20–35 seconds.

## Bug Reporting
Include: Android version, phone model, screenshot, steps to reproduce, and any **`x-request-id`** header/error shown. Never include passwords, OTP codes, or real patient medical documents.
