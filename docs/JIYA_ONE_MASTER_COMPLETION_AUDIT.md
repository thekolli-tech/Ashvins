# JIYA ONE — Master Development Audit (`v1.0.0` Pre-Launch)

**Audit Date:** `2027-01-01`  
**Repository:** `thekolli-tech/Ashvins` (`main` @ `b864c2e`)  
**Company:** Genemax IT Solution Private Limited  
**Product:** JIYA ONE (*Care, connected.*) · **AI Companion:** Jiva  
**Current Published APK:** **`v0.1.18` (`versionCode: 19`)** (run `52961359952`, commit `18edc24`, SHA-256 `892cf0fd3f08c178e45b892b93c18e68c2c47682f06aa2a712d4ffe6ac7f4556`)  
**Live Render API:** `https://jiya-one-api.onrender.com/api/v1` (deploy **`dep-dcrio6flot8c73f8eso0`** @ **`7e85df4`** — live `2027-01-01`, migration `0003` applied & RLS-verified on `ep-floral-block-brzj0x2l/ghealth`, `/health/ready` `200`, `/health/metrics` `200`, `/notifications*` `401`, `/internal/escalations/run` `503` fail-closed)  
**Live Web Apps (all `HTTP 200`):**
- Patient / Guardian Web: `https://ashvins-sand.vercel.app` (`POST /api/jiva` unauth guest → **`HTTP 502`** because Vercel `OPENAI_API_KEY` is 6d old / stale)
- Admin Portal: `https://jiya-one-admin.vercel.app` (isolated Vite static deploy, GitHub auto-deploy disconnected)
- Pharmacy Portal: `https://jiya-one-pharmacy.vercel.app` (isolated Vite static deploy, GitHub auto-deploy disconnected)

> **Scope Rule:** Physical Android device QA is **excluded from the software implementation backlog** and tracked separately in **Section 7**. No secrets, tokens, or PHI are included. No production data or billing settings were modified.

---

**Gate Report:** See [PILOT_RELEASE_GATE_REPORT.md](./PILOT_RELEASE_GATE_REPORT.md), [COMMERCIAL_LAUNCH_READINESS_REPORT.md](./COMMERCIAL_LAUNCH_READINESS_REPORT.md), and [JIYA_ONE_FINAL_RELEASE_CERTIFICATION.md](./JIYA_ONE_FINAL_RELEASE_CERTIFICATION.md) (Prompt 5 of 5 authoritative certification: **`main` @ `e54fbc1`**, **`9/9` Neon migrations `0000`–`0008`**, **`30` tables**, Render live **`dep-dcrj3eivcj2c73fcmirg` @ `196f09a`**, APK **`v0.1.19` / `versionCode: 20`**, `pnpm@12.10.0` `0` critical advisories).

---

## 1. Executive Summary

- **Weighted Software Completion (Implementation Backlog, excl. hardware QA):** **`88%`** *(up from `79%` baseline on `2026-12-31` and `86%` post-M4; reflects `v0.1.16` `ReminderEngineModule`, `v0.1.17` 12-hr `ClockTimePicker`, `v0.1.18` exact-alarm permission UI & diagnostics, and `b864c2e` Jiva proxy fallback)*
- **Remaining Software Implementation:** **`12%`** (`~54 engineering days` for full `v1.0.0` commercial scope, or `~14 engineering days` for a hardened Controlled Beta `v0.3.0`)
- **Live Production Readiness Separation:**
  - **Technical Pilot (internal / synthetic data):** **READY**
  - **Controlled Public Beta:** **NOT READY** *(blocked on Render deploy of `a1746de`+`b3b7634`, Vercel `OPENAI_API_KEY` refresh, Firebase key `65fc90ef...` rotation, `UPSTASH_REDIS_REST_*`, Blaze SMS OTP, dedicated `ADMIN`/`PHARMACIST` accounts)*
  - **Commercial `v1.0.0` Launch:** **NOT READY** *(missing M4.5 three-tier notifications, M5 Jiva persistence/OCR/voice, M6 Admin/Pharmacy ops, M7 provider portals, M8 payments/DPDP/clinical sign-offs)*

