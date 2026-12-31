# JIYA ONE — Master Development Tracker

**Baseline:** `main` @ `8ea975abddd264e0ccb07b4ab2aab1cd30315811`  
**Audit Validation:** Programmatically reconciled against all **58 rows** of [FEATURE_COMPLETION_MATRIX.md](./FEATURE_COMPLETION_MATRIX.md) (no rounded estimates; all figures exact).

## Reconciled Metrics (Exact Mean of 58 Features)

| Metric | Exact Value |
| --- | :---: |
| **Total Modules** | **18** |
| **Total Submodules** | **38** |
| **Total Features** | **58** |
| `VERIFIED COMPLETE` | **31** |
| `IMPLEMENTED BUT NOT VERIFIED` | **17** |
| `PARTIALLY IMPLEMENTED` | **3** |
| `PENDING` | **4** |
| `BLOCKED` | **3** |
| **Exact Implementation %** | **85.9%** |
| **Exact Verified %** | **64.7%** |

> **Important Validation Note:** Local NestJS execution (`GET /api/v1/health/ready` → `database: "connected"` against Neon dev) is **NOT** counted as production deployment verification. Public production hosting of `apps/api` remains outstanding.

---

## Development Milestones

- **P0 — Critical Security, Hosting & Data Integrity** (Pilot Blocker Gate)
- **P1 — Core Product & Pilot Requirements** (30–50 Bengaluru Families)
- **P2 — Remaining Product Functionality** (Post-Pilot Polish)
- **P3 — Commercial Enhancements** (Growth & Monetization)

---

## Complete Actionable Tracker (27 Non-Verified Features)

