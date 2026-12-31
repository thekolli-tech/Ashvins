# JIYA ONE — Final Project Completion Audit (Evidence-Based)

**Audit Date:** `2026-12-31`  
**Git Branch / HEAD:** `main` @ `1e1df64e3d4e664802387d27a5395fcc7cfa054f`  
**Company:** Genemax IT Solution Private Limited  
**Product:** JIYA ONE (*Care, connected.*) · **AI Companion:** Jiva  
**Live Backend:** `https://jiya-one-api.onrender.com` (deploy `dep-dcr1nrlckfvc73avjon0` @ `1e1df64`)  
**Latest Live Android Release:** **`v0.1.13` (`versionCode: 14`)** — workflow `52933178057`, `68,527,736` B, SHA-256 `8d9528057b077167cabc9a06b9658bad54d6c250dd0de2f6e383627f726498b2` *(includes `@react-native-firebase/messaging@^21.14.0`, Health Vault private R2 UI, and Pharmacy API wiring)*

---

## 1. Executive Summary

- **Overall Status:** **`CONDITIONALLY READY` — Pilot-testable on Android with real backend, NOT yet certified for broad public launch.**
- **What is genuinely working & live:** Monorepo builds (`11/11`), lint (`18/18`), typecheck (`0` errors), unit tests (API `10/10` suites / `33` tests; Mobile `6/6` suites / `22` tests; `api-client` `6` tests), Render NestJS API (`database: "connected"`, `firebase: "configured"`, `r2Storage: "configured"`, `jivaOpenAi: "configured"`), live HTTPS Privacy Policy & Terms (`HTTP 200`), unauthenticated route protection (`10/10` → `401`), invalid 20+ char Bearer rejection (`401`), V2 production-signed Android APK **`v0.1.11` (`build 12`)** with `ExpoLinking`/`Constants`/`FileSystem` autolinking fix, `SafeAreaView` fix, Jiva Bearer-token + OpenAI wiring, `SecureStore` session persistence (`45s` timeout), and in-app HTTPS updater (`JiyaApkUpdater`).
- **What is NOT yet complete or verified (the truth):**
  1. **Real carrier SMS OTP is blocked on Firebase Spark (free) plan** (`BILLING_NOT_ENABLED`). Currently using one free Spark test number (`+91 70130 10045` / `123456`) with all SMS regions enabled.
  2. **Authenticated live E2E proof** for R2 upload/download/delete (`T-04`) and Jiva OpenAI (`T-25`) has **not** been executed from CI/terminal (`scripts/verify-authenticated-e2e.mjs` exists and is syntax-checked, waiting on a real ID token).
  3. **Admin (`apps/admin`) and Pharmacy (`apps/pharmacy`) web portals** build cleanly with Vite (`dist/`), **but are NOT deployed to public hosting**, and rely on manually pasting a Bearer token rather than a full browser login flow.
  4. **Partner/Provider onboarding (`onboarding.tsx`)** saves locally to a `pending` screen without calling `POST /api/v1/partners/pharmacies` or uploading verification documents to R2.
  5. **FCM push delivery (`T-05`) and exact-alarm reboot rescheduling (`T-06`/`T-07`/`T-08`)** are implemented in code/native Kotlin but have **not** been verified on a physical device via `adb`.
  6. **Firebase service-account key `65fc90ef...`** (active in Render) was previously pasted in chat; old key `db7d2dbd...` is already deleted. Rotation runbook exists at [FIREBASE_KEY_ROTATION_RUNBOOK.md](./FIREBASE_KEY_ROTATION_RUNBOOK.md).
  7. **No payment/billing module exists** in the codebase (`T-27` — intentionally deferred post-pilot).

---

## 2. Complete Monorepo Inventory

