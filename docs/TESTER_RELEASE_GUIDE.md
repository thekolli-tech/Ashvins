# JIYA ONE — External Tester Release Guide

**Product:** JIYA ONE (*Care, connected.*) · **AI Companion:** Jiva · **Owner:** Genemax IT Solution Private Limited  
**Package:** `com.genemax.ghealth` · **Version:** `0.1.0` (`versionCode: 1`)  
**Backend API:** `https://jiya-one-api.onrender.com/api/v1`

---

## Current Downloadable Build (Firebase-Enabled, Production-Signed)
- **Workflow Run:** `52465500400` (`e107aec`) — Artifact: **`jiya-one-release-apk`** (`18121232655`, `68,296,365` bytes)
- **SHA-256:** `448219f0e9d14b25b9d8d9e2cc305f49eb4b80ecc8acaef78bb12aa44ca09f5c`
- **Signing Status:** **V2 Production-Signed** (`CN=Jiya One, O=Genemax IT Solution Private Limited`, SHA-1 `1e:d8:ba:9a:6f:ab:73:e0:b2:e0:63:d6:f0:eb:e7:09:fc:c8:61:9c`, SHA-256 `da:30:88:a6:54:e4:87:02:c6:c5:38:3f:10:2d:5c:9f:31:f2:fb:49:2e:74:be:fc:6f:69:4b:f8:c5:2f:cd:3c`).
- **Firebase Auth Status:** **Bundled** (`@react-native-firebase/app` + `@react-native-firebase/auth` `^21.14.0` + `google-services.json` for `jiya-one` / `com.genemax.ghealth`; all 4 fingerprints saved). Live backend session creation requires adding `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, and `FIREBASE_PRIVATE_KEY` on Render `jiya-one-api`.

## Installation Instructions (Android 10+)
1. Download `app-release.apk` from the GitHub Actions artifact **`jiya-one-release-apk`**.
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
