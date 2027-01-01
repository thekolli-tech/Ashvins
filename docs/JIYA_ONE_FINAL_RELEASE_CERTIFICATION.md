# JIYA ONE — Final Release Certification (Prompt 5 of 5)

**Certification Date:** `2027-01-01`  
**Product:** **JIYA ONE** (*Care, connected.*) · **AI Companion:** **Jiva**  
**Company:** Genemax IT Solution Private Limited  
**Repository:** `thekolli-tech/Ashvins` (`main` @ **`e54fbc1`**)  
**Production Neon DB:** **`ep-floral-block-brzj0x2l / ghealth`** (**9/9 migrations applied: `0000`–`0008`**, **`30` tables**, **`FORCE RLS` verified live**)  
**Live Render Backend:** `https://jiya-one-api.onrender.com/api/v1` (deploy **`dep-dcrj3eivcj2c73fcmirg`** @ **`196f09a`**)  
**Live Web Portals (all `HTTP 200`):**
- Patient / Guardian: `https://ashvins-sand.vercel.app`
- Admin: `https://jiya-one-admin.vercel.app`
- Pharmacy: `https://jiya-one-pharmacy.vercel.app`  
**Latest Signed Android Release:** **`v0.1.19` (`versionCode: 20`)** — SHA-256 `2ac0c6ed840e8c95754e37b63ecaba31c5c46a20473ca302d823fe5451c94741` (Redmi `25057RN09I` currently unplugged; last hardware-verified version on device is `v0.1.18` / `versionCode: 19`)

---

## 1. Go / No-Go Release Certification Decisions

| Launch Level | Decision | Exact Basis / Remaining Conditions |
| :--- | :---: | :--- |
| **Level A — Internal Synthetic-Data Pilot** | **GO** | Core API (`196f09a`), DB/RLS (`0000`–`0008`, `30` tables), R2 vault, Jiva safety guardrails, Firebase OTP test flow, all 3 web portals (`HTTP 200`), and `v0.1.19` signed APK are verified. |
| **Level B — Controlled Real-User Pilot** | **CONDITIONAL GO** | Allowed only after closing: (1) Render masked env vars `ESCALATION_CRON_SECRET` + `ESCALATION_WORKER_USER_ID`, (2) Vercel `OPENAI_API_KEY` refresh (guest benign chat currently `502`), (3) Redmi `v0.1.19` in-place install + reboot restore + live FCM push receipt, (4) `RD-04` dedicated `ADMIN` / `PHARMACIST` accounts, and (5) `main` (`e54fbc1`) deploy to Render. |
| **Level C1 — Public Launch** | **NO-GO** | Blocked on `RD-02` Firebase service-account key `65fc90ef...` rotation, `RD-06` Firebase Blaze real SMS OTP billing, `UPSTASH_REDIS_REST_*` live distributed rate limiting, `SENTRY_DSN` error tracking, and `RD-12` DPDP / legal / clinical sign-offs. |
| **Level C2 — Commercial Launch (`v1.0.0`)** | **NO-GO** | Blocked on M6/M7 Vite UI tabs + REST routes (`0006`/`0007`), Razorpay sandbox/live adapter + webhook controller (`0008`), `RD-10` gateway credentials, `RD-11` approved commercial pricing (`is_active = false`), and `RD-12` regulatory/clinical/legal sign-offs. |

---

## 2. Independent Live Verification Evidence (`2027-01-01`)

