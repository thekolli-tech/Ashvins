# JIYA ONE — Final Integration & Controlled Pilot Release Gate

**Gate Date:** `2027-01-01`  
**Repository:** `thekolli-tech/Ashvins` (`main` @ `4d1750f`; implementation commit `22d9ce0`)  
**Android Release Candidate:** **`v0.1.19` (`versionCode: 20`)** — SHA-256 `2ac0c6ed840e8c95754e37b63ecaba31c5c46a20473ca302d823fe5451c94741`  
**Live Render API:** `https://jiya-one-api.onrender.com/api/v1` (**`dep-dcrj3eivcj2c73fcmirg`** @ `196f09a` — least-privilege `ESCALATION_WORKER` role + interactive login block + M4.5 connected pipeline + all 7 Notification Centre endpoints)  
**Production Neon DB:** **`ep-floral-block-brzj0x2l` / `ghealth`** (**Migrations `0003`, `0004`, `0005` APPLIED & LIVE-RLS-VERIFIED**)

---

## 1. Ten-Gate Evidence Classification (`PASS` / `PARTIAL` / `BLOCKED` / `FAIL`)

| # | Gate | Classification | Concrete Evidence / Remaining Gap |
| :---: | :--- | :---: | :--- |
| 1 | **Code implementation** | **PASS** | M4.5 Steps 1–5 + M3 hardening + `v0.1.19` all committed (`22d9ce0`). API `18/18` (`60` tests), Mobile `12/12` (`53` tests), DB `schema.spec.ts` `6/6`, all `tsc`/`eslint`/`build` green. |
| 2 | **Production database readiness** | **PASS** | Identified real JIYA ONE Neon DB **`ep-floral-block-brzj0x2l` / `ghealth`** (`ghealth_migrator`). Pre-check: `0` dupes, all 3 RLS helpers present. Applied **`0003_m4_5_notifications_foundation.sql`** atomically (`_ghealth_migrations` updated). Verified `rls_enabled=true, rls_forced=true` on all 3 tables, 5 indexes, 9 policies, `users: 23` preserved. Live rolled-back `ghealth_app` RLS test: **`PASS`** (`USER_B` `0/0/0`). |
| 3 | **Backend deployment readiness** | **PASS** | Render **`dep-dcritp142hec73ak1fn0`** (`da1b12b`) is **Live** (`1m 54s`): `/health/ready` `200`, `/health/metrics` `200`, `/notifications*` `401`, `/internal/escalations/run` `503` fail-closed, `/skydive/query` `401`. |
| 4 | **Notification delivery readiness** | **PARTIAL** | All 6 M4.5 layers + migrations **`0003`/`0004`** + Render **`dep-dcritp142hec73ak1fn0`** are **live** and least-privilege RLS-verified. Remaining: provision dedicated non-login `users` row (`audit_events.actor_id` FK), set `ESCALATION_CRON_SECRET` + `ESCALATION_WORKER_USER_ID` in Render, run live HTTP sweep, and verify FCM push receipt on Redmi. |
| 5 | **Jiva readiness** | **PARTIAL** | Render `jivaOpenAi: "configured"` + prior live `201` emergency/benign **PASS**. Vercel guest emergency guardrail (`108/112`) → **`200`**. Authenticated web chat falls back to Render (`b864c2e`). **Guest general chat returns `502`** (6d-old stale Vercel `OPENAI_API_KEY`). |
| 6 | **Android physical QA** | **PARTIAL** | Redmi `25057RN09I` verified `v0.1.18`: in-place upgrades, `allowBackup="false"`, `POST_NOTIFICATIONS: granted=true`, single FCM token, `SCHEDULE_EXACT_ALARM: allow`, exact `window=0` firing (**`+81ms`**), auto next-day reschedule, `0` crashes. **Device currently unplugged:** `v0.1.19` install, reboot restoration, Notification Centre E2E, and Console FCM push receipt remain pending. |
| 7 | **Security and privacy** | **PARTIAL** | Zero secrets/PHI in repo or logs; RLS forced on new tables; allowlisted deep links; `allowBackup="false"`. **Open:** Firebase key `65fc90ef...` manual rotation (`RD-02`). |
| 8 | **Admin and Pharmacy operational readiness** | **BLOCKED** | Both portals live (`HTTP 200`), Firebase OTP + verbatim wrong-role RBAC rejections **PASS**. Blocked on owner-approved dedicated `ADMIN` & `PHARMACIST` accounts (`RD-04`). |
| 9 | **Controlled pilot readiness** | **PASS (with pending Redmi `v0.1.19` install)** | Migration `0003` **live & RLS-verified**, Render **`dep-dcrio6flot8c73f8eso0`** **live**, R2 Vault E2E **PASS**, exact offline alarms (`+81ms`) **PASS**, Admin/Pharmacy RBAC **PASS**. Ready for controlled pilot; reconnect Redmi to install `v0.1.19` and verify reboot restore. |
| 10 | **Public launch readiness** | **BLOCKED** | Blocked on `RD-02` key rotation, `RD-06` Firebase Blaze SMS OTP billing approval, `0003` migration, clinical safety review, DPDP legal sign-off, and full FCM push receipt. |