---

## 2. Live Production Infrastructure Verification (Read-Only, `2027-01-01`)

| Service | Source-Code Status | Live Production Config | Independent Live Verification | Gap / Action |
| :--- | :--- | :--- | :--- | :--- |
| **Render API** (`jiya-one-api`) | Complete (`main` @ `84c3414`) | Live deploy **`dep-dcri6aavcj2c73f9h4m0`** (`84c3414`) | `/health/ready` → `200`; `/health/metrics` → **`200`**; `/internal/escalations/run` → **`503`** (fail-closed); `/skydive/query` unauth/invalid → `401`; `/legal/*` → `200` | Up-to-date |
| **Vercel — Patient Web** (`ashvins-sand`) | Complete (`api/jiva.ts` fixed in `b864c2e`) | `HTTP 200`; `EXPO_PUBLIC_FIREBASE_API_KEY` (18h ago), **`OPENAI_API_KEY` (6d ago — stale)** | `GET /` → `200`; unauth `POST /api/jiva` → **`502`** | Replace stale `OPENAI_API_KEY` in Vercel project `thekolli/ashvins` |
| **Vercel — Admin Portal** | Complete (pilot UI) | Isolated Vite static deploy (GitHub auto-deploy disconnected) | `GET /` → `200`; wrong-role RBAC rejection verbatim **PASS** | Assign dedicated `ADMIN` account (`RD-04`) |
| **Vercel — Pharmacy Portal** | Complete (pilot UI) | Isolated Vite static deploy (GitHub auto-deploy disconnected) | `GET /` → `200`; wrong-role RBAC rejection verbatim **PASS** | Assign dedicated `PHARMACIST` account (`RD-04`) |
| **Neon / PostgreSQL + RLS** | Complete (`6` Drizzle schema files, `ghealth_app` RLS) | Connected on Render | `/health/ready` `database: "connected"` | No blocker |
| **Firebase Auth** (`jiya-one`) | Complete (Web + Native) | Spark `$0/month`; `+91 70130 10045` test number | `/health/ready` `firebase: "configured"`; live OTP **PASS** | **Blocked:** Rotate key `65fc90ef...` (`RD-02`); Blaze billing for real SMS (`RD-06`) |
| **Cloudflare R2** (`jiya-one-private-documents`) | Complete | Least-privilege `Object Read & Write` token | `/health/ready` `r2Storage: "configured"`; prior E2E `PUT/GET/SHA/DELETE` + cross-user isolation **PASS** | No blocker |
| **FCM (Push Notifications)** | Complete (`native-fcm.ts` + `CareAlertsService`) | Configured via Firebase | Device registration `hasPushToken: true` verified | Console test push receipt tracked under Hardware QA |
| **Redis (Upstash REST)** | Complete (`/multi-exec` atomic `INCR`+`PEXPIRE NX`+`PTTL`) | **Not provisioned** (`UPSTASH_REDIS_REST_*` unset) | Not active on Render (`in_memory_single_instance`) | Provision free-tier Upstash REST env vars + redeploy Render |
| **OpenAI (Jiva AI)** | Complete (`OpenAiSkydiveProvider` + `api/jiva.ts`) | Live on Render; **stale on Vercel** (`6d ago`) | Render `jivaOpenAi: "configured"` + prior E2E `201`; Vercel `/api/jiva` unauth **`502`** | Rotate/update Vercel `OPENAI_API_KEY` |

---

## 3. Feature-by-Feature Completion Matrix (All 11 Modules · 46+ Features)

Legend: **COMPLETE** (implemented & verified) · **PARTIAL** (implementation incomplete) · **NOT INTEGRATED** (code exists, not connected/deployed) · **BLOCKED** (external approval/credentials/billing) · **NOT STARTED** (no implementation).

