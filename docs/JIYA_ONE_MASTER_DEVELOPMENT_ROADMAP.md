# JIYA ONE — Master Development Roadmap (`79% → 100%`)

**Date:** `2027-01-01`  
**Repository:** `thekolli-tech/Ashvins` (`main` @ `b864c2e`)  
**Workspace:** `C:\Users\ADMIN\Downloads\G-health\`  
**Reference Audit:** [JIYA_ONE_MASTER_COMPLETION_AUDIT.md](./JIYA_ONE_MASTER_COMPLETION_AUDIT.md)  
**Current Published APK:** **`v0.1.18` (`versionCode: 19`)** *(exact-alarm permission UI, safe zero-PHI diagnostics, resume rescheduling, 12-hr `ClockTimePicker`, `android:allowBackup="false"`, run `52961359952`, SHA-256 `892cf0fd3f08c178e45b892b93c18e68c2c47682f06aa2a712d4ffe6ac7f4556`)*  
**Definitive Project Closure:** [JIYA_ONE_FINAL_PROJECT_CLOSURE_REPORT.md](./JIYA_ONE_FINAL_PROJECT_CLOSURE_REPORT.md) (**A. Engineering: COMPLETE** · **B. Controlled Real-User Pilot: CONDITIONAL GO** · **C. Public Commercial Launch: NO-GO**).  
**Controlled Pilot Playbook (Sprint 3):** [JIYA_ONE_CONTROLLED_PILOT_PLAYBOOK.md](./JIYA_ONE_CONTROLLED_PILOT_PLAYBOOK.md) (role matrix, synthetic pilot test plan, SOPs, privacy-minimized metrics, `escalation-cron.yml` validated; **Synthetic Pilot: GO** · **Controlled Real-User Pilot: CONDITIONAL GO** · **Public Commercial Launch: NO-GO**).  
**Android Release:** **`v0.1.20` (`versionCode: 21`)** — `jiya-one-v0.1.20-build21.apk` (`68,547,612` B, SHA-256 **`1549280a1e3b494095ff58f68de1ef4aae21d9bc9a9eb363ca784c564a69bf8f`**, run `53099834450`, clean mandatory `UpdatePrompt.tsx`, `version-manifest.json` verified live).  
**Non-Payment Closure:** [DPDP_AND_CLINICAL_APPROVAL_CHECKLIST.md](./DPDP_AND_CLINICAL_APPROVAL_CHECKLIST.md) + [PRODUCTION_INCIDENT_RUNBOOK.md](./PRODUCTION_INCIDENT_RUNBOOK.md) (safe Neon child-branch restore drill & `RD-07` env spec) + `api/jiva.ts` safe guest `401`/`403` fallback + mandatory clean `UpdatePrompt.tsx` (`c8f4645`).  
**Final Commercial Certification:** [JIYA_ONE_FINAL_COMMERCIAL_LAUNCH_CERTIFICATION.md](./JIYA_ONE_FINAL_COMMERCIAL_LAUNCH_CERTIFICATION.md) (Render **`dep-dcrk3bcs728c73d0akrg`** @ **`f173def`** live; M8 `PaymentsModule` + `RazorpaySandboxAdapter` live in fail-closed sandbox mode; API **`26/26` (`90/90`)**, Mobile **`12/12` (`53/53`)**, **`0` critical advisories**; Internal Pilot **GO** / Controlled Pilot **CONDITIONAL GO** / Public & Commercial **NO-GO**).  
**Frontend & E2E Report:** [JIYA_ONE_FRONTEND_DEPLOYMENT_AND_E2E_REPORT.md](./JIYA_ONE_FRONTEND_DEPLOYMENT_AND_E2E_REPORT.md) (Admin **`dpl_CDGdVMrVT7dkV2e9tWKcbZ6FS46E`** & Pharmacy+Provider **`dpl_8pAgsn27D33swp62nv7XKL5Fwpem`** live on Vercel with Firebase config verified; `12/12` negative-auth checks `401`; live authenticated E2E blocked on `RD-04`).  
**Engineering Closure:** [JIYA_ONE_ENGINEERING_CLOSURE_REPORT.md](./JIYA_ONE_ENGINEERING_CLOSURE_REPORT.md) (Render **`dep-dcrji2vb9u1s73ao5qeg`** @ **`89fdf23`** live; M6 Admin/Pharmacy Orders & M7 Provider R2 APIs + portal UI code complete; API **`25/25` (`86/86`)**, Mobile **`12/12` (`53/53`)**).  
**Final Certification:** [JIYA_ONE_FINAL_RELEASE_CERTIFICATION.md](./JIYA_ONE_FINAL_RELEASE_CERTIFICATION.md) (`main` @ `e54fbc1`, `9/9` migrations `0000`–`0008` live on `ghealth`, Render `dep-dcrj3eivcj2c73fcmirg` @ `196f09a`, `v0.1.19` signed APK, Internal Pilot **GO** / Controlled Pilot **CONDITIONAL GO** / Public & Commercial **NO-GO**).  
**Release Gate:** [PILOT_RELEASE_GATE_REPORT.md](./PILOT_RELEASE_GATE_REPORT.md) · **Commercial Report:** [COMMERCIAL_LAUNCH_READINESS_REPORT.md](./COMMERCIAL_LAUNCH_READINESS_REPORT.md)  
**Current Completion:** **`88%` weighted software development completion** *(excl. physical Android QA, tracked separately; baseline `79%` + M1 `RD-01`/`RD-03` `+1.5%` + M3 code `+2.5%` + M4 `RD-09` `+3.0%` + `v0.1.16`–`v0.1.18` native alarm engine, 12-hr picker, exact-alarm UX & `b864c2e` Jiva proxy `+2.0%`; remaining: **`12%`**)*

---

## 1. Executive Summary

JIYA ONE has a verified, production-deployed Phase 1 core: NestJS API (`14` controllers), PostgreSQL + Drizzle + `ghealth_app` RLS, live private Cloudflare R2 Health Vault (`PUT/GET/SHA-256/DELETE` + cross-user isolation **PASS**), live OpenAI Jiva companion with `108/112` emergency guardrails (`d0b67f8` emergency bypass over `429` committed), Firebase Phone Auth across all 3 live web apps (`ashvins-sand`, `jiya-one-admin`, `jiya-one-pharmacy`), and V2 production-signed Android APK `v0.1.13`.

The remaining **`21%`** consists of:
1. **Production hardening & operational wiring** (`d0b67f8` Render deploy, Redis-backed `DistributedRateLimiter`, `v0.1.14` `allowBackup="false"`, Firebase key rotation `65fc90ef...`, Blaze SMS approval).
2. **Deferred hardware & live multi-user QA** (physical Android FCM + reboot exact-alarm rescheduling, guardian invite/accept E2E, dedicated `ADMIN`/`PHARMACIST` accounts).
3. **Incomplete product scope** (appointment booking/rescheduling on mobile, pharmacy orders/fulfilment, provider/hospital/doctor/lab ecosystem, Jiva voice/document understanding/conversation history, observability/monitoring, and payments/subscriptions).

> **Scope Honesty Note:** *Skydive* in this repository is the backend module (`apps/api/src/modules/skydive/`) powering **Jiva AI** with RLS-scoped record context and safety guardrails. Autonomous browser/OS task execution agents are **not** part of the confirmed repository scope and are listed separately as optional future enhancements.

---

## 2. Confirmed Product Scope vs Optional Future Enhancements

- **Confirmed Repository Scope (11 Modules, 46 Features):**
  1. Patient Application (`apps/mobile` + `ashvins-sand.vercel.app`)
  2. Guardian System (`apps/mobile/(guardian)` + `guardians.controller.ts`)
  3. Jiva AI Companion (`skydive.tsx` + `JivaChatWidget.tsx` + `skydive` module)
  4. Skydive AI Backend Module (RLS context loader, `OpenAiSkydiveProvider`, safety classifier, rate limiter)
  5. Health Vault (private Cloudflare R2 + SHA-256 + `vault.tsx`)
  6. Medicine & Care Management (`medicines.controller.ts` + Kotlin `AlarmManager` + FCM + `EscalationService` → `CareAlertsService`)
  7. Admin Portal (`apps/admin` @ `jiya-one-admin.vercel.app`)
  8. Pharmacy Portal (`apps/pharmacy` @ `jiya-one-pharmacy.vercel.app`)
  9. Healthcare Provider Ecosystem (`partners` schema + `onboarding.tsx` provider form)
  10. Business & Monetization *(confirmed gap — `0%`, no code exists)*
  11. Platform Infrastructure, Security & Legal (API, DB/RLS, Redis, Firebase, R2, OpenAI, CI/CD, Legal, Observability)
- **Out of Confirmed Scope (Optional Post-1.0):** Autonomous browser-controlling Skydive agents, insurance claims settlement, ABDM/ABHA exchange, and native iOS release.

---

## 3. Feature-Level Gap Analysis (11 Modules · 46 Features)

| Module | Feature | Status | Missing / Gap | Effort |
| --- | --- | :---: | --- | :---: |
| **1. Patient App** | Registration & Phone OTP Auth | `COMPLETE` | Real SMS blocked on Spark (`auth/billing-not-enabled`) | 0.5d |
| 1. Patient App | Patient Profile & Onboarding | `COMPLETE` | Pre-filled onboarding live | 0d |
| 1. Patient App | Session Persistence & Logout | `COMPLETE` | `SecureStore` + `45s` timeout | 0d |
| 1. Patient App | Appointments (View / Cancel) | `COMPLETE` | Live API connected | 0d |
| 1. Patient App | Appointments (Create / Reschedule UI) | `NOT STARTED` | Mobile booking form not built | 2d |
| 1. Patient App | Medical History Timeline | `PARTIALLY COMPLETE` | Unified cross-record view missing | 2d |
| 1. Patient App | Emergency Assistance (`108/112`) | `COMPLETE` | Help screen + Jiva guardrail live | 0d |
| 1. Patient App | Settings, Language & Legal Links | `COMPLETE` | `en`/`kn`, dark/light, Privacy/Terms live | 0d |
| **2. Guardian** | Guardian Registration & Home | `COMPLETE` | Live role-locked portal | 0d |
| 2. Guardian | Invitations & Relationship Links | `INTEGRATED BUT NOT PRODUCTION VERIFIED` | Live multi-user E2E pending | 1d |
| 2. Guardian | Granular Consent & Revocation | `COMPLETE` | API + RLS + audit ledger | 0d |
| 2. Guardian | Care Notes & Daily Check-ins | `PARTIALLY COMPLETE` | Live multi-user QA pending | 1d |
| 2. Guardian | Multiple Dependants Switcher | `NOT STARTED` | UI switcher for >1 patient | 1.5d |
| **3. Jiva AI** | Chat Companion & OpenAI Replies | `COMPLETE` | Live `201` verified | 0d |
| 3. Jiva AI | Emergency Detection (`108/112`) | `COMPLETE` | Live `201` + `d0b67f8` bypass over `429` | 0.25d |
| 3. Jiva AI | Diagnosis/Dosage/Substitution Refusals | `COMPLETE` | Unit-tested | 0d |
| 3. Jiva AI | Conversation History Persistence | `NOT STARTED` | Messages are session-only | 2d |
| 3. Jiva AI | Voice Interaction (STT/TTS) | `NOT STARTED` | Not implemented | 4d |
| 3. Jiva AI | Medical Document Understanding (OCR/PDF) | `NOT STARTED` | Metadata only; no PDF extraction | 5d |
| **4. Skydive** | RLS-Scoped Context Loader | `COMPLETE` | Reads authorized meds/visits/docs | 0d |
| 4. Skydive | `PerUserSlidingWindowLimiter` (`20/min`) | `COMPLETE` | Single-instance live | 0d |
| 4. Skydive | Redis `DistributedRateLimiter` | `IMPLEMENTED BUT NOT INTEGRATED` | Needs `REDIS_URL` + client wiring | 1.5d |
| 4. Skydive | Audit Logging of AI Queries | `COMPLETE` | Fail-closed audit events | 0d |
| **5. Health Vault** | Private R2 Upload/Download/SHA-256/Delete | `COMPLETE` | Live E2E **PASS** + `vault.tsx` wired | 0d |
| 5. Health Vault | Cross-User RLS Isolation | `COMPLETE` | Live `USER_B` `false`/`404`/`404` **PASS** | 0d |
| 5. Health Vault | Consent-Based Sharing UI | `PARTIALLY COMPLETE` | Backend exists; mobile share sheet pending | 1.5d |
| **6. Meds & Care** | Medicine Plans & Schedules | `COMPLETE` | Live API connected | 0d |
| 6. Meds & Care | Kotlin Exact Alarms & Boot Recovery | `DEFERRED` | Static audit PASS; physical QA deferred | 1d |
| 6. Meds & Care | Native FCM (`@react-native-firebase/messaging`) | `DEFERRED` | Bundled in `v0.1.13`; physical QA deferred | 1d |
| 6. Meds & Care | `EscalationService` → `CareAlertsService` | `COMPLETE` | Integration-tested (`2/2`) | 0d |
| 6. Meds & Care | Background Escalation Cron Worker | `NOT STARTED` | No scheduled runner triggers escalations | 2d |
| **7. Admin Portal** | Firebase OTP + `ADMIN` RBAC | `COMPLETE` | Live verbatim rejection **PASS** | 0d |
| 7. Admin Portal | Partner Verification Workflow | `COMPLETE` | API + UI wired | 0d |
| 7. Admin Portal | Users, Tickets & Audit Log Live Tables | `PARTIALLY COMPLETE` | Placeholder copy; needs live API tables | 3d |
| 7. Admin Portal | Operational Analytics Dashboard | `NOT STARTED` | Static KPIs currently | 2.5d |
| **8. Pharmacy** | Pharmacy Onboarding API | `COMPLETE` | Wired in `onboarding.tsx` (`v0.1.12`) | 0d |
| 8. Pharmacy | Firebase OTP + `PHARMACIST` RBAC | `COMPLETE` | Live verbatim rejection **PASS** | 0d |
| 8. Pharmacy | Inventory & Refill Status Management | `COMPLETE` | API + RLS + UI wired | 0d |
| 8. Pharmacy | Prescription Fulfilment & Order Flow | `NOT STARTED` | Beyond refill status updates | 5d |
| **9. Providers** | Provider Onboarding Submission & R2 Docs | `PARTIALLY COMPLETE` | Form exists; no API/R2 submission | 2.5d |
| 9. Providers | Doctor / Clinic / Hospital / Lab Portals | `NOT STARTED` | No web apps built yet | 15d+ |
| **10. Monetization** | Plans, Payments, Invoices, Refunds | `NOT STARTED` | No gateway or schema exists | 8d |
| **11. Infra & Sec** | Render API, DB/RLS, CORS, CI/CD, Legal | `COMPLETE` | Live & verified (`dep-dcr1nrlckfvc73avjon0`) | 0d |
| 11. Infra & Sec | Android `allowBackup="false"` | `IMPLEMENTED BUT NOT INTEGRATED` | Committed (`8622e2e`); ships in `v0.1.14` | 0.25d |
| 11. Infra & Sec | Firebase Key Rotation (`65fc90ef...`) | `BLOCKED` | Manual GCP IAM ↔ Render UI action | 0.25d |
| 11. Infra & Sec | Real Carrier SMS OTP (Blaze) | `BLOCKED` | Billing approval required | 0.25d |
| 11. Infra & Sec | Monitoring, Error Tracking & Alerting | `NOT STARTED` | Structured logs only; no Sentry/uptime | 2d |

---

## 4. Weighted Completion Baseline

Baseline preserved from [JIYA_ONE_MASTER_COMPLETION_AUDIT.md](./JIYA_ONE_MASTER_COMPLETION_AUDIT.md):
- **Completed:** **`79%`** (`27` complete features, `6` partially complete, `2` implemented-not-integrated, `2` deferred, `2` blocked, `7` not started — **46 total, 19 incomplete**).
- **Remaining:** **`21%`** across Milestones M1–M8 below.

---

## 5. Sequential Development Milestones (`79% → 100%`)

| ID | Milestone | Key Tasks | Dependencies | Est. Effort | Target Completion |
| :---: | --- | --- | --- | :---: | :---: |
| **M1** | **Pilot Stabilization & Security Closure** | Deploy `d0b67f8` to Render; assign pilot `ADMIN` & `PHARMACIST` accounts; rotate Firebase key `65fc90ef...` (manual); ship **`v0.1.14`** (`allowBackup="false"`) | Manual Render/GCP actions | **1.5d** | **83%** |
| **M2** | **Hardware QA & Blaze SMS Enablement** | *(DEFERRED BY OWNER DECISION — `RD-05` physical QA deferred; `RD-06` Blaze billing blocked)* | Physical device + billing approval | **2d** | **— (deferred)** |
| **M3** | **Redis Rate Limiting & Observability** | Provision Redis (`REDIS_URL`), wire `DistributedRateLimiter` into `SkydiveController`, add scheduled escalation cron worker, add Sentry + uptime monitoring | Approved Redis instance | **4.5d** | **89%** |
| **M4** | **Patient & Guardian Completion** | Mobile appointment create/reschedule UI, unified medical history timeline, Vault consent share sheet, multi-dependant guardian switcher, live guardian E2E | M1 | **6.5d** | **92%** |
| **M4.5** | **Three-Tier Notification & Alarm System** | **Strictly separated into 3 distinct tiers** (do **not** start until `v0.1.16` native alarm engine is hardware-verified): **(1) Normal Android App Notifications** (NestJS + FCM + transactional outbox + bounded retry + Android channels/grouping/sound/vibration/deep links across Appointments, Guardian, Pharmacy, Health Vault, Jiva, Account, Care alerts); **(2) Full Alarm-Style Native Medicine Reminders** (Kotlin + `AlarmManager` + persistent local state + dedicated alarm channel + custom sound/vibration + snooze/dismiss actions + Android 14+ full-screen intent/lock-screen compliant activity + alarm settings + offline reliability + reboot recovery, independent from FCM); **(3) In-App Notification Centre** (authenticated backend API + persistent DB records + inbox, unread badge, category filters, mark read/all, delete/archive, deep links, user preferences & quiet hours). All tiers share consistent event IDs and deduplication. | `RD-05` Native Alarm Engine verified on Redmi | **8d** | **94%** |
| **M5** | **Jiva AI Enhancements** | Persistent conversation history (RLS), PDF/image document understanding, optional voice STT/TTS, clinical safety sign-off | M3 + clinical review | **11d** | **95%** |
| **M6** | **Admin & Pharmacy Operations** | Live Admin tables (users, tickets, audit logs, analytics); Pharmacy order/fulfilment workflow | M1 + dedicated test roles | **10.5d** | **97%** |
| **M7** | **Provider Ecosystem** | Wire provider onboarding to API + R2 verification docs; build Doctor/Clinic/Lab portal MVP | M6 | **17.5d** | **99%** |
| **M8** | **Payments, Legal & Commercial 1.0** | Subscription plans, Razorpay/payment gateway, invoicing/refunds, DPDP legal sign-off, incident-response runbooks | Legal/finance approval | **8.5d** | **100%** |

**Total Estimated Remaining Engineering Effort:** **`~62 engineering days`** (`~12–13 weeks` for 1 full-stack engineer; `~6–7 weeks` for 2 engineers in parallel).

---

## 6. Release Roadmap

- **`v0.1.13` (`versionCode: 14`)** — *Current published release* (native FCM, Health Vault R2 UI, Pharmacy onboarding API).
- **`v0.1.14` (`versionCode: 15`)** — *Security & Pilot Release* (`android:allowBackup="false"`, `d0b67f8` backend deploy, physical Android QA when hardware is available).
- **`v0.2.0`** — *Controlled Beta* (Redis distributed rate limiting, escalation cron worker, Sentry/monitoring, Blaze real SMS OTP, key rotation complete).
- **`v0.3.0`** — *Feature-Complete Pilot* (appointment booking/rescheduling, unified history, Vault sharing, multi-dependant guardian switcher, live Admin tables).
- **`v0.4.0`** — *AI & Operations* (Jiva conversation history + document Q&A + Pharmacy fulfilment).
- **`v1.0.0`** — *Commercial Launch* (Provider portal MVP, payments/subscriptions, legal/DPDP & clinical safety sign-offs).

---

## 7. Definitions of Done

- **100% Software Completion:** All 46 confirmed features implemented, integrated, unit/integration tested, and verified in staging/production without critical/high open defects.
- **Production-Ready:** Physical Android QA passed, Firebase key `65fc90ef...` rotated, `allowBackup="false"` shipped, Redis rate limiter wired, monitoring/alerting active, Blaze SMS verified.
- **Commercial Launch-Ready:** Production-ready + payments/billing/refunds live + DPDP legal/privacy & clinical safety sign-offs + customer support & incident-response SLAs operational.

---

## 8. Master Milestone Tracker

| Milestone | Task ID | Task Description | Priority | Status | Acceptance Criteria |
| :---: | :---: | --- | :---: | :---: | --- |
| M1 | `RD-01` | Deploy `d0b67f8` to Render | P0 | **PASS** | `dep-dcr2n168bjmc73anbs20` (`57ca851`) live: `/health/ready` `200`, `401` auth, `JIVA_EMERGENCY` `201` (`has108=true`) |
| M1 | `RD-02` | Rotate Firebase key `65fc90ef...` | P0 | **BLOCKED (manual)** | New key active; old deleted after check |
| M1 | `RD-03` | Build & publish `v0.1.14` (`allowBackup="false"`) | P1 | **PASS** | Run `52946543240` (`f41046a`): `HTTP 200`, `68,527,720` B, SHA-256 `b39f4d9af4b8684e88ece99c753215aee9cfd3f1f43a623ceb4e195d3f2952f0` |
| M1 | `RD-04` | Assign pilot `ADMIN` & `PHARMACIST` accounts *(moved to M6)* | P1 | **MOVED → M6 (BLOCKED)** | Waiting for owner-approved dedicated phone numbers/user UUIDs (never assign to arbitrary accounts) |
| M2 | `RD-05` | Physical Android QA (`FCM` + exact alarm + reboot) *(separate QA track)* | P0 | **PARTIAL** | `v0.1.18` exact `window=0` fire (`+81ms`), auto-reschedule & zero duplicates **PASS**; reboot restore & Console FCM push pending |
| M2 | `RD-06` | Approve Firebase Blaze & verify live SMS OTP | P0 | **BLOCKED (billing)** | Owner billing approval required; Spark `$0/month` blocks real SMS (`auth/billing-not-enabled`) |
| M3 | `RD-07` | Provision Redis & wire `DistributedRateLimiter` | P1 | **DEPLOYED (awaits Upstash env)** | Live on `dep-dcri6aavcj2c73f9h4m0` (`84c3414`); `rateLimiterMode: "in_memory_single_instance"` until `UPSTASH_REDIS_REST_*` set |
| M3 | `RD-08` | Scheduled escalation runner & observability metrics | P1 | **DEPLOYED (awaits cron/Sentry env)** | `/health/metrics` `200`, `/internal/escalations/run` `503` fail-closed, `.github/workflows/uptime-monitor.yml` live; awaits `ESCALATION_CRON_SECRET` & `SENTRY_DSN` |
| M4 | `RD-09` | Patient booking, history, share & Guardian switcher | P1 | **PARTIAL (code complete)** | `appointments.tsx`, `medical-history.ts`, `vault.tsx`, `guardian/home.tsx` shipped; live multi-user QA pending |
| M4.5 | `RD-09.5` | Three-Tier Notification & In-App Centre | P1 | **LIVE ON RENDER (migration `0003` applied & RLS PASS)** | `ep-floral-block-brzj0x2l/ghealth` migrated, `dep-dcrio6flot8c73f8eso0` live (`7e85df4`), live RLS isolation **PASS**; awaits cron env vars, Redmi `v0.1.19` & FCM test push |
| M5 | `RD-10` | Jiva history, document Q&A, voice & clinical sign-off | P2 | Not started | RLS-scoped history + signed clinical review |
| M6 | `RD-11` | Admin live tables/analytics & Pharmacy orders | P2 | **IN PROGRESS (Backend + `0006` live)** | 5 Admin APIs + `pharmacy_orders` table (RLS-forced) + order state machine (`72/72` API tests PASS); UI wiring & order routes remain |
| M7 | `RD-12` | Provider R2 onboarding & Doctor/Clinic/Lab MVP | P2 | Not started | End-to-end provider verification + visits |
| M8 | `RD-13` | Payments, subscriptions, DPDP legal & launch ops | P2 | **IN PROGRESS (`0008` + security core live)** | `pricing_plans`, `subscriptions`, `payment_events`, `refund_requests` live (`FORCE RLS`); HMAC/state/refund core (`78/78` tests PASS); gateway adapter & legal sign-off remain |
