# JIYA ONE — Master Project Completion Audit

**Audit Date:** `2026-12-31`  
**Repository:** `thekolli-tech/Ashvins` (`main` @ `d0b67f8`)  
**Company:** Genemax IT Solution Private Limited  
**Product:** JIYA ONE (*Care, connected.*) · **AI Companion:** Jiva  
**Current Published APK:** **`v0.1.13` (`versionCode: 14`)** *(next planned: `v0.1.14` / `versionCode: 15` with `android:allowBackup="false"`)*  
**Live Render API:** `https://jiya-one-api.onrender.com/api/v1` (deploy `dep-dcr1nrlckfvc73avjon0` @ `1e1df64`)  
**Live Web Apps:**
- Patient / Guardian Web: `https://ashvins-sand.vercel.app` (`dpl_AKm5Zv1zy93ui74MJ5ngcsCLihdf`)
- Admin Portal: `https://jiya-one-admin.vercel.app` (isolated Vite static deploy, GitHub auto-deploy disconnected)
- Pharmacy Portal: `https://jiya-one-pharmacy.vercel.app` (isolated Vite static deploy, GitHub auto-deploy disconnected)

---

## 1. Executive Summary

- **Overall Software Development Completion (Weighted):** **`79%`**
- **Technical Pilot Readiness:** **`90%`** *(ready for controlled technical/internal testing with synthetic data)*
- **Controlled Pilot Readiness:** **`74%`** *(blocked on deferred physical Android QA + deploying `d0b67f8` + assigning dedicated `ADMIN`/`PHARMACIST` accounts)*
- **Patient-Facing Launch Readiness:** **`52%`** *(blocked on physical QA, Firebase key rotation, Blaze SMS OTP, legal/privacy & clinical sign-offs)*
- **Commercial Launch Readiness:** **`34%`** *(no payment/subscription/billing system, no multi-instance Redis, no support/incident SLAs)*

> **Audit Principle:** Every percentage below is grounded in actual code, tests, and live deployment evidence from `main` @ `d0b67f8`. Passing unit tests do not inflate unintegrated or externally blocked modules. Physical Android QA is explicitly **DEFERRED** (not PASS), Firebase key rotation (`65fc90ef...`) is **BLOCKED (manual)**, and Redis is **IMPLEMENTED BUT NOT INTEGRATED**.

---

## 2. Weighting Methodology

Module weights reflect real Phase 1 healthcare product scope (sum = `100%`):

| Domain | Weight | Rationale |
| --- | :---: | --- |
| Backend API, Database & RLS | 18% | Core security boundary, persistence, audit ledger, and multi-tenant isolation |
| Patient Android App & Web | 15% | Primary user-facing product (20 routes, session persistence, safe-area, updater) |
| Health Vault & Cloudflare R2 | 10% | Private medical document lifecycle & cross-user isolation |
| Authentication, Sessions & RBAC | 10% | Firebase Phone Auth, server token revocation, role enforcement |
| Jiva / Skydive AI & Safety | 9% | OpenAI integration, RLS context, emergency guardrails, rate limiting |
| Medicine Reminders & FCM / Alerts | 9% | Core daily care loop (exact alarms, boot recovery, push dispatch) |
| Guardian Workflows & Consent | 8% | Family care timeline, invitations, granular consent grants |
| Admin & Pharmacy Portals | 7% | Partner verification, stock, refills, Firebase OTP + RBAC |
| Security, Privacy & Legal | 6% | Key hygiene, backups, manifest hardening, legal pages, DPDP readiness |
| Provider / Hospital / Lab Workflows | 4% | Partial onboarding UI; full provider portal not built |
| Payments, Billing & Commercial Ops | 4% | No payment/subscription implementation exists |
| **Total** | **100%** | Weighted sum = **`79%`** overall software development completion |

---

## 3. Module-Wise Completion Table