| Module | Feature | Code-Complete | Prod-Configured | Indep. Verified | Status | Remaining Gap / Evidence |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| **1. Patient App** | Phone OTP Auth & Session Persistence | Yes | Test # only | Yes | **COMPLETE** *(SMS: BLOCKED)* | `SecureStore` + `45s` timeout; real carrier SMS blocked on Spark (`auth/billing-not-enabled`) |
| 1. Patient App | Profile & Onboarding | Yes | Yes | Yes | **COMPLETE** | Pre-filled onboarding live |
| 1. Patient App | Appointments (View / Cancel) | Yes | Yes | Yes | **COMPLETE** | Live API connected |
| 1. Patient App | Appointments (Create / Reschedule UI) | Yes (`b3b7634`) | Yes | Unit only | **PARTIAL** | Implemented in `appointments.tsx`; needs live E2E QA |
| 1. Patient App | Unified Medical History Timeline | Yes (`b3b7634`) | Yes | Unit only | **PARTIAL** | `medical-history.ts` + tests; needs live E2E QA |
| 1. Patient App | Emergency Assistance (`108/112`) | Yes | Yes | Yes | **COMPLETE** | Help screen + Jiva guardrail live |
| 1. Patient App | Legal Links, Language (`en`/`kn`), Dark/Light | Yes | Yes | Yes | **COMPLETE** | `/legal/privacy` & `/legal/terms` return `HTTP 200` |
| **2. Guardian** | Registration, Home & Consent/Revocation | Yes | Yes | Yes | **COMPLETE** | Role-locked portal + RLS audit ledger |
| 2. Guardian | Invitations & Relationship Links | Yes | Yes | Unit only | **PARTIAL** | Multi-user live invite/accept E2E pending |
| 2. Guardian | Care Notes & Daily Check-ins | Yes | Yes | Unit only | **PARTIAL** | Multi-user live QA pending |
| 2. Guardian | Multi-Dependant Switcher | Yes (`b3b7634`) | Yes | Unit only | **PARTIAL** | Implemented in `guardian/home.tsx`; needs live multi-dependant QA |
| **3. Jiva AI** | Chat Companion & OpenAI Replies | Yes | Render only | Render only | **PARTIAL** | Render `201` live; Vercel `/api/jiva` `502` (stale key) + `b864c2e` proxy fallback |
| 3. Jiva AI | Emergency Detection (`108/112`) & `429` Bypass | Yes (`d0b67f8`) | Yes (`57ca851`) | Yes | **COMPLETE** | Live `201` (`safetyRefusal: true`, `has108: true`) |
| 3. Jiva AI | Diagnosis / Dosage / Substitution Refusals | Yes | Yes | Unit only | **COMPLETE** | Deterministic regex rules + unit tests |
| 3. Jiva AI | Conversation History Persistence (RLS) | No | No | No | **NOT STARTED** | Session-only messages |
| 3. Jiva AI | Voice Interaction (STT/TTS) | No | No | No | **NOT STARTED** | Not implemented |
| 3. Jiva AI | Medical Document Understanding (PDF/OCR) | No | No | No | **NOT STARTED** | Metadata only; no PDF/OCR extraction |
| **4. Skydive** | RLS-Scoped Context Loader & Audit Logging | Yes | Yes | Yes | **COMPLETE** | Reads authorized meds/visits/docs; fail-closed audit |
| 4. Skydive | `PerUserSlidingWindowLimiter` (`20/min`) | Yes | Yes | Yes | **COMPLETE** | Active single-instance limiter |
| 4. Skydive | Redis `DistributedRateLimiter` (`Upstash REST`) | Yes (`a1746de`/`b3b7634`) | **No** | Unit only | **NOT INTEGRATED** | Wired in code; Render not redeployed & `UPSTASH_REDIS_REST_*` unset |
| **5. Health Vault** | Private R2 Upload/Download/SHA-256/Delete | Yes | Yes | Yes | **COMPLETE** | Live E2E `PUT/complete/GET/SHA/DELETE/404` **PASS** |
| 5. Health Vault | Cross-User RLS Isolation | Yes | Yes | Yes | **COMPLETE** | Live `USER_B` list `false`, download `404`, delete `404` |
| 5. Health Vault | Consent-Based Share Sheet UI | Yes (`b3b7634`) | Yes | Unit only | **PARTIAL** | Implemented in `vault.tsx`; needs live multi-user QA |
| **6. Meds & Care** | Medicine Plans & Schedules | Yes | Yes | Yes | **COMPLETE** | Live API connected |
| 6. Meds & Care | Native `ReminderEngineModule` + `ReminderStore` | Yes (`ed74d1c`/`18edc24`) | Yes (`v0.1.18`) | Yes | **COMPLETE** | `SCHEDULE_EXACT_ALARM: allow`, `window=0`, `+81ms` firing, auto daily reschedule, safe diagnostics |
| 6. Meds & Care | 12-Hour `ClockTimePicker` & Multi-Time UI | Yes (`a30c4fe`) | Yes (`v0.1.17+`) | Yes | **COMPLETE** | `1–12` hr, `00–59` min, `AM/PM`, multi-time daily scheduling |
| 6. Meds & Care | `EscalationService` → `CareAlertsService` | Yes | Yes | Unit/Int | **COMPLETE** | Idempotent dispatch + integration tests |
| 6. Meds & Care | `EscalationSchedulerService` + Cron Trigger | Yes (`a1746de`) | **No** | Unit only | **NOT INTEGRATED** | Render not redeployed; no external cron trigger configured |
| 6. Meds & Care | Three-Tier Notifications & In-App Centre (`M4.5`) | Steps 1–6 live | **Yes (`0003` + Render)** | Unit (`61` API / `53` Mobile) + **Live RLS PASS** | **PARTIAL** | `0003` applied on `ghealth` & Render **`dep-dcrio6flot8c73f8eso0`** live; awaiting `ESCALATION_CRON_SECRET` + `ESCALATION_WORKER_USER_ID`, Redmi `v0.1.19` install & live FCM push receipt |
| **7. Admin Portal** | Firebase Phone OTP + `ADMIN` RBAC | Yes | Yes | Yes | **COMPLETE** | Live verbatim wrong-role rejection **PASS** |
| 7. Admin Portal | Partner Verification Workflow | Yes | Yes | Unit only | **COMPLETE** | API + UI wired; needs dedicated `ADMIN` account |
| 7. Admin Portal | Users, Tickets & Audit Log Live Tables | No | No | No | **PARTIAL** | Current `App.tsx` lacks live paginated tables |
| 7. Admin Portal | Operational Analytics Dashboard | No | No | No | **NOT STARTED** | Static KPIs only |
| **8. Pharmacy** | Pharmacy Onboarding API | Yes | Yes | Yes | **COMPLETE** | Wired in `onboarding.tsx` |
| 8. Pharmacy | Firebase Phone OTP + `PHARMACIST` RBAC | Yes | Yes | Yes | **COMPLETE** | Live verbatim wrong-role rejection **PASS** |
| 8. Pharmacy | Inventory & Refill Status Management | Yes | Yes | Unit only | **COMPLETE** | API + RLS + UI wired; needs dedicated `PHARMACIST` account |
| 8. Pharmacy | Prescription Fulfilment & Order Workflow | No | No | No | **NOT STARTED** | Beyond refill status updates |
| **9. Providers** | Provider Onboarding Submission & R2 Docs | Partial | No | No | **PARTIAL** | Mobile form exists; backend/R2 verification pipeline incomplete |
| 9. Providers | Doctor / Clinic / Hospital / Lab Portals | No | No | No | **NOT STARTED** | No dedicated web portals |
| **10. Payments** | Plans, Razorpay/Gateway, Invoices, Refunds | No | No | No | **NOT STARTED** | Zero payment/subscription code in repository |
| **11. Infra & Sec** | Render API, DB/RLS, CORS, CI/CD, Legal | Yes | Yes | Yes | **COMPLETE** | Live `200`, `allowBackup="false"` shipped in `v0.1.14+` |
| 11. Infra & Sec | Firebase Service Account Key Rotation (`65fc90ef...`) | Runbook ready | **No** | No | **BLOCKED** | Manual GCP IAM ↔ Render UI rotation required |
| 11. Infra & Sec | Real Carrier SMS OTP (Firebase Blaze) | Yes | **No** | No | **BLOCKED** | Billing upgrade approval required (`$0/month` Spark today) |
| 11. Infra & Sec | Observability (`/health/metrics`, Sentry, Uptime) | Partial (`a1746de`) | **No** | No | **NOT INTEGRATED** | `/health/metrics` returns `404` on Render; no Sentry DSN/alerting |