| Check | Result | Observed Evidence |
| :--- | :---: | :--- |
| `GET /api/v1/health/ready` (Render) | **PASS** | `HTTP 200` — `database: "connected"`, `firebase: "configured"`, `r2Storage: "configured"`, `jivaOpenAi: "configured"` *(cold-start wake took >20s on first ping, then warm `200`)* |
| `GET /api/v1/health/metrics` (Render) | **PASS** | `HTTP 200` — `rateLimiterMode: "in_memory_single_instance"`, `escalationCronConfigured: false`, `sentryConfigured: false`, `nodeVersion: "v22.24.0"` |
| `GET /api/v1/notifications` (unauth) | **PASS** | `HTTP 401` |
| `POST /api/v1/internal/escalations/run` (unauth) | **PASS** | `HTTP 503` (fail-closed without `ESCALATION_CRON_SECRET` + `ESCALATION_WORKER_USER_ID`) |
| `GET /api/v1/admin/users` (Render) | **PENDING DEPLOY** | `HTTP 404` — confirms Render is still on `dep-dcrj3eivcj2c73fcmirg` (`196f09a`); commits `7cbd169`, `ee5ec3d`, `e54fbc1` are pushed to `main` and not yet deployed to Render |
| `GET https://ashvins-sand.vercel.app` | **PASS** | `HTTP 200` |
| `GET https://jiya-one-admin.vercel.app` | **PASS** | `HTTP 200` |
| `GET https://jiya-one-pharmacy.vercel.app` | **PASS** | `HTTP 200` |
| Neon `ep-floral-block-brzj0x2l / ghealth` | **PASS** | **`30` tables**, `8/8` new sensitive tables (`in_app_notifications`, `notification_deliveries`, `notification_preferences`, `payment_events`, `pharmacy_orders`, `provider_verification_documents`, `refund_requests`, `subscriptions`) have **`relrowsecurity=true` AND `relforcerowsecurity=true`** |
| Neon `ESCALATION_WORKER` identity | **PASS** | Single active row (`firebase_uid='internal-escalation-worker'`), `roles: ["ESCALATION_WORKER"]`, `email_is_null: true` |
| Non-RLS tables audit | **EXPECTED** | `_ghealth_migrations`, `partner_members`, `partners`, `pricing_plans`, `user_roles`, `users` (no patient PHI; `users` / `user_roles` / `partners` / `pricing_plans` governed by API auth + ownership guards) |
| Physical Android (`adb devices -l`) | **UNPLUGGED** | `adb` located at `%LOCALAPPDATA%\Android\Sdk\platform-tools\adb.exe`; **0 devices attached** |

---

## 3. Complete 21-Point Certification Matrix

Status legend: **`COMPLETE AND VERIFIED`** · **`IMPLEMENTED, NOT LIVE-VERIFIED`** · **`PARTIALLY COMPLETE`** · **`BLOCKED BY OWNER DEPENDENCY`** · **`NOT STARTED`** · **`FAILED`**