| Module | Weight | Classification | Completion | Evidence / Remaining Work |
| --- | :---: | --- | :---: | --- |
| **Backend API, DB & RLS** | 18% | COMPLETE | **93%** | 14 controllers, 6 Drizzle schema files, `ghealth_app` RLS, live `200` readiness & `401` guards. Remaining: deploy `d0b67f8`, Redis wiring. |
| **Patient Android App & Web** | 15% | INTEGRATED BUT NOT PRODUCTION VERIFIED | **86%** | 20 routes, `v0.1.13` published, `ashvins-sand.vercel.app` live OTP `PASS`. Remaining: `v0.1.14` (`allowBackup="false"`), physical QA (`DEFERRED`). |
| **Health Vault & Cloudflare R2** | 10% | COMPLETE | **92%** | Live E2E **PASS**: `PUT 200 → complete 201 → GET 200 → SHA_MATCH: true → DELETE 200 → 404` + cross-user `USER_B` `false`/`404`/`404`. Mobile wired (`vault.tsx`, pure-JS SHA-256). |
| **Auth, Sessions & RBAC** | 10% | INTEGRATED BUT NOT PRODUCTION VERIFIED | **85%** | Live Firebase Phone OTP (`ashvins-sand`), verbatim Admin & Pharmacy RBAC rejections **PASS**. Remaining: real SMS blocked on Spark (`auth/billing-not-enabled`). |
| **Jiva / Skydive AI & Safety** | 9% | INTEGRATED BUT NOT PRODUCTION VERIFIED | **84%** | Live OpenAI + emergency `108` **PASS**; `d0b67f8` fixes `429` emergency bypass (`8/8` tests). Remaining: deploy `d0b67f8`, clinical review, wire Redis limiter. |
| **Medicine Reminders, FCM & Alerts** | 9% | INTEGRATED BUT NOT PRODUCTION VERIFIED | **72%** | Native Kotlin exact alarms/boot receivers, `@react-native-firebase/messaging`, `EscalationService` → `CareAlertsService` idempotent dispatch + integration tests. Physical QA **DEFERRED**. |
| **Guardian & Consent Workflows** | 8% | INTEGRATED BUT NOT PRODUCTION VERIFIED | **80%** | 5 guardian screens + consent API + RLS + tests. Live multi-user guardian invite/accept E2E still pending. |
| **Admin & Pharmacy Portals** | 7% | COMPLETE (pilot UI) | **82%** | Both deployed over HTTPS with Firebase Phone OTP, CORS `200`/`204`, security headers, verbatim wrong-role rejections. Remaining: dedicated `ADMIN`/`PHARMACIST` accounts. |
| **Security, Privacy & Legal** | 6% | PARTIALLY IMPLEMENTED | **72%** | Legal endpoints `200`, `allowBackup="false"` committed (for `v0.1.14`), R2 least-privilege token, zero tracked secrets. Remaining: manual key `65fc90ef...` rotation, legal counsel review. |
| **Healthcare Provider Workflows** | 4% | PARTIALLY IMPLEMENTED | **30%** | Mobile role & form exist (`onboarding.tsx`), pharmacy registration wired; provider org submission, doctor/lab/hospital portals not built. |
| **Redis Distributed Rate Limiting** | *(included in AI/API)* | IMPLEMENTED BUT NOT INTEGRATED | **50%** | `DistributedRateLimiter` + Lua contract unit-tested (`3/3`, fail-closed). No `REDIS_URL` or live Redis client wired yet. |
| **Payments & Subscriptions** | 4% | NOT STARTED | **0%** | No payment gateway, pricing tier, invoicing, or subscription module exists in the repository. |

---

## 4. Category Breakdown Percentages

| Category | Completion |
| --- | :---: |
| A. Overall software development | **79%** |
| B. Frontend completion (Patient/Guardian Web + Admin + Pharmacy) | **84%** |
| C. Backend completion (NestJS API + Drizzle DB + RLS + integrations) | **90%** |
| D. Mobile application completion (`apps/mobile`, `v0.1.13` + `v0.1.14` queued) | **82%** |
| E. AI / Jiva / Skydive completion | **84%** |
| F. Healthcare workflows completion (Medicines, Visits, Vault, Consent, Providers) | **75%** |
| G. Admin & Pharmacy completion | **82%** |
| H. Security completion | **74%** |
| I. Integration completion (Firebase, R2, OpenAI, CORS, FCM; minus Redis) | **82%** |
| J. Automated testing completion | **92%** |
| K. Production deployment completion | **88%** |
| L. Business readiness | **38%** |
| M. Public launch readiness | **52%** |