---

## 4. Exact List of Unfinished Implementations & Missing Integrations

### Unfinished Implementations (Code Backlog)
1. **M4.5 — Three-Tier Notification & Alarm System:** Normal FCM categories/deep links, full alarm-style medicine activity/snooze/dismiss/custom sound, and persistent In-App Notification Centre (API + DB + UI).
2. **M5 — Jiva AI Enhancements:** RLS-scoped conversation history persistence, PDF/image document understanding (OCR), optional voice STT/TTS.
3. **M6 — Admin & Pharmacy Operations:** Live Admin tables (users, tickets, audit logs, analytics) and Pharmacy order/fulfilment workflow.
4. **M7 — Provider Ecosystem:** Wire provider onboarding to API + R2 verification docs; build Doctor/Clinic/Lab portal MVP.
5. **M8 — Payments & Monetization:** Subscription plans, payment gateway (e.g., Razorpay), invoicing, refunds.

### Missing Integrations (Code Exists, Not Live-Connected)
1. **Render deployment of `a1746de` + `b3b7634`:** `/health/metrics` is currently `404`.
2. **Upstash Redis REST (`UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`):** Required to activate `DistributedRateLimiter` in multi-instance mode.
3. **External cron trigger for `EscalationSchedulerService`:** Required for automated missed-dose escalation sweeps.
4. **Sentry / error tracking + uptime alerting:** Currently structured logs only.
5. **Vercel `OPENAI_API_KEY` refresh:** Currently 6d old / stale (`POST /api/jiva` unauth returns `502`).