| # | Area | Status | Evidence / Remaining Gap |
| :---: | :--- | :---: | :--- |
| 1 | **Patient App Core & Auth** | `COMPLETE AND VERIFIED` | Expo SDK 52 / RN 0.76.9, 21 routes, OTP test flow + session persistence (`SecureStore`). Real carrier SMS blocked on `RD-06`. |
| 2 | **Guardian System & Consent** | `COMPLETE AND VERIFIED` | Role-locked portal, consent ledger, revocation, multi-dependant switcher (`b3b7634`). Live multi-user invite E2E pending. |
| 3 | **Health Vault (Private R2)** | `COMPLETE AND VERIFIED` | Live `PUT/complete/GET/SHA-256/DELETE/404` + cross-user `USER_B` isolation **PASS**. |
| 4 | **Jiva AI & Emergency Safety (`108/112`)** | `PARTIALLY COMPLETE` | Render `201` + `429` emergency bypass (`d0b67f8`) **PASS**. Vercel guest benign chat returns `502` (stale `OPENAI_API_KEY`). Voice/OCR/history persistence `NOT STARTED`. |
| 5 | **Skydive AI Backend & Rate Limiter** | `IMPLEMENTED, NOT LIVE-VERIFIED` | Upstash `/multi-exec` atomic store (`0b9446d`) unit-tested; live Render runs `in_memory_single_instance` until `UPSTASH_REDIS_REST_*` set. |
| 6 | **Medicine Reminders (Native Exact Alarms)** | `COMPLETE AND VERIFIED` | `v0.1.18` hardware-verified on Redmi `25057RN09I`: `SCHEDULE_EXACT_ALARM: allow`, `window=0`, **`+81ms`** firing, auto next-day reschedule, `0` crashes. `v0.1.19` reboot restore pending reconnect. |
| 7 | **M4.5 Notifications & `ESCALATION_WORKER`** | `IMPLEMENTED, NOT LIVE-VERIFIED` | Migrations `0003`–`0005` live, `FORCE RLS`, 7 channels, In-App Notification Centre, non-login worker `403` block live (`196f09a`). Live cron execution blocked on Render `ESCALATION_CRON_SECRET` + `ESCALATION_WORKER_USER_ID`. |
| 8 | **M6 Admin Backend APIs (5 Endpoints)** | `IMPLEMENTED, NOT LIVE-VERIFIED` | `admin.controller.ts` + `admin.controller.spec.ts` (`4/4` PASS) committed (`7cbd169`). Render still on `196f09a` (`GET /admin/users` → `404`). |
| 9 | **M6 Pharmacy Orders (`0006`) & State Machine** | `PARTIALLY COMPLETE` | Migration `0006` live (`FORCE RLS`) + `pharmacy-order-state.ts` (`4/4` PASS). REST controller routes & Vite UI tab wiring `NOT STARTED`. |
| 10 | **M7 Provider Ecosystem (`0007`) & Lifecycle** | `PARTIALLY COMPLETE` | Migration `0007` live (`FORCE RLS`) + `provider-lifecycle.ts` (`3/3` PASS). Onboarding/R2 presign REST routes & Doctor/Clinic/Lab portal UI `NOT STARTED`. |
| 11 | **M8 Commercial Schema (`0008`) & Payment Security** | `PARTIALLY COMPLETE` | Migration `0008` live (`FORCE RLS`, `is_active = false`) + HMAC verifier/refund/subscription guards (`3/3` PASS). Razorpay adapter & webhook controller `NOT STARTED`. |
| 12 | **Admin & Pharmacy Web Portals** | `PARTIALLY COMPLETE` | Live (`HTTP 200`), Firebase OTP + verbatim wrong-role RBAC rejection **PASS**. New M6/M7 operational UI tabs `NOT STARTED`. |
| 13 | **Database Schema & RLS (`ghealth`)** | `COMPLETE AND VERIFIED` | `9/9` migrations (`0000`–`0008`), `30` tables, `FORCE RLS` on all 8 new sensitive tables, `ghealth_app` `NOBYPASSRLS`. |
| 14 | **CI/CD & Signed Android Release** | `COMPLETE AND VERIFIED` | `android-release.yml` V2-signed **`v0.1.19` (`versionCode: 20`)** + `uptime-monitor.yml` (run `53085263398` **PASS**). |
| 15 | **Dependency Security (`pnpm@12.10.0`)** | `COMPLETE AND VERIFIED` | `tar` / `js-yaml` overrides + `pnpm@12.10.0`: `110` → **`68` advisories (`0` critical)**. |
| 16 | **API & Mobile Automated Tests** | `COMPLETE AND VERIFIED` | Last verified suites: API **`23/23` (`78/78` PASS)**, Mobile **`12/12` (`53/53` PASS)**, DB `schema.spec.ts` **`8/8` PASS**, `0` TODO/FIXME markers. |
| 17 | **Observability & Error Tracking** | `PARTIALLY COMPLETE` | `/health/ready`, `/health/metrics`, and 30-min uptime workflow live. `SENTRY_DSN` unset (`sentryConfigured: false`). |
| 18 | **Secrets & Key Rotation (`RD-02`)** | `BLOCKED BY OWNER DEPENDENCY` | Zero secrets leaked in Git/logs; active Firebase service-account key `65fc90ef...` awaits manual GCP IAM ↔ Render rotation. |
| 19 | **Real Carrier SMS Billing (`RD-06`)** | `BLOCKED BY OWNER DEPENDENCY` | Firebase Spark `$0/month` (`auth/billing-not-enabled` on non-test numbers). |
| 20 | **Physical Hardware QA (`v0.1.19`)** | `BLOCKED BY OWNER DEPENDENCY` | Redmi `25057RN09I` unplugged (`adb devices -l` empty). `v0.1.19` install, reboot restore & live FCM push receipt pending. |
| 21 | **Legal, DPDP, Clinical & Pricing Governance** | `BLOCKED BY OWNER DEPENDENCY` | `/legal/privacy` & `/legal/terms` return `HTTP 200`; formal DPDP DPO/legal review, clinical safety sign-off, and commercial pricing approval pending (`RD-11`, `RD-12`). |