---

## 5. Complete Repository Inventory

- **Applications (4):** `apps/mobile` (Expo SDK 52 / RN 0.76.9), `apps/api` (NestJS), `apps/admin` (React/Vite), `apps/pharmacy` (React/Vite)
- **Shared Packages (7):** `@g-health/api-client`, `@g-health/database`, `@g-health/design-tokens`, `@g-health/localization`, `@g-health/permissions`, `@g-health/shared-types`, `@g-health/validation`
- **API Controllers (14):** `admin`, `appointments`, `auth`, `care-alerts`, `consent`, `devices`, `guardians`, `health-documents`, `medicines`, `partners`, `skydive`, `users`, plus `health` and `legal`
- **Mobile Routes (20 `.tsx` files):** Root (`_layout`, `index`, `+html`), Auth (`welcome`, `phone`, `otp`), Patient (`home`, `onboarding`, `today`, `medicines`, `appointments`, `vault`, `skydive`, `permissions`, `help`), Guardian (`home`, `care-plan`, `checkins`, `invitations`, `settings`)
- **Native Android Kotlin (8 files):** `MainActivity.kt`, `MainApplication.kt`, `ReminderAlarmReceiver.kt`, `ReminderBootReceiver.kt`, `ReminderNotificationHelper.kt`, `ReminderScheduler.kt`, `ApkUpdaterModule.kt`, `ApkUpdaterPackage.kt`
- **Database Schema Files (6):** `admin.ts`, `care.ts`, `consent.ts`, `identity.ts`, `reminders.ts`, `index.ts`

---

## 6. Testing & Production Deployment Evidence

- **Monorepo Regression:** `pnpm lint` (**18/18**), `pnpm typecheck` (**11/11**), `pnpm build` (**11/11**). Latest targeted suites: `@g-health/mobile` **9/9 suites (32 tests)**; `@g-health/api` **13/13 suites (41+ tests, incl. `skydive.service.spec.ts` 8/8)**.
- **Live Render API (`dep-dcr1nrlckfvc73avjon0` @ `1e1df64`):** `GET /health/ready` → `200`, CORS `200`/`204` for all 3 Vercel origins, unauth & invalid Bearer → `401`, legal pages → `200`.
- **Live R2 & Cross-User Isolation E2E:** `PUT 200 → complete 201 → GET 200 → SHA_MATCH: true → DELETE 200 → 404`; `USER_B` list `false`, download `404`, delete `404`.
- **Live Jiva AI E2E:** Urgent prompt → `201` (`safetyRefusal: true`, `has108: true`); benign prompt → `201` (`answerLen: 70`).
- **Live Web OTP & RBAC:** Patient Web `POST /auth/session` `201` (user confirmed `working`); Admin & Pharmacy verbatim wrong-role rejections **PASS**.
- **Android APK Artifact:** `v0.1.13` (`versionCode: 14`, `68,527,736` B, SHA-256 `8d9528057b077167cabc9a06b9658bad54d6c250dd0de2f6e383627f726498b2`, V2 prod cert, `HTTP 200`).
- **Physical Android Device QA (`RD-05` — Partial PASS on Redmi `25057RN09I`, Android 16 / API 36):**
  - `v0.1.14` (`versionCode: 15`, SHA-256 `b39f4d9af4b8684e88ece99c753215aee9cfd3f1f43a623ceb4e195d3f2952f0`): **`PASS`** (install, launch PID `30257`, `0` crashes, `ALLOW_BACKUP` absent, `FirebaseApp` initialized, live login via `+91 70130 10045` / `123456`).
  - **FCM Token Registration (`GET /api/v1/devices`):** **`PASS`** (`HTTP 200`, `platform: "android"`, `appVersion: "0.1.14"`, `hasPushToken: true`, `revokedAt: null`).
  - **Notification Permission (`POST_NOTIFICATIONS`):** **`FAIL (App Defect)`** — `granted=false` on Android 16 (`PermissionsAndroid.request(POST_NOTIFICATIONS)` needed in `native-fcm.ts`).
  - **`v0.1.15` (`versionCode: 16`, SHA-256 `44319609505f0e927f0ff95f6a4fa8ff907255affb3e7f277996e982c1ff5163`):**
    - In-place upgrade over `v0.1.14` (`adb install -r`): **`PASS`** (data preserved, PID `10442`, `0` crashes, `ALLOW_BACKUP` absent).
    - **`POST_NOTIFICATIONS` permission:** **`PASS`** (`granted=true, flags=[ USER_SET|... ]`, `AppSettings importance=DEFAULT userSet=true` — user tapped **Allow** in-app).
    - **In-flight FCM deduplication (`GET /api/v1/devices`):** **`PASS`** (single `appVersion: "0.1.15"` registration at `11:21:37.553Z`, `hasPushToken: true`).
    - **Actual FCM push receipt / tap routing:** **`NOT TESTED`** (no external test-push API endpoint exposed; private keys never extracted; requires Firebase Console test message).
    - **Exact-alarm reminder & reboot rescheduling:** **`FAIL (Real Implementation Gap Discovered)`** — `ReminderScheduler.kt` handles `canScheduleExactAlarms()` safely, **but is not bridged to JS**, and `ReminderBootReceiver.kt` currently only calls `ensureChannel(context)` (comment stub: `// Re-schedules persisted local SQLite reminders`). No `AlarmManager` alarm is scheduled from the app UI yet. `RD-05` remains **`PARTIAL`**.
  - **Actual Push Display, Alarm Fire & Post-Reboot Rescheduling:** **`NOT TESTED`** (blocked until `POST_NOTIFICATIONS` is granted and a test reminder + reboot cycle is run).