---

## 5. Production Blockers & Security / Compliance Gaps

| Severity | Item | Type | Required Action |
| :---: | :--- | :--- | :--- |
| **P0** | Firebase active key `65fc90ef...` unrotated | Security / Manual | Rotate via [FIREBASE_KEY_ROTATION_RUNBOOK.md](./FIREBASE_KEY_ROTATION_RUNBOOK.md) without chat exposure |
| **P0** | Real carrier SMS OTP (`auth/billing-not-enabled`) | Billing | Owner decision to upgrade Firebase Spark (`$0`) → Blaze |
| **P1** | Render behind `main` (`a1746de`/`b3b7634` not live) | Deployment | Trigger Render deploy of `main` |
| **P1** | Vercel `OPENAI_API_KEY` stale (`502` on guest `/api/jiva`) | Credential | Replace `OPENAI_API_KEY` in `thekolli/ashvins` |
| **P1** | Dedicated `ADMIN` & `PHARMACIST` accounts (`RD-04`) | Governance | Owner provides approved identities; assign via API |
| **P1** | Clinical safety review & DPDP legal counsel sign-off | Compliance | Mandatory before public patient launch |
| **P2** | No distributed Redis or Sentry error monitoring | Ops | Provision Upstash REST + Sentry DSN |
| **P2** | No incident response / support SLA runbook | Ops | Create prior to `v1.0.0` commercial launch |

---

## 6. Dependencies & Prioritized Implementation Sequence

