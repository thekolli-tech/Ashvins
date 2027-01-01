# JIYA ONE — Commercial Launch Readiness Report (Prompt 1 of 5)

**Final Certification:** See [JIYA_ONE_FINAL_RELEASE_CERTIFICATION.md](./JIYA_ONE_FINAL_RELEASE_CERTIFICATION.md) for the Prompt 5 of 5 21-point matrix, independent live verification (`9/9` migrations `0000`–`0008`, `30` tables, `FORCE RLS`), Owner-Dependency Register (`RD-02`–`RD-12`), and Go/No-Go decisions.

**Report Date:** `2027-01-01`  
**Repository:** `thekolli-tech/Ashvins` (`main` @ `e54fbc1`)  
**Product:** JIYA ONE (*Care, connected.*) · **Company:** Genemax IT Solution Private Limited  
**Live Backend:** `https://jiya-one-api.onrender.com/api/v1` (**`dep-dcrj3eivcj2c73fcmirg`** @ `196f09a` — `7cbd169`/`ee5ec3d`/`e54fbc1` not yet deployed to Render)  
**Production Neon DB:** **`ep-floral-block-brzj0x2l / ghealth`** (**9/9 migrations applied: `0000`–`0008`**, **`30` tables**, **`FORCE RLS` verified live on all 8 new sensitive tables**)  
**Android Release:** **`v0.1.19` (`versionCode: 20`)** — SHA-256 `2ac0c6ed840e8c95754e37b63ecaba31c5c46a20473ca302d823fe5451c94741`

---

## 1. Actual Completed Functionality (Verified Foundation)
- **Backend API (`@g-health/api`, 16 modules):** Identity/Firebase Auth, Users, Patients, Guardians, Consent, Medicines, Appointments, Health Documents (private Cloudflare R2 + SHA-256), Care Alerts, Escalation & Outbox Worker (`ESCALATION_WORKER`), Notification Centre (7 endpoints), Partners (Pharmacy onboarding/stock/refills), Admin (partner verification, audit), Skydive/Jiva AI (OpenAI + `108/112` emergency bypass + Upstash `/multi-exec` limiter), Health (`/ready`, `/metrics`), Legal (`/privacy`, `/terms`).
- **Database (`@g-health/database`):** All 6 migrations (`0000`–`0005`) applied on `ep-floral-block-brzj0x2l / ghealth`. Least-privilege `ghealth_app` (`NOBYPASSRLS`) and dedicated non-login `ESCALATION_WORKER` identity verified live (`WORKER_DENIED_PHI_READS` all `0`).
- **Mobile (`@g-health/mobile`, `v0.1.19`):** Expo SDK 52 / RN 0.76.9, 21 routes incl. M4.5 Notification Centre (`/(patient)/notifications`), native Kotlin exact-alarm engine (`ReminderEngineModule` + `ReminderStore` + `ReminderBootReceiver` — verified `window=0`, **`+81ms`** firing on Redmi `25057RN09I`), 12-hour `ClockTimePicker`, 7 lock-screen-private Android FCM channels, allowlisted deep links, `android:allowBackup="false"`, and in-app APK updater (`JiyaApkUpdater`).
- **Web Portals:** Patient/Guardian (`ashvins-sand.vercel.app`), Admin (`jiya-one-admin.vercel.app`), Pharmacy (`jiya-one-pharmacy.vercel.app`) — all `HTTP 200`, Firebase Phone OTP + verbatim wrong-role RBAC rejections **PASS**.
- **CI/CD & Monitoring:** GitHub Actions signed APK pipeline (`android-release.yml`) + scheduled 30-min uptime monitor (`uptime-monitor.yml`, run `53085263398` **PASS**).

---

## 2. Fixed Technical Foundation Defects (This Sprint)
1. **Native Alarm Engine Gap (`v0.1.16`–`v0.1.18`):** Replaced unbridged `ReminderScheduler.kt` / stub `ReminderBootReceiver.kt` with persistent `ReminderStore`, `ReminderEngineModule`, `ClockTimePicker`, exact-alarm Settings UI, resume rescheduling, and non-PHI diagnostics (`+81ms` verified on Redmi).
2. **Jiva `429` Emergency Bypass (`d0b67f8`) & Vercel `401` Fallback (`b864c2e`):** Urgent `108/112` symptoms bypass quota exhaustion & Redis `503`; authenticated web chat falls back cleanly to Render when Vercel's key returns `401`/`403`.
3. **Redis Atomicity (`0b9446d`):** Upgraded `RedisRestAtomicCounterStore` from `/pipeline` to atomic **`/multi-exec`**.
4. **M4.5 Notifications Foundation & Connected Pipeline (`99f2857` → `da1b12b` → `196f09a`):** Additive migrations `0003`/`0004`/`0005`, unique delivery constraints, optimistic atomic claiming, `NotificationOutboxService`, 7 Notification Centre endpoints, `EscalationWorkerService.runConnectedSweep()`, dedicated non-login `ESCALATION_WORKER` role, and `AuthService` interactive login block (`403 Forbidden`).

