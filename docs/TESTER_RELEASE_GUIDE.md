# JIYA ONE — External Tester Release Guide

**Product:** JIYA ONE (*Care, connected.*) · **AI Companion:** Jiva · **Owner:** Genemax IT Solution Private Limited  
**Package:** `com.genemax.ghealth` · **Version:** `0.1.9` (`versionCode: 10`)  
**Backend API:** `https://jiya-one-api.onrender.com/api/v1`

---

## Current Downloadable Build (v0.1.9 — Instant Session Persistence, 45s Cold-Start Timeout, Jiva + Safe-Area Fixes, Production-Signed)
- **Latest Release:** https://github.com/thekolli-tech/Ashvins/releases/tag/v0.1.9 (`make_latest: true`, tag `v0.1.9`)
- **Direct APK URL (HTTPS, public, unauthenticated):** https://github.com/thekolli-tech/Ashvins/releases/download/v0.1.9/jiya-one-v0.1.9-build10.apk (`68,305,557` bytes)
- **Latest Manifest URL (HTTPS, stable):** https://github.com/thekolli-tech/Ashvins/releases/latest/download/version-manifest.json
- **Checksum URL:** https://github.com/thekolli-tech/Ashvins/releases/download/v0.1.9/SHA256SUMS.txt
- **Workflow Run:** `52742674481` (`9d0a9a1`)
- **SHA-256:** `1e049af68400c40213013123f38a68b296c2366dc8915c626559d0455e84a553`
- **Signing Status:** **V2 Production-Signed** (`CN=Jiya One, O=Genemax IT Solution Private Limited`, SHA-1 `1e:d8:ba:9a:6f:ab:73:e0:b2:e0:63:d6:f0:eb:e7:09:fc:c8:61:9c`, SHA-256 `da:30:88:a6:54:e4:87:02:c6:c5:38:3f:10:2d:5c:9f:31:f2:fb:49:2e:74:be:fc:6f:69:4b:f8:c5:2f:cd:3c` — matches `v0.1.2`–`v0.1.8` for seamless in-app auto-update).
- **What's Fixed in v0.1.9:** Restores cached session (`fullName`, `phone`, `role`, `onboardingCompleted`) instantly from `SecureStore` on restart, never logs out on transient network errors or Render cold-start timeouts (only explicit `HTTP 401` or tapping **Sign out** clears session), and raises `DEFAULT_TIMEOUT_MS` from `15s` to `45s`. Includes all `v0.1.8` Jiva auth/guest fixes and `v0.1.7` safe-area / status-bar fixes.
- **Updater Status:** Native Android module `JiyaApkUpdater` (`ApkUpdaterModule.kt` + `FileProvider`) streams HTTPS APK updates directly inside JIYA ONE with live progress, retry on interruption, SHA-256 verification, `PackageManager` package/version/signature validation, and 6-hour foreground throttling. Android still requests standard user approval via the system package installer.
- **Backend Status:** All 4 Render dependencies are live on `dep-dcq8t408v5cc738dn3og` (`database: "connected"`, `firebase: "configured"`, `r2Storage: "configured"`, `jivaOpenAi: "configured"`).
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