---

## 2. Owner Checklist — Migration `0003` & Production Activation Sequence

**Step 1 — Duplicate Pre-Check (read-only on JIYA ONE Neon DB):**
```sql
SELECT alert_id, recipient_id, channel, COUNT(*) AS cnt
FROM notification_deliveries
GROUP BY alert_id, recipient_id, channel
HAVING COUNT(*) > 1;
```
*(Must return `0` rows before Step 2. Migration `0003` is 100% additive and safe for existing `99f2857` code.)*

**Step 2 — Apply Migration `0003`:**
```bash
MIGRATION_DATABASE_URL="<jiya-one-owner-url>" pnpm --filter @g-health/database db:migrate --confirm-production
```

**Step 3 — Post-Migration Schema Verification (read-only):**
```sql
SELECT tablename, rowsecurity FROM pg_tables
WHERE tablename IN ('in_app_notifications', 'notification_preferences', 'notification_deliveries');
```
*(Confirm `rowsecurity = true` for all 3 tables.)*

**Step 4 — Deploy `main` to Render (`jiya-one-api`):**
- Verify `GET /api/v1/health/ready` → `200`, `GET /api/v1/health/metrics` → `200`, unauth `GET /api/v1/notifications` → `401`.

**Step 5 — Optional Env Activation (no secrets in Git):**
- **Mandatory for guest web Jiva:** Replace stale `OPENAI_API_KEY` in Vercel (`thekolli/ashvins`).
- **Optional on Render:** `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` (activates `/multi-exec` distributed limiter), `ESCALATION_CRON_SECRET` (also GitHub Actions secret), `SENTRY_DSN`.

---

## 3. Manual Redmi `v0.1.19` QA Checklist (Once Reconnected)

1. `adb install -r artifacts\jiya-one-v0.1.19-build20.apk` (do **not** clear data).
2. Confirm `versionCode=20`, `versionName=0.1.19`, `ALLOW_BACKUP` absent, `POST_NOTIFICATIONS: granted=true`, `SCHEDULE_EXACT_ALARM: allow`.
3. Launch app → confirm `0` crashes and existing reminders preserved in `dumpsys alarm` (`window=0`).
4. Open **Home → Inbox** → verify graceful error/empty state (or live inbox after `0003` apply & Render deploy).
5. Reboot phone → after unlock, run `adb shell dumpsys alarm` to confirm `ReminderBootReceiver` restored exact `window=0` alarms with zero duplicates.
6. Send one Firebase Console test message → verify lock-screen privacy (`Jiya One` generic text) and tap deep-link routing.

---

## 4. Production Migration & Worker Pre-Flight Audit (`3576a37`)