| Layer | Count | Discovered Items |
| --- | :---: | --- |
| **Apps** | **4** | `apps/mobile` (Expo SDK 52 / RN 0.76.9), `apps/api` (NestJS), `apps/admin` (React/Vite), `apps/pharmacy` (React/Vite) |
| **Shared Packages** | **7** | `api-client`, `database`, `design-tokens`, `localization`, `permissions`, `shared-types`, `validation` |
| **Mobile Routes** | **20** | Root (`+html`, `index`, `_layout`), Auth (`welcome`, `phone`, `otp`), Patient (`home`, `onboarding`, `today`, `medicines`, `appointments`, `vault`, `skydive`, `permissions`, `help`), Guardian (`home`, `care-plan`, `checkins`, `invitations`, `settings`) |
| **Native Android Kotlin** | **8** | `MainActivity.kt`, `MainApplication.kt`, `ReminderAlarmReceiver.kt`, `ReminderBootReceiver.kt`, `ReminderNotificationHelper.kt`, `ReminderScheduler.kt`, `ApkUpdaterModule.kt`, `ApkUpdaterPackage.kt` |
| **API Controllers** | **14** | `health`, `legal`, `auth`, `users`, `medicines`, `appointments`, `health-documents`, `consent`, `guardians`, `care-alerts`, `devices`, `partners`, `admin`, `skydive` |
| **Database Schema Files** | **6** | `identity.ts`, `care.ts`, `consent.ts`, `reminders.ts`, `admin.ts`, `index.ts` (PostgreSQL + Drizzle ORM + RLS) |
| **Admin Portal** | **1 SPA** | `apps/admin/src/App.tsx` (477 LOC — Dashboard, Partners, Users, Tickets, Audit, Security, Settings; token-paste auth) |
| **Pharmacy Portal** | **1 SPA** | `apps/pharmacy/src/App.tsx` (476 LOC — Overview, Refills, Inventory, Profile, Team, Auth; token-paste auth) |

---

## 3. Feature-by-Feature Completion Matrix (Truthful Status)

| Feature / Area | Impl | Frontend | Backend | DB / RLS | Auth / RBAC | Tests | Prod Verified | Device Verified | Key Gap |
| --- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | --- |
| Auth / Session / Logout | Full | Yes | Yes | Yes | `verifyIdToken(idToken, true)` | Unit | **PASS (Live `ashvins-sand.vercel.app` `EXPO_PUBLIC_FIREBASE_API_KEY` fixed + `POST /auth/session 201` + user confirmed `working`)** | Partial (`v0.1.13` APK) | Real carrier SMS requires Blaze |
| Live Carrier SMS OTP | Partial | Yes | Yes | N/A | Firebase | Unit | Blocked | No | Firebase Spark plan (`BILLING_NOT_ENABLED`) |
| Patient Onboarding & Profile | Full | Yes | Yes | Yes | Yes | Unit | Unverified E2E | Partial | No post-login edit (intentionally removed in `v0.1.11`) |
| Medicines & Create Plan | Full | Yes | Yes | Yes | Yes (`PATIENT`) | Unit | Unverified E2E | Pending | Needs live persistence QA |
| Appointments & Cancel | Full | Yes | Yes | Yes | Yes (`PATIENT`) | Unit | Unverified E2E | Pending | Create/reschedule UI not built on mobile |
| Android Exact Alarms / Reboot | Full | Native (`exported="false"`) | N/A | N/A | Local | Unit | N/A | **DEFERRED** | Physical reboot & Doze QA deferred by release decision |
| Health Vault (Private R2) | Full | **Full (`v0.1.13`)** | Yes (`a5bedaf` deployed) | Yes | Yes | Unit + NIST SHA-256 | **PASS (Live `PUT 200` → `complete 201` → `GET 200` → SHA-256 match → Cross-user list/dl/delete `false`/`404`/`404` → `DELETE 200` → `404`)** | Pending device QA | Verified live (`2026-12-31`); temporary 2nd test phone removed immediately afterward |
| Consent & Privacy Controls | Full | Yes | Yes | Yes | Yes | Unit | `401` checked | Pending | Live grant/revoke E2E pending |
| Guardian Relationships | Full | Yes | Yes | Yes | Yes | Unit | `401` checked | Pending | Live invite/accept E2E pending |
| Care Alerts & Escalation | Full | Yes | `EscalationService` → `CareAlertsService` idempotent FCM | Yes | Yes | Unit + Integration (`escalation-push.integration.spec.ts`) | Ready | **No** | Needs `@react-native-firebase/messaging` + physical device FCM QA |
| Devices & FCM Push Sender | **Full (`v0.1.13`)** | `@react-native-firebase/messaging` | `sendPushNotification()` | Yes | Yes | Unit + Integration | Firebase ready | **DEFERRED** | Physical-device FCM receipt deferred by release decision |
| Jiva AI (`OpenAiSkydiveProvider`) | Full | Yes | Yes (`d71816c`) | RLS context | Yes + `429` (`20/min`) | Unit | **PASS (`201`, `has108: true`, `answerLen: 70`)** | Pending | Live authenticated E2E verified (`2026-12-31`) |
| Legal Pages (Privacy / Terms) | Full | Links in Help | Yes | N/A | Public | Unit | **Yes** (`HTTP 200`) | Pending | Legal counsel review recommended |
| In-App APK Updater | Full | Yes | GitHub Releases | N/A | SHA-256 + Cert | Unit | **Yes** (`HTTP 200`) | **Yes** (confirmed updating on device) | Silent install intentionally disallowed |
| Admin Portal (`apps/admin`) | **Full** | Firebase Phone OTP (`ADMIN` RBAC) | Yes | Yes | `ADMIN` RBAC | Build | **PASS (`https://jiya-one-admin.vercel.app`, verbatim wrong-role rejection `"Access denied. This portal requires the ADMIN role."`)** | N/A | Dedicated `ADMIN` account login pending role assignment |
| Pharmacy Portal (`apps/pharmacy`) | **Full** | Firebase Phone OTP (`PHARMACIST` RBAC) | Yes | Yes | Partner RLS | Build | **PASS (`https://jiya-one-pharmacy.vercel.app`, verbatim wrong-role rejection `"Access denied. This portal requires the PHARMACIST role."`)** | N/A | Dedicated `PHARMACIST` account login pending role assignment |
| Partner/Provider Onboarding | Partial | Pharmacy wired (`v0.1.12`) | `POST /partners/pharmacies` | Yes | Yes | Unit | Pending live QA | Pending | Provider org submission & licence doc upload to R2 still pending |
| Payments & Billing | **Missing** | No | No | No | No | No | No | No | Intentionally deferred post-pilot (`T-27`) |
| Phone Change / Recovery | **Missing** | No | No | No | No | No | No | No | Post-pilot (`T-24`) |
| Privacy-Safe Analytics | **Missing** | No | No | No | No | No | No | No | Post-pilot (`T-26`) |

