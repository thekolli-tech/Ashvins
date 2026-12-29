# JIYA ONE — External Tester Release Guide

**Product:** JIYA ONE (*Care, connected.*) · **AI Companion:** Jiva · **Owner:** Genemax IT Solution Private Limited  
**Package:** `com.genemax.ghealth` · **Version:** `0.1.1` (`versionCode: 2`)  
**Backend API:** `https://jiya-one-api.onrender.com/api/v1`

---

## Current Downloadable Build (v0.1.1 — Public HTTPS GitHub Release, Updater Integrated, Firebase-Enabled, Production-Signed)
- **Latest Release:** https://github.com/thekolli-tech/Ashvins/releases/tag/v0.1.1 (`make_latest: true`, tag `v0.1.1`)
- **Direct APK URL (HTTPS, public):** https://github.com/thekolli-tech/Ashvins/releases/download/v0.1.1/jiya-one-v0.1.1-build2.apk (`68,298,913` bytes)
- **Latest Manifest URL (HTTPS, stable):** https://github.com/thekolli-tech/Ashvins/releases/latest/download/version-manifest.json
- **Checksum URL:** https://github.com/thekolli-tech/Ashvins/releases/download/v0.1.1/SHA256SUMS.txt
- **Workflow Run:** `52469785257` (`49bd5f2`) — Artifact: **`jiya-one-release-apk`** (`18123182051`)
- **SHA-256:** `ff8eb9b7eb06164f1cba2ba696be88abc259f5f4bebe539942a02bafbab63b3a`
- **Signing Status:** **V2 Production-Signed** (`CN=Jiya One, O=Genemax IT Solution Private Limited`, SHA-1 `1e:d8:ba:9a:6f:ab:73:e0:b2:e0:63:d6:f0:eb:e7:09:fc:c8:61:9c`, SHA-256 `da:30:88:a6:54:e4:87:02:c6:c5:38:3f:10:2d:5c:9f:31:f2:fb:49:2e:74:be:fc:6f:69:4b:f8:c5:2f:cd:3c`).
- **Updater Status:** `<UpdatePrompt />` is mounted in `app/_layout.tsx` and checks the HTTPS manifest automatically on Android launch (defaulting to the stable GitHub Releases manifest URL or `EXPO_PUBLIC_UPDATE_MANIFEST_URL`). Future CI builds in `.github/workflows/android-release.yml` automatically publish the validated APK, `version-manifest.json`, and `SHA256SUMS.txt` to GitHub Releases. Note: Android requires user approval via the package installer; silent background installation is not performed.
- **Firebase Auth Status:** **Bundled** (`@react-native-firebase/app` + `@react-native-firebase/auth` `^21.14.0` + `google-services.json` for `jiya-one` / `com.genemax.ghealth`; all 4 fingerprints saved). Live backend session creation requires adding `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, and `FIREBASE_PRIVATE_KEY` on Render `jiya-one-api`.

## Installation Instructions (Android 10+)
1. Download **`jiya-one-v0.1.1-build2.apk`** from the [v0.1.1 Release](https://github.com/thekolli-tech/Ashvins/releases/tag/v0.1.1) (or direct link above).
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