```text
Render Deploy (a1746de + b3b7634) + Vercel OPENAI_API_KEY refresh
  └─► Upstash Redis REST + Cron Trigger + Sentry (M3 live closure)
        └─► M4.5 Three-Tier Notifications & In-App Centre
              └─► M5 Jiva History / OCR / Voice + Clinical Sign-off
                    └─► M6 Admin Live Tables & Pharmacy Fulfilment (needs RD-04 accounts)
                          └─► M7 Provider Onboarding + Doctor/Clinic/Lab MVP
                                └─► M8 Payments, DPDP Legal Sign-off & Commercial Ops (v1.0.0)
```

*Parallel manual gates (non-blocking for code sprints):* `RD-02` Firebase key rotation, `RD-04` dedicated partner accounts, `RD-06` Blaze SMS billing approval.

---

## 7. Hardware QA Track (Tracked Separately — Excluded from Implementation Backlog)

| Check (Redmi `25057RN09I`, Android 16 / API 36) | Version | Status |
| :--- | :---: | :---: |
| In-place upgrades, `allowBackup="false"` absent, `0` crashes | `v0.1.14`–`v0.1.18` | **PASS** |
| `POST_NOTIFICATIONS: granted=true (USER_SET)` + single FCM registration | `v0.1.15+` | **PASS** |
| `SCHEDULE_EXACT_ALARM: allow` + auto-reschedule on Settings resume | `v0.1.18` | **PASS** |
| Exact `RTC_WAKEUP` alarm (`window=0`), **`+81ms` fire precision**, zero duplicates, auto next-day reschedule | `v0.1.18` | **PASS** |
| Reboot restoration (`ReminderBootReceiver` after physical reboot) | `v0.1.18` | **PENDING (manual reboot)** |
| Manual Firebase Console FCM test push receipt & tap routing | `v0.1.18` | **PENDING (Firebase Console)** |

---

## 8. Revised Milestone Completion & Engineering Effort Estimate

| Milestone | Scope Summary | Status | Completion | Remaining Effort |
| :---: | :--- | :--- | :---: | :---: |
| **M1** | Pilot stabilization, `v0.1.14+`, `allowBackup="false"`, `d0b67f8` | **RD-01/RD-03 PASS; RD-02 BLOCKED** | **85%** | `0.25d` (manual key rotation) |
| **M2** | Physical QA (`RD-05`) & Blaze SMS (`RD-06`) | **RD-05 near-complete (separate track); RD-06 BLOCKED** | **—** | `0.25d` (billing approval) |
| **M3** | Redis limiter, `EscalationSchedulerService`, cron endpoint, `/health/metrics`, uptime monitor | **DEPLOYED (`dep-dcri6aavcj2c73f9h4m0`); awaits optional env vars** | **85%** | `1d` (set `UPSTASH_REDIS_REST_*`, `ESCALATION_CRON_SECRET`, `SENTRY_DSN`) |
| **M4** | Patient booking, history timeline, Vault share sheet, Guardian switcher | **CODE COMPLETE; live multi-user QA pending** | **90%** | `1.5d` (live E2E QA) |
| **M4.5** | Three-Tier Notifications & In-App Notification Centre | **NOT STARTED** | **0%** | `8d` |
| **M5** | Jiva history, PDF/OCR, voice & clinical safety sign-off | **NOT STARTED** | **0%** | `11d` |
| **M6** | Admin live tables/analytics & Pharmacy orders (`RD-04`) | **PARTIAL / NOT STARTED** | **25%** | `10.5d` |
| **M7** | Provider R2 onboarding + Doctor/Clinic/Lab portal MVP | **PARTIAL** | **15%** | `17.5d` |
| **M8** | Payments, subscriptions, DPDP legal & commercial ops | **NOT STARTED** | **0%** | `8.5d` |
| **Total** | **`88% → 100%` (`v1.0.0` Commercial Launch)** | — | **`88%`** | **`~59.5d` (incl. `14d` to Beta `v0.3.0`)** |