---

## 4. Technical & Security Assessment

- **Architecture:** Clean `pnpm` + Turborepo monorepo, strict TypeScript (`0` errors), ESLint (`0` errors), NestJS global `FirebaseAuthGuard` + `ThrottlerGuard`, Drizzle ORM with restricted `ghealth_app` PostgreSQL runtime role and RLS.
- **Secret Hygiene:** **PASS** — `0` real private keys, `0` `sk-` keys, `0` `google-services.json`, `0` prod keystores, `0` `.env` files tracked in Git.
- **Live Render API (`2026-12-31T07:54:48.620Z`):**
  - Initial cold-start `GET /health` returned `502` (expected Render Free tier sleep); subsequent calls all succeeded:
  - `GET /health/ready` → **`200`** (`status: "ready"`, `database: "connected"`, `firebase: "configured"`, `r2Storage: "configured"`, `jivaOpenAi: "configured"`)
  - `GET /legal/privacy` & `GET /legal/terms` → **`200`**
  - `10/10` unauthenticated protected endpoints → **`401`**
  - `20+` char invalid Bearer token → **`401`** (revocation checking `verifyIdToken(idToken, true)` intact)
- **Known Security / Operational Risks:**
  - **P1:** Active Firebase key `65fc90ef...` was pasted in chat during emergency rotation → rotate directly between GCP IAM and Render UI using [FIREBASE_KEY_ROTATION_RUNBOOK.md](./FIREBASE_KEY_ROTATION_RUNBOOK.md).
  - **P1:** Remove Spark test phone number (`+91 70130 10045` / `123456`) before public launch and upgrade to Blaze for real SMS OTP.
  - **P2:** In-memory `PerUserSlidingWindowLimiter` resets on Render restart/scale-out (acceptable for single-instance pilot; move to Redis before horizontal scaling).
  - **P2:** Render Free tier sleeps when idle (~30–45s cold start; handled on mobile by `45s` API timeout + cached `SecureStore` session).