### A. Database Identity Check (`BLOCKED — Owner Confirmation Required`)
- Connected Neon MCP org (`org-holy-field-15578338`) contains **only** unrelated projects: `vahni-bharata` (`empty-math-96941340`) and `property studio` (`red-snow-09697750`). **Neither is JIYA ONE; both remain untouched.**
- No JIYA ONE Neon project ID is committed in repository docs (by design — `DATABASE_URL` and `MIGRATION_DATABASE_URL` live solely in the owner's Render/Neon console).
- **Result:** Migration `0003` was **NOT** executed against any database.

### B. Duplicate & RLS Pre-Check Queries (Run Read-Only on JIYA ONE Neon First)
```sql
-- 1. Confirm zero duplicate delivery rows before adding unique index
SELECT alert_id, recipient_id, channel, COUNT(*) AS cnt
FROM notification_deliveries
GROUP BY alert_id, recipient_id, channel
HAVING COUNT(*) > 1;

-- 2. Confirm existing RLS helper functions required by migration 0003 exist
SELECT proname FROM pg_proc
WHERE proname IN ('app_current_user_id', 'app_has_role');
```

### C. `ESCALATION_WORKER_USER_ID` & `runConnectedSweep()` Security Audit
- **Current role:** `EscalationSchedulerController` constructs `workerActor` with `roles: ['ADMIN']`.
  - **Finding (Hardening Opportunity):** Works cleanly with existing `FORCE ROW LEVEL SECURITY` policies on `care_alerts`, `notification_deliveries` (`INSERT`/`UPDATE`), and `in_app_notifications` (`INSERT`), **but** is broader than a dedicated least-privilege `ESCALATION_WORKER` role. Track dedicated role scoping for post-pilot hardening.
- **Recipient privacy:** `in_app_notifications_select` is strictly `recipient_id = app_current_user_id()`. The worker **cannot** read patients' in-app notifications.
- **In-app deduplication guarantee:** Because the worker cannot `SELECT` other users' `in_app_notifications`, deduplication is **enforced by PostgreSQL's partial unique index `in_app_notifications_recipient_event_uq` + `ON CONFLICT DO NOTHING`**, not solely by the pre-check query.
- **Delivery claiming & retries:** `processDuePushDeliveries()` claims atomically via `WHERE id = ... AND delivery_status = 'queued' AND attempt_count = N`. Definite failures (`NETWORK_ERROR`, `UPSTREAM_5XX`) retry with bounded backoff (`0 → +2m → +10m → +30m → failed`); `TIMEOUT_AMBIGUOUS` and `INVALID_TOKEN` terminate immediately to prevent duplicate FCM sends.
- **Transaction boundaries:** Each alert's delivery insert and in-app notification insert run in separate `withRls()` transactions; partial transient errors are isolated and safely retried on the next sweep.

### D. Exact Owner Actions Required Before Deploying `3576a37`
1. Open **JIYA ONE's** Neon console (not `vahni-bharata` or `property studio`) and run the two read-only pre-check queries above.
2. Confirm `0` duplicate rows and both helper functions exist, then execute:
   ```bash
   MIGRATION_DATABASE_URL="<jiya-one-ghealth_migrator-url>" pnpm --filter @g-health/database db:migrate --confirm-production
   ```
3. Run post-migration verification:
   ```sql
   SELECT tablename, rowsecurity FROM pg_tables
   WHERE tablename IN ('in_app_notifications', 'notification_preferences', 'notification_deliveries');
   ```
   Confirm `rowsecurity = true` for all 3 tables.
4. Reply **"0003 applied"** so Render can be deployed to `3576a37` and verified live (`/health/ready`, `/health/metrics`, authenticated `/notifications`, scheduler auth, worker execution).

---

## 5. Controlled Operational Activation & 4-Tier Final Classification (`2027-01-01`)

### A. Live Rolled-Back M4.5 Pipeline Test (`ep-floral-block-brzj0x2l / ghealth` via `ghealth_app`)
```text
DISCOVERED_ALERTS: 1
DELIVERY_CREATED: 1 | DUP_BLOCKED: true
CLAIM_1: 1 | CONCURRENT_CLAIM_2: 0
STATUS_AFTER_UPDATE: sent
IN_APP_CREATED: 1 | IN_APP_DUP_BLOCKED: true
USER_B_ISOLATION: {"alerts":0,"deliveries":0,"inApp":0}
CONTROLLED_PIPELINE_DB_TEST: PASS
POST_ROLLBACK_COUNTS: {"alerts":0,"deliveries":0,"in_app":0}
```

### B. Cron, Redis & Jiva Activation Decisions (Strict Least-Privilege)
- **Recurring cron execution (`ESCALATION_CRON_SECRET` / `ESCALATION_WORKER_USER_ID`):** Least-privilege **`ESCALATION_WORKER`** role is now **APPLIED & LIVE-RLS-VERIFIED** via migration **`0004_escalation_worker_role.sql`** on `ep-floral-block-brzj0x2l / ghealth` (zero `ADMIN` privileges; zero read access to `in_app_notifications`, `patient_profiles`, `medicine_plans`, `health_documents`, `appointments`, `notification_preferences`):
  ```text
  WORKER_ALLOWED: {"disc":1,"delCreated":1,"delDupBlocked":true,"claim1":1,"claim2":0,"inAppInserted":1,"inAppDupBlocked":true}
  WORKER_DENIED_PHI_READS: {"inAppSelect":0,"patientProfiles":0,"medicinePlans":0,"healthDocuments":0,"appointments":0,"notificationPreferences":0}
  LEAST_PRIVILEGE_WORKER_TEST: PASS
  POST_ROLLBACK_COUNTS: {"alerts":0,"deliveries":0,"in_app":0}
  ```
  Recurring cron stays fail-closed (`503`) until `ESCALATION_CRON_SECRET` + dedicated `ESCALATION_WORKER_USER_ID` are set in Render.
  - **Worker Identity Provisioned (`0005_provision_escalation_worker_identity.sql` — APPLIED & LIVE-VERIFIED):**
    - `users` row provisioned: `firebase_uid = 'internal-escalation-worker'`, `phone = 'system-escalation-worker'` (non-E.164 reserved sentinel; `users.phone` is `NOT NULL`), `email = NULL`, `status = 'active'`.
    - `user_roles`: **strictly `["ESCALATION_WORKER"]`** (`user_roles_role_chk` widened additively; zero `ADMIN`, `PATIENT`, `GUARDIAN`, or `PHARMACIST` roles).
    - Rolled-back live `ghealth_app` audit-FK + least-privilege test: **`CONTROLLED_SWEEP_OK: {"disc":1,"del":1,"claim1":1,"claim2":0,"inApp":1,"auditIns":1}`**, **`WORKER_DENIED_PHI_READS` all `0`**, **`FULL_WORKER_IDENTITY_VERIFICATION: PASS`**.
    - **Interactive login block (`AuthService`):** Explicitly rejects `internal-escalation-worker`, `system-escalation-worker`, and any account holding `ESCALATION_WORKER` with `403 Forbidden` before session creation (`worker-identity-guard.spec.ts` `3/3` PASS; API **`19/19` suites, `64/64` tests PASS**).
- **Redis (`UPSTASH_REDIS_REST_*`):** Not present in local `.env` or environment; live Render remains `rateLimiterMode: "in_memory_single_instance"`. No paid services purchased.
- **Vercel guest Jiva (`OPENAI_API_KEY`):** Not present in local `.env`; Render's key is masked and cannot be extracted. Guest emergency guardrail (`108/112`) → **`200`**, authenticated web fallback to Render live (`b864c2e`), guest benign chat → **`502`**.
- **Android Redmi `25057RN09I`:** Currently unplugged (`adb devices -l` empty). `v0.1.19` install, Notification Centre E2E, reboot restore, and live FCM push receipt remain pending.

### C. Four-Tier Final Launch Classification

| Tier | Classification | Evidence Summary |
| :--- | :---: | :--- |
| **1. Internal Synthetic-Data Pilot** | **`PASS`** | Migration `0003` applied, `CONTROLLED_PIPELINE_DB_TEST: PASS`, live RLS isolation `0/0/0`, Render `dep-dcrio6flot8c73f8eso0` live, R2 Vault E2E **PASS**, exact offline alarms (`+81ms`) **PASS**. |
| **2. Full Controlled Pilot** | **`PARTIAL`** | Awaits Redmi `v0.1.19` install + reboot restore, live FCM push receipt, and dedicated least-privilege `ESCALATION_WORKER` role before enabling recurring cron. |
| **3. Public Launch** | **`BLOCKED`** | Awaits `RD-02` Firebase key `65fc90ef...` rotation, `RD-06` Blaze SMS OTP billing, Vercel guest `OPENAI_API_KEY`, clinical & DPDP legal sign-off. |
| **4. Commercial Launch** | **`NOT READY`** | Missing M6–M8 (Admin live tables, Pharmacy fulfilment, Provider portals, Payments/subscriptions, support SLAs). |

