# JIYA ONE — External Tester Release Guide

**Product:** JIYA ONE (*Care, connected.*) · **AI Companion:** Jiva · **Owner:** Genemax IT Solution Private Limited  
**Package:** `com.genemax.ghealth` · **Version:** `0.1.0` (`versionCode: 1`)  
**Backend API:** `https://jiya-one-api.onrender.com/api/v1`

---

## Current Downloadable Build
- **Workflow Run:** `52455289019` (`6220305`) — Artifact: **`jiya-one-release-apk`** (`66,850,361` bytes)
- **SHA-256:** `1be0d6493a46f26a616958f09334bd2aa1c0d9e9c5f04647125233fa8a1a562d`
- **Signing Status:** Debug-signed for sideloading only (*dedicated production keystore generated locally outside Git; add to GitHub Secrets before public/Play distribution*).
- **Firebase Auth Status:** Pending `google-services.json` + Render `FIREBASE_*` Admin keys (do **not** use for live SMS OTP testing yet).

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