---

## 5. Fresh Automated Test & Build Results (`2026-12-31`)

| Command | Exit | Result |
| --- | :---: | --- |
| `pnpm lint` | `0` | **`18/18` tasks passed** |
| `pnpm typecheck` | `0` | **All `11` packages passed** |
| `pnpm test` | `0` | **`13/13` tasks passed** — API `10/10` (`33` tests), Mobile `6/6` (`22` tests), `api-client` `6` tests, shared packages green |
| `pnpm build` | `0` | **`11/11` tasks passed** — Admin Vite (`169.51 kB`), Pharmacy Vite (`168.77 kB`), API `tsc`, Mobile `tsc`, all shared packages |

---

## 6. Android Release Assessment

- **Latest Live Release:** **`v0.1.11` (`versionCode: 12`)** — https://github.com/thekolli-tech/Ashvins/releases/tag/v0.1.11
- **Public Manifest (`GET 200`):** `https://github.com/thekolli-tech/Ashvins/releases/latest/download/version-manifest.json`
- **Public APK (`HEAD 200`, `68,306,209` bytes):** `https://github.com/thekolli-tech/Ashvins/releases/download/v0.1.11/jiya-one-v0.1.11-build12.apk`
- **SHA-256:** `2df4199c0f857ba5b6843120d7f2d84cc581dec8918f62312e3cd80b0806e52b`
- **V2 Signing Cert:** `CN=Jiya One, OU=Mobile Engineering, O=Genemax IT Solution Private Limited` (unchanged across `v0.1.2`–`v0.1.11`).
- **Fixes verified in `v0.1.6`–`v0.1.11`:** `ExpoLinking`/`Constants`/`FileSystem` autolinking crash fix, `AppErrorBoundary`, `SafeAreaView` + non-translucent `StatusBar`, `JivaChatWidget` Bearer token + guest help, `SecureStore` session persistence + `45s` timeout, Patient Home mobile alignment, removal of post-login Switch Role / Edit Profile buttons, and live backend OpenAI wiring (`d71816c`).

---

## 7. Prioritized Remaining Work Before Full Public Launch

### P0 — Critical (Launch Blockers)
1. **Upgrade Firebase `jiya-one` to Blaze** and remove temporary test number `+91 70130 10045` (`123456`) so real carrier SMS OTP works for all users.
2. **Wire `vault.tsx` document uploads to real R2 API** (`POST /health-documents` → signed `PUT` → `complete` → signed `GET` download → `DELETE`). Currently picks files locally only.
3. **Run authenticated live E2E** via [verify-authenticated-e2e.mjs](../scripts/verify-authenticated-e2e.mjs) (`T-04` R2 round-trip + cross-user denial, `T-25` Jiva + `429`).

### P1 — High (Pilot Readiness)
4. **Rotate Firebase key `65fc90ef...`** outside chat via [FIREBASE_KEY_ROTATION_RUNBOOK.md](./FIREBASE_KEY_ROTATION_RUNBOOK.md).
5. **Deploy `apps/admin` and `apps/pharmacy`** to HTTPS static hosting (with real Firebase web sign-in replacing raw token paste).
6. **Wire Partner/Provider onboarding** (`onboarding.tsx`) to `POST /api/v1/partners/pharmacies` and R2 licence upload.
7. **Wire mobile FCM token registration** (`POST /api/v1/devices/register`) and schedule backend missed-reminder escalation job.
8. **Complete physical Android 11+ QA** ([TESTING_CHECKLIST.md](./TESTING_CHECKLIST.md)): live Jiva chat, reminders/alarms across reboot, lock-screen privacy, FCM push receipt.

### P2 — Medium
9. Add mobile **Appointment creation/rescheduling** UI (currently list + cancel only).
10. Move Jiva per-user rate limiter to Redis before running multiple API replicas.
11. Consider paid always-on backend tier to eliminate Render Free cold starts (~30–45s).

### P3 — Low (Post-Pilot)
12. Phone-number change / account recovery (`T-24`).
13. Privacy-safe telemetry/analytics (`T-26`).
14. Partner billing & subscriptions (`T-27`).
15. Legal counsel review of Privacy Policy & Terms of Service.