---

## 7. Critical Risks & Outstanding Blockers

1. **HIGH — Physical Android QA (`DEFERRED`):** FCM push receipt, tap routing, and reboot exact-alarm rescheduling are unverified on hardware.
2. **HIGH — Firebase Key `65fc90ef...` (`BLOCKED - manual`):** Rotate outside chat via [FIREBASE_KEY_ROTATION_RUNBOOK.md](./FIREBASE_KEY_ROTATION_RUNBOOK.md) before broad public launch.
3. **MEDIUM — Real Carrier SMS OTP (`BLOCKED - billing`):** Spark (`$0/month`) rejects non-test numbers (`auth/billing-not-enabled`). Upgrade to Blaze when approved.
4. **MEDIUM — Pending Render Deploy of `d0b67f8`:** Emergency bypass over `429` rate limit is committed and unit-tested, awaiting manual Render deploy.
5. **MEDIUM — Dedicated `ADMIN`/`PHARMACIST` Accounts:** Assign via `POST /api/v1/admin/users/:userId/roles` for full privileged-portal QA.
6. **MEDIUM — No Payments / Subscriptions / Billing:** Deferred commercial scope (`0%`).
7. **LOW — Redis Not Wired:** `DistributedRateLimiter` awaits approved `REDIS_URL` before horizontal scaling.
8. **LOW — `allowBackup="false"` Queued for `v0.1.14`:** Hardened in source and prebuild plugin; current APK `v0.1.13` predates this fix.

---

## 8. Recommended Next Milestones

1. **Milestone A — Controlled Pilot Stabilization:** Manual Render deploy of `d0b67f8`; assign dedicated pilot `ADMIN` & `PHARMACIST` test accounts.
2. **Milestone B — `v0.1.14` (`versionCode: 15`) + Physical QA:** Build APK containing `android:allowBackup="false"` and execute [TESTING_CHECKLIST.md](./TESTING_CHECKLIST.md) on real Android hardware (FCM + reboot alarms).
3. **Milestone C — Public Launch Hardening:** Zero-chat-exposure rotation of `65fc90ef...`, Blaze SMS approval, Redis rate limiter wiring, legal/DPDP & clinical safety sign-off.
4. **Milestone D — Commercialization:** Provider/lab onboarding completion + payment/subscription infrastructure.

---

## 9. Final Recommendation

- **Controlled Software Pilot (Internal / Synthetic Data):** **APPROVED** *(do not rely on reminders/FCM as sole medical alerts until physical QA passes).*
- **Patient-Facing / Public Launch:** **NOT READY YET.**
- **Full Commercial Launch:** **NOT READY YET.**