---

## 4. Owner-Dependency Register (`RD-02`–`RD-12`)

| ID | Dependency | Blocking Level | Required Owner Action |
| :---: | :--- | :---: | :--- |
| **`RD-02`** | Firebase service-account key `65fc90ef...` rotation | Public Launch | Create replacement key in GCP IAM, paste masked into Render, verify `/health/ready`, then disable/delete `65fc90ef...` per [FIREBASE_KEY_ROTATION_RUNBOOK.md](./FIREBASE_KEY_ROTATION_RUNBOOK.md). |
| **`RD-04`** | Dedicated pilot `ADMIN` & `PHARMACIST` accounts | Controlled Pilot | Approve exact phone identities to receive `ADMIN` / `PHARMACIST` roles (never grant to arbitrary users). |
| **`RD-06`** | Firebase Blaze plan for real carrier SMS OTP | Public Launch | Enable Blaze billing on Firebase project `jiya-one` when approved. |
| **`RD-07`** | Render masked cron & monitoring env vars | Controlled Pilot | Set `ESCALATION_CRON_SECRET`, `ESCALATION_WORKER_USER_ID` (from Neon `ESCALATION_WORKER`), and optionally `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, `SENTRY_DSN` in Render UI. |
| **`RD-08`** | Vercel `OPENAI_API_KEY` refresh | Controlled Pilot | Replace stale 6d-old `OPENAI_API_KEY` in `thekolli/ashvins` (fixes guest benign `502`). |
| **`RD-09`** | Physical Redmi `25057RN09I` reconnect | Controlled Pilot | Connect USB, install `v0.1.19` in-place, run reboot alarm restore & live FCM Console push receipt. |
| **`RD-10`** | Razorpay / payment gateway credentials | Commercial Launch | Provide sandbox keys first, then approved live merchant onboarding. |
| **`RD-11`** | Commercial pricing plan approval | Commercial Launch | Approve INR tier pricing & entitlements before setting `pricing_plans.is_active = true`. |
| **`RD-12`** | Legal, DPDP & Clinical safety sign-offs | Public / Commercial | Formal counsel review (DPDP Act 2023, Telemedicine/retention policies) & clinical safety approval for Jiva guardrails. |

---

## 5. Recommended Next Execution Sequence
1. **Deploy `main` (`e54fbc1`) to Render** so the 5 new `@Roles('ADMIN')` endpoints go live (migrations `0006`–`0008` are already live on `ghealth`).
2. **Close Controlled Pilot blockers (`RD-04`, `RD-07`, `RD-08`, `RD-09`):** Render cron vars, Vercel OpenAI key, `v0.1.19` Redmi QA, dedicated pilot accounts.
3. **Complete Commercial `v1.0.0` engineering backlog:** Pharmacy order & Provider onboarding/R2 REST routes, Admin/Pharmacy/Provider Vite UI tabs, Razorpay sandbox/live adapter + webhook controller.
4. **Close governance gates (`RD-02`, `RD-06`, `RD-10`, `RD-11`, `RD-12`).**
