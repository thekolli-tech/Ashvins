# JIYA ONE — Known Limitations (`v0.1.4`, build `5`)

| Area | Current Limitation | Impact / Mitigation |
| --- | --- | --- |
| **Physical-Device Verification** | No Android device was attached via `adb` during CI/packaging. | Live SMS OTP, restart session persistence, exact-alarm reboot rescheduling, FCM push receipt, and in-place upgrade from `v0.1.3` must be validated using [TESTING_CHECKLIST.md](./TESTING_CHECKLIST.md). |
| **Authenticated Live E2E (R2 & Jiva)** | No local Firebase ID token or configured Firebase synthetic test phone number existed in the build environment. | Both R2 (`jiya-one-private-documents`) and OpenAI (`jivaOpenAi`) report `configured` on Render (`dep-dcq8t408v5cc738dn3og`), and [verify-authenticated-e2e.mjs](../scripts/verify-authenticated-e2e.mjs) is ready to run once a test session token is exported locally. |
| **Android APK Updates** | Consumer Android requires explicit system approval via `PackageInstaller` / `FileProvider`. | Silent background installation is intentionally **not** performed and Android security is never bypassed. |
| **Render Free Tier Cold Starts** | Render Hobby/Free web services sleep when idle. | First API request after idle may take ~20–35 seconds to wake. |
| **Partner / Provider Onboarding** | Pharmacy and Provider onboarding forms in the mobile app do not yet upload verification documents to private R2. | Tracked in [MASTER_DEVELOPMENT_TRACKER.md](./MASTER_DEVELOPMENT_TRACKER.md) (`T-13`). |
| **Key Rotation Hygiene** | Active Firebase service-account key `65fc90ef...` was rotated into production and old key `db7d2dbd...` was deleted. | For strict zero-chat-exposure hygiene before broad public launch, rotate `65fc90ef...` once directly between local disk and Render's UI (outside chat). |
| **Legal Pages** | Standalone Privacy Policy and Terms are live on Render (`/api/v1/legal/privacy`, `/api/v1/legal/terms`). | Legal counsel review is recommended before scaling beyond the initial pilot. |
| **Jiva AI Scope** | Jiva is a care-coordination assistant only. | It never diagnoses, prescribes, modifies doses, or substitutes medicines; urgent symptoms direct users to **108 / 112**. |