---

## 3. Security Findings & Remediation
- **Live RLS Isolation (`ghealth_app`):** **PASS** — `SENSITIVE_TABLES_WITHOUT_RLS: []` across all 24 tables / 49 policies; `USER_B` cross-user reads/updates/deletes return `0` rows.
- **`ESCALATION_WORKER` Least-Privilege:** **PASS** — single non-login row (`system-escalation-worker`), `roles: ["ESCALATION_WORKER"]` only, blocked from interactive login (`403`), zero `SELECT` access to `in_app_notifications`, `audit_events`, `patient_profiles`, `medicine_plans`, `health_documents`, or `appointments`.
- **PostgreSQL `INSERT ... RETURNING` RLS catch:** Fixed in `NotificationOutboxService` (`ESCALATION_WORKER` uses `INSERT ... ON CONFLICT DO NOTHING` without `RETURNING`).
- **Dependency Audit (`pnpm audit --prod --audit-level=high`):** `110` total (`12` low, `35` moderate, `61` high, **`2` critical**). Both critical advisories are **build-time CLI tooling only** (`tar <= 7.5.18` inside `@expo/cli` and `pnpm < 12.10.0`), plus `js-yaml < 4.3.3` inside `@nestjs/swagger` (high) — **zero runtime patient-data exposure**, tracked for safe upgrade in Prompt 2.
- **Open Security Items:** Firebase key `65fc90ef...` manual rotation (`RD-02`).

---

## 4. Automated Test & Build Evidence
- **`@g-health/shared-types`:** `build` **PASS**
- **`@g-health/database`:** `build` **PASS**, `schema.spec.ts` **`8/8` PASS** *(live Neon `0003`/`0004`/`0005` + RLS isolation + worker FK tests all **PASS**)*
- **`@g-health/api`:** `tsc` **PASS**, `eslint` **PASS**, Jest **`19/19` suites, `64/64` tests PASS**, `build` **PASS**
- **`@g-health/mobile`:** `tsc` **PASS**, `eslint` **PASS**, Jest **`12/12` suites, `53/53` tests PASS**
- **Live Render (`dep-dcrj3eivcj2c73fcmirg`):** `/health/ready` `200`, `/health/metrics` `200`, `/notifications*` `401`, `/internal/escalations/run` `503` fail-closed, `/skydive/query` `401`.
- **TODO/FIXME Source Scan:** `0` matches across `apps/` and `packages/`.

---

## 5. Remaining Commercial Work (M6–M8 Backlog for Prompts 2–4)

| Milestone | Scope Remaining | Est. Effort | Prompt Target |
| :--- | :--- | :---: | :---: |
| **Hardening Patch** | **`tar`/`js-yaml` DONE (`110 → 69` advisories)**; `pnpm >= 12.10.0` bump remains | `0.1d` | Prompt 3 |
| **M6 — Admin & Pharmacy Ops** | **Backend LIVE (`0006` + 5 Admin APIs + order state machine, `72/72` tests)**; UI tabs & order routes remain | `3d` | Prompt 3 |
| **M7 — Provider Ecosystem** | Provider onboarding API + R2 verification docs; Doctor/Clinic/Hospital/Lab portal MVP; diagnostic report upload flow | `17.5d` | Prompt 3 |
| **M8 — Payments & Commercial 1.0** | Plans, Razorpay/payment gateway, webhook signature verification, replay protection, subscriptions, refunds, partner commissions, revenue reporting, support SLAs, DPDP legal sign-off | `8.5d+` | Prompt 4 |

---

## 6. Owner-Only Dependencies (Zero-Exposure / Billing / Hardware Boundaries)
1. **Render env vars (masked UI):** `ESCALATION_CRON_SECRET`, `ESCALATION_WORKER_USER_ID`, and optional `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, `SENTRY_DSN`.
2. **Vercel env var:** Replace stale 6d-old `OPENAI_API_KEY` in `thekolli/ashvins` (guest benign chat currently `502`).
3. **Redmi `25057RN09I` reconnect:** Install `v0.1.19` in-place, run reboot restoration & live FCM push receipt.
4. **Governance & Billing:** `RD-02` Firebase key rotation, `RD-04` dedicated `ADMIN`/`PHARMACIST` accounts, `RD-06` Firebase Blaze SMS OTP billing, clinical safety & DPDP legal sign-offs.

---

## 7. Exact Next Actions for Prompt 2
1. Fix the 3 dependency advisories (`pnpm`, `tar`, `js-yaml`) and confirm `pnpm audit --prod --audit-level=critical` reports `0`.
2. Build **M6 Admin Live Operations** (paginated Users, Audit Events, Support Tickets, live KPI analytics wired to real NestJS endpoints with strict `ADMIN` RBAC).
3. Build **M6 Pharmacy Fulfilment & Order Workflows** (prescription-linked orders, status transitions, inventory reservation, idempotent APIs).
4. Add negative authorization & integration tests for every new Admin/Pharmacy endpoint.