| Task ID | Priority | Module | Feature | Status | Required Work | Dependencies | Acceptance Criteria | Testing Requirement |
| --- | :---: | --- | --- | --- | --- | --- | --- | --- |
| **T-01** | **P0** | 17. Infra | NestJS Production Host | **VERIFIED COMPLETE** | **LIVE & VERIFIED** on Render Free Docker (`https://jiya-one-api.onrender.com`, deploy **`dep-dcp3uutckfvc73aj6dvg`**, commit `2de68f8`, `2026-12-28T10:54:21.314Z`). `GET /health` `200`, `GET /health/ready` `200` (`status: "ready"`, **`database: "connected"`** via restricted `ghealth_app`), `x-request-id` present, unauth `/health-documents` `401`. Vercel `EXPO_PUBLIC_API_BASE_URL` connected | None | All acceptance criteria met | Live HTTPS verified |
| **T-02** | **P0** | 1. Auth | Firebase Live SMS OTP | IMPLEMENTED BUT NOT VERIFIED | **v0.1.11 (build 12) LIVE ON GITHUB RELEASES** ([v0.1.11](https://github.com/thekolli-tech/Ashvins/releases/tag/v0.1.11), run **`52747663371`**, `ddbebd6`, **`68,306,209` B**, SHA-256 **`2df4199c0f857ba5b6843120d7f2d84cc581dec8918f62312e3cd80b0806e52b`**, V2 signed `CN=Jiya One`, SHA-256 cert `da3088a6...`). Removed **Switch Role / Edit Profile** & role-switch buttons after login. Includes `v0.1.10` alignment fix, `v0.1.9` session persistence, `v0.1.8` Jiva fix, `v0.1.7` safe-area fix. Free Spark test phone `+91 70130 10045` (`123456`) active; all SMS regions allowed | Physical Android device | Full device QA; upgrade to Blaze for live SMS | Physical device test |
| **T-03** | **P0** | 1. Auth | Firebase Admin Guard (Live) | **VERIFIED COMPLETE** | **LIVE & VERIFIED — KEY ROTATED** on Render (`srv-dcp3514ipgvc739dpn7g`, deploy **`dep-dcq86p3rjlhs73fg4v0g`**, commit **`d34976a`**, `2026-12-30T04:08:28.325Z`). Old exposed key **`db7d2dbd6344ea1e95964b48607ffa927639f8f2` DELETED** in GCP IAM after replacement key **`65fc90ef3f6f672f2fa52455f98b3bd5a10943e9`** passed live checks. All 3 keys saved (masked): `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`. `GET /api/v1/health` → `200`; `GET /api/v1/health/ready` → `200` (`status: "ready"`, **`database: "connected"`**, **`firebase: "configured"`**); unauth `/health-documents` → `401`; invalid 20+ char Bearer → **`401`** (`Invalid authentication token.`, no longer `503`). `verifyIdToken(idToken, true)` revocation check intact. **Hygiene note:** delete local downloaded JSON key files; for strict zero-chat-exposure hygiene before external launch, rotate `65fc90ef...` directly between local disk and Render UI | None | All acceptance criteria met | Live HTTPS verified |
| **T-04** | **P0** | 7. Health Vault | Cloudflare R2 Live Storage | IMPL / UNVERIFIED | **CONFIGURED LIVE (`dep-dcq8t408v5cc738dn3og` @ `951d994`):** Private bucket `jiya-one-private-documents` (APAC, Public URL disabled); all 4 `R2_*` keys saved (masked); `/health/ready` reports **`r2Storage: "configured"`**. `R2StorageService.deleteObject()` live. E2E script ready at `scripts/verify-authenticated-e2e.mjs` (syntax PASS). **Exact blocker:** `0` Firebase test phone numbers configured & no local `TEST_FIREBASE_ID_TOKEN` | `TEST_FIREBASE_ID_TOKEN` | No public bucket URL; signed PUT/GET ≤ 300s; `HeadObject` + `DeleteObject` pass | Run `verify-authenticated-e2e.mjs` |
| **T-05** | **P0** | 13. Notifications | Live FCM Push Delivery | IMPL / UNVERIFIED | `FirebaseAdminService.sendPushNotification()` added reusing live Render Firebase Admin SDK (`visibility: 'private'`, zero PHI, invalid-token detection). **Remaining:** real device FCM token & receipt test on Android 10+ | Physical Android device + FCM token | Missed-reminder escalation delivers real push without PHI | Physical Android push test |
| **T-06** | **P1** | 5. Reminders | `ReminderScheduler.kt` Runtime | IMPL / UNVERIFIED | Sideload `artifacts/apk/app-debug.apk` on Android 10+ phone & test exact alarms | Physical device | Exact alarm fires on time with Doze-safe config | Hardware test + `logcat` |
| **T-07** | **P1** | 5. Reminders | `ReminderBootReceiver.kt` | IMPL / UNVERIFIED | Reboot device with scheduled reminders and confirm reschedule | T-06 | Pending reminders re-registered post-reboot | Physical reboot test |
| **T-08** | **P1** | 5. Reminders | `ReminderNotificationHelper.kt` | IMPL / UNVERIFIED | Verify lock-screen notification hides medicine name/dosage | T-06 | Lock screen shows generic `Jiya One` text only | Visual lock-screen check |
| **T-09** | **P1** | 5. Reminders | WorkManager Sync | PARTIAL | Verify deferred background sync after network restore | T-06 | Actions sync idempotently once online | Airplane-mode toggle test |
| **T-10** | **P1** | 4. Medicines | Offline Action Queue | PARTIAL | Full SQLite persistence audit for Taken/Skipped/Later offline | T-06 | Zero lost actions across restart offline | Offline/restart test |
| **T-11** | **P1** | 4. Medicines | Adherence Live API Wiring | IMPL / UNVERIFIED | **Fixed `medicines.tsx` API persistence** (calls real `POST /api/v1/medicines` with duplicate-submit guard & error handling; local-only strictly dev preview). Remaining: live authenticated E2E verification on real device/session | T-02 | Adherence updates persist in Neon under RLS | E2E API test |
| **T-12** | **P1** | 1. Auth | Session Tracking (`app_devices`) | IMPL / UNVERIFIED | Test device registration & logout on hosted API | T-01, T-02 | Logout revokes session record | API integration test |
| **T-13** | **P1** | 2. Onboarding | Partner Document Picker Upload | IMPL / UNVERIFIED | Wire licence/cert picker to R2 private upload | T-04 | Selected PDF uploads to private bucket | Synthetic PDF test |
| **T-14** | **P1** | 3. Patient Home | Today Live API Binding | IMPL / UNVERIFIED | Bind Today timeline to hosted NestJS endpoints | T-01 | Real medicines/appointments render | E2E test |
| **T-15** | **P1** | 6. Appointments | Appointments CRUD (Hosted) | IMPL / UNVERIFIED | Verify create/reschedule/cancel against hosted API | T-01 | All mutations audited in Neon | Live API test |
| **T-16** | **P1** | 6. Appointments | Appointments UI Binding | IMPL / UNVERIFIED | **Wired `cancelAppointment` (`PATCH /api/v1/appointments/:id/cancel`)** in `appointments.tsx` with duplicate-submit guard & error display. Remaining: live authenticated create/reschedule/cancel E2E test | T-02 | State updates persist on reload | Web + Android test |
| **T-17** | **P1** | 7. Health Vault | Document Picker (Live Upload) | IMPL / UNVERIFIED | Wire `expo-document-picker` to `upload-url` → PUT → `complete` | T-04 | PDF appears in Vault & downloads via signed URL | E2E PDF test |
| **T-18** | **P1** | 8. Guardian | Guardian Dashboard Route Split | IMPL / UNVERIFIED | Fix `/home` collision between Patient & Guardian on web | — | Distinct URLs for Patient vs Guardian home | Playwright check |
| **T-19** | **P1** | 10. Jiva AI | Authorized Record Search (Hosted) | IMPL / UNVERIFIED | Test `/skydive/query` with RLS citations on hosted API | T-01 | Returns source label/date; blocks cross-patient | API integration test |
| **T-20** | **P1** | 11. Pharmacy | Deploy `apps/pharmacy` Portal | IMPL / UNVERIFIED | Host Vite SPA + configure `VITE_API_BASE_URL` | T-01, T-02 | Tenant-isolated login & refill pipeline live | Live portal smoke test |
| **T-21** | **P1** | 12. Admin | Deploy `apps/admin` Portal | IMPL / UNVERIFIED | Host Vite SPA + configure `VITE_API_BASE_URL` | T-01, T-02 | Admin verification & audit views live | Live portal smoke test |
| **T-22** | **P1** | 12. Admin | Admin Backend API (Hosted) | IMPL / UNVERIFIED | Verify admin-only RBAC on hosted API | T-01, T-02 | Non-admin receives `403` | Live RBAC test |
| **T-23** | **P1** | 18. Commercial | Legal Pages (Privacy / Terms) | **VERIFIED COMPLETE** | **LIVE & VERIFIED (`dep-dcq8t408v5cc738dn3og` @ `951d994`):** Standalone HTTPS HTML pages return `HTTP 200` at `/api/v1/legal/privacy` & `/api/v1/legal/terms` (`text/html; charset=utf-8`, linked from `help.tsx`; unit-tested) | None | Both legal endpoints return HTTPS `200` | Live HTTPS check |
| **T-24** | **P2** | 1. Auth | Phone Change / Account Recovery | PENDING | Build verified phone-number change & recovery flow | T-02 | Old phone revoked; new phone verified & audited | Unit + live test |
| **T-25** | **P2** | 10. Jiva AI | Rate Limit & Token Spend Cap | IMPL / UNVERIFIED | **Per-user sliding-window limiter (`20 req/min` → `HTTP 429`)** added in `SkydiveController` + `timeout: 15_000`, `maxRetries: 1`, `max_tokens: 450` cap + unit-tested. `OPENAI_API_KEY` configured live (`jivaOpenAi: "configured"`). **Remaining:** authenticated live Jiva AI E2E request | Real Firebase ID token | Excessive requests return `429` safely; live request succeeds | Unit + live AI test |
| **T-26** | **P3** | 18. Commercial | Privacy-Safe Analytics | PENDING | Select & integrate telemetry without PHI | Product decision | Key funnels tracked with zero health payloads | Payload audit |
| **T-27** | **P3** | 18. Commercial | Partner Billing & Subscriptions | PENDING | Deferred post-pilot monetization module | Pilot sign-off | Invoicing & plan enforcement | E2E billing test |

---

## Module-Level Reconciled Totals

| Module | Features | Impl % | Verified % |
| --- | :---: | :---: | :---: |
| 1. Identity & Authentication | 7 | 84.3% | 62.9% |
| 2. Patient Onboarding & Profile | 4 | 96.3% | 72.5% |
| 3. Patient Home & Today Timeline | 3 | 95.0% | 76.7% |
| 4. Medicines & Adherence | 3 | 86.7% | 68.3% |
| 5. Android Reminder Engine | 4 | 85.0% | 32.5% |
| 6. Appointments | 2 | 90.0% | 65.0% |
| 7. Health Vault & Cloudflare R2 | 5 | 96.0% | 70.0% |
| 8. Family / Guardian Care | 4 | 93.8% | 77.5% |
| 9. Consent & Privacy | 3 | 100.0% | 95.0% |
| 10. Jiva AI Companion | 4 | 77.5% | 60.0% |
| 11. Pharmacy / Medical Store Portal | 3 | 90.0% | 71.7% |
| 12. Admin Portal & Operations | 2 | 81.5% | 52.5% |
| 13. Notifications & Escalation | 2 | 67.5% | 37.5% |
| 14. Database & Neon PostgreSQL | 2 | 100.0% | 95.0% |
| 15. Backend API & Security | 3 | 96.7% | 80.0% |
| 16. CI/CD & Android Release Pipeline | 2 | 100.0% | 97.5% |
| 17. Deployment & Monitoring | 2 | 90.0% | 52.5% |
| 18. Legal, Commercial & Analytics | 3 | 13.3% | 6.7% |
| **PRODUCT TOTAL (EXACT MEAN)** | **58** | **85.9%** | **64.7%** |

---

## Final Launch Certification (Updated `2026-12-31` — see [FINAL_PROJECT_COMPLETION_AUDIT.md](./FINAL_PROJECT_COMPLETION_AUDIT.md))

**Overall Verdict:** **`CONDITIONALLY READY`** *(Pilot-testable on Android **`v0.1.11` (`build 12`)** with live Render **`dep-dcqfil8ae00c73fqsu7g`** (`d71816c`); not yet certified for broad public launch.)*

| Area | Status | Evidence |
| --- | :---: | --- |
| Render Production API (`dep-dcq8km8473hc73a8ikhg`) | **VERIFIED** | `GET /health` `200` (`x-request-id: true`); `GET /health/ready` `200` (`database: "connected"`, `firebase: "configured"`, `r2Storage: "configured"`, `jivaOpenAi: "configured"`) |
| Auth, RBAC & Route Protection | **VERIFIED** | 10/10 protected routes return `401` unauthenticated; short & 20+ char invalid Bearer return `401` (not `503`); `verifyIdToken(idToken, true)` intact |
| Secret Hygiene (Tracked Git Files) | **VERIFIED** | 0 real private keys, 0 `sk-` keys, 0 `google-services.json`, 0 prod keystores, 0 `.env` files tracked |
| Android Release `v0.1.3` (`versionCode 4`) | **VERIFIED** | Run `52680761141` (`d659fd9`); public manifest & APK `HTTP 200` (`68,302,761` B); SHA-256 `b3c92b82b4a390b11ed07580645e2a839033a1b98d405417c58a4a43f8625f15`; V2 cert matches `v0.1.2` |
| Automated Suites | **VERIFIED** | Mobile `6/6` (`22/22` tests) + API `9/9` (`30/30` tests), lint, typecheck & builds green |
| Authenticated R2 E2E (Upload/GET/Delete) | **IMPLEMENTED / NOT VERIFIED** | Bucket `jiya-one-private-documents` private & configured; no real Firebase ID token locally |
| Authenticated Live Jiva AI + Per-User `429` | **IMPLEMENTED / NOT VERIFIED** | `OPENAI_API_KEY` configured, 15s timeout & `max_tokens: 450` live; no real Firebase ID token locally |
| Physical Android Device QA (`adb devices`) | **NOT VERIFIED** | No device attached; no `emulator`/`system-images` installed (`C:` has `20.1 GB` free). Complete external QA package ready: [TESTER_RELEASE_GUIDE.md](./TESTER_RELEASE_GUIDE.md), [TESTING_CHECKLIST.md](./TESTING_CHECKLIST.md), [KNOWN_LIMITATIONS.md](./KNOWN_LIMITATIONS.md) |
| Firebase Key `65fc90ef...` Chat-Exposure Hygiene | **ACTION RECOMMENDED** | Old key `db7d2dbd...` deleted; follow zero-downtime [FIREBASE_KEY_ROTATION_RUNBOOK.md](./FIREBASE_KEY_ROTATION_RUNBOOK.md) directly between GCP IAM and Render UI prior to broad launch |
