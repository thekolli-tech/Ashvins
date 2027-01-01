# JIYA ONE — Production Access Activation & Authenticated Pilot Readiness Report

**Date:** `2027-01-01`  
**Product:** **JIYA ONE** (*Care, connected.*) · **AI Companion:** **Jiva**  
**Repository:** `thekolli-tech/Ashvins` (`main` @ **`100320c`**)  
**Render Backend:** **`dep-dcrji2vb9u1s73ao5qeg`** @ **`89fdf23`** (`Live`)  
**Admin Portal:** `https://jiya-one-admin.vercel.app` (**`dpl_CDGdVMrVT7dkV2e9tWKcbZ6FS46E`**)  
**Pharmacy & Provider Portal:** `https://jiya-one-pharmacy.vercel.app` (**`dpl_8pAgsn27D33swp62nv7XKL5Fwpem`**)  
**Production Neon DB:** **`ep-floral-block-brzj0x2l / ghealth`** (**9/9 migrations `0000`–`0008`**, **`30` tables**, **`FORCE RLS`**)

> **Security Rule Enforced:** Zero existing patient accounts were elevated. Zero Firebase keys, OTPs, passwords, tokens, phone numbers, or PHI are printed or committed. Razorpay / production payments remain **disabled** (`pricing_plans.is_active = false`).

---

## 1. Auth & Role-Assignment Architecture Findings
- **Self-registration (`AuthService.createOrRefreshSession()`):**
  - Verifies Firebase ID token claims only; assigns **`PATIENT`** or **`GUARDIAN`** exclusively on initial sign-in (`AssignableSelfRole`).
  - Explicitly blocks `ESCALATION_WORKER`, `internal-escalation-worker`, and `system-escalation-worker` from interactive login (`403 Forbidden`).
  - Writes user, role, and immutable `audit_events` inside one fail-closed transaction.
- **Privileged Role Assignment (`POST /api/v1/admin/users/:userId/roles`):**
  - Protected by `@Roles('ADMIN')`. Users can **never** self-assign `ADMIN`, `PHARMACIST`, `DOCTOR`, `CLINIC_STAFF`, `HOSPITAL_STAFF`, `LAB_STAFF`, or `SUPPORT_AGENT`.
  - **Bootstrap reality:** Because **0 active `ADMIN` rows exist** in `ghealth`, the very first dedicated `ADMIN` account must be bootstrapped manually by the project owner via Firebase Console + one audited SQL statement under `ghealth_migrator` (exact procedure in Section 3).

---

## 2. Aggregate Production Account Inventory (Zero PII)

Read-only query executed against `ep-floral-block-brzj0x2l / ghealth` on `2027-01-01`:

| Role | Status | Count |
| :--- | :---: | :---: |
| **`ADMIN`** | `active` | **`0`** *(blocks all live Admin Portal E2E)* |
| **`PHARMACIST`** | `active` | **`1`** *(not inspected/modified — requires owner verification of dedicated identity)* |
| **`GUARDIAN`** | `active` | **`1`** |
| **`PATIENT`** | `active` | **`3`** *(never elevate)* |
| **`ESCALATION_WORKER`** | `active` | **`1`** *(non-login service identity)* |
| **`DOCTOR` / `CLINIC_STAFF` / `HOSPITAL_STAFF` / `LAB_STAFF`** | `active` | **`0`** |

| Partner Type | Lifecycle Status | Count |
| :--- | :---: | :---: |
| `pharmacy` | `DRAFT` | **`6`** |
| `doctor` / `clinic` / `hospital` / `lab` | any | **`0`** |

---

## 3. Manual Owner-Approved Provisioning Procedure (`RD-04`)

Use **new, dedicated phone numbers** (never ordinary patient accounts). Never commit phone numbers or OTP codes to Git.

### Step A — Register dedicated identities in Firebase Authentication (Spark Plan)
1. Open **Firebase Console → Project `jiya-one` → Authentication → Sign-in method → Phone**.
2. Under **Phone numbers for testing** (Spark `$0/month` — up to 10 numbers, no billing change), add **three separate dedicated test numbers** with unique 6-digit test codes:
   - Dedicated **`ADMIN`** test identity
   - Dedicated **`PHARMACIST`** test identity
   - Dedicated **`PROVIDER`** test identity (e.g., clinic/doctor)
3. Have each test identity sign in once on `https://ashvins-sand.vercel.app` (or via the portal) so `AuthService.createOrRefreshSession()` creates their verified `users` row from Firebase claims.

### Step B — Bootstrap the FIRST dedicated `ADMIN` role (Owner SQL via `ghealth_migrator`)
Run once against `ep-floral-block-brzj0x2l / ghealth`, replacing `<ADMIN_USER_UUID>` with the newly created dedicated `ADMIN` user's UUID:
```sql
INSERT INTO user_roles (user_id, role, status)
VALUES ('<ADMIN_USER_UUID>'::uuid, 'ADMIN', 'active')
ON CONFLICT (user_id, role) DO UPDATE SET status = 'active';
```
*(Optional cleanup: revoke any temporary `PATIENT` role on that dedicated admin UUID only if intended to be strictly `ADMIN`-only.)*

### Step C — Assign `PHARMACIST` & `PROVIDER` roles through the API (No Raw SQL Needed)
Once the dedicated `ADMIN` signs in at `https://jiya-one-admin.vercel.app`, assign `PHARMACIST` and `DOCTOR`/`CLINIC_STAFF` via the audited endpoint:
- `POST https://jiya-one-api.onrender.com/api/v1/admin/users/<PHARMACIST_USER_UUID>/roles` → `{ "role": "PHARMACIST", "status": "active" }`
- `POST https://jiya-one-api.onrender.com/api/v1/admin/users/<PROVIDER_USER_UUID>/roles` → `{ "role": "DOCTOR", "status": "active" }`

---

## 4. Account Readiness Separation (Configured vs Authenticated vs Authorized)

| Account | DB Role Configured | Live Login Tested | Authz / E2E Verified | Status |
| :--- | :---: | :---: | :---: | :---: |
| Dedicated **`ADMIN`** | **NO (`0` rows)** | **NOT TESTED** | **NOT VERIFIED** | **BLOCKED BY `RD-04`** |
| Dedicated **`PHARMACIST`** | **1 existing row (unverified)** | **NOT TESTED** | **NOT VERIFIED** | **BLOCKED BY `RD-04`** |
| Dedicated **`PROVIDER`** | **NO (`0` rows)** | **NOT TESTED** | **NOT VERIFIED** | **BLOCKED BY `RD-04`** |
| Patient (`+91 70130 10045`) | YES (`PATIENT`) | **PRIOR PASS** | **Wrong-role denial PASS** on Admin/Pharmacy | **VERIFIED** |
| `ESCALATION_WORKER` | YES (`1` non-login row) | Blocked (`403`) | Live RLS `PASS` | **VERIFIED** |

---

## 5. Live `RD-07` & `RD-08` Configuration Inspection (Zero Values Printed)

| Item | Endpoint / Check | Live Observed Result | Missing Configuration |
| :--- | :--- | :--- | :--- |
| **`RD-07` — Scheduler & Monitoring (Render)** | `GET /api/v1/health/metrics` | `escalationCronConfigured: false`, `rateLimiterMode: "in_memory_single_instance"`, `sentryConfigured: false`, `nodeVersion: "v22.24.0"` | Set masked `ESCALATION_CRON_SECRET`, `ESCALATION_WORKER_USER_ID` (and optional `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, `SENTRY_DSN`) in Render UI. |
| **`RD-07` — Fail-Closed Guard** | `POST /api/v1/internal/escalations/run` | **`HTTP 503`** | Correctly refuses execution until configured. |
| **`RD-08` — Vercel Jiva Guest (Benign)** | `POST https://ashvins-sand.vercel.app/api/jiva` | **`HTTP 502`** | Replace stale 6d-old `OPENAI_API_KEY` in Vercel project `thekolli/ashvins`. |
| **`RD-08` — Vercel Jiva Guest (Emergency)** | `POST https://ashvins-sand.vercel.app/api/jiva` (`"severe chest pain"`) | **`HTTP 200`** | Deterministic `108/112` guardrail works independently of OpenAI. |

---

## 6. Owner-Dependency Register (`RD-02`–`RD-12`)

| ID | Item | Status | Required Action |
| :---: | :--- | :---: | :--- |
| **`RD-02`** | Firebase service-account key `65fc90ef...` rotation | **OPEN** | Rotate via GCP IAM ↔ Render UI per [FIREBASE_KEY_ROTATION_RUNBOOK.md](./FIREBASE_KEY_ROTATION_RUNBOOK.md). |
| **`RD-04`** | Dedicated `ADMIN`, `PHARMACIST` & `PROVIDER` pilot accounts | **OPEN (0 `ADMIN`)** | Follow Section 3 above (Firebase test numbers + single owner bootstrap SQL + Admin API role assignment). |
| **`RD-06`** | Firebase Blaze billing for real carrier SMS OTP | **OPEN** | Enable Blaze billing when approved. |
| **`RD-07`** | Render scheduler, Redis & Sentry secrets | **OPEN (`503` fail-closed)** | Add masked env vars in Render dashboard. |
| **`RD-08`** | Vercel `OPENAI_API_KEY` refresh (`thekolli/ashvins`) | **OPEN (guest benign `502`)** | Replace stale key in Vercel Production settings. |
| **`RD-09`** | Physical Redmi `25057RN09I` (`v0.1.19` QA) | **OPEN (`0` devices)** | Reconnect USB for install, reboot restore & live FCM push receipt. |
| **`RD-10`** | Razorpay sandbox/live credentials | **OPEN** | Provide sandbox keys when ready; payments stay disabled. |
| **`RD-11`** | Approved commercial pricing plans | **OPEN** | Approve tiers before enabling `pricing_plans.is_active`. |
| **`RD-12`** | Legal, DPDP & clinical safety sign-offs | **OPEN** | Formal qualified approval required before public/commercial launch. |

---

## 7. Remaining Synthetic-Data E2E Checklist (Execute Immediately After `RD-04`)
1. **ADMIN:** Sign in at `jiya-one-admin.vercel.app` → verify KPIs, Users list, Audit Events, update a synthetic Support Ticket, inspect Provider docs via signed URL, approve/reject a synthetic Provider.
2. **PHARMACIST:** Sign in at `jiya-one-pharmacy.vercel.app` → open `Fulfilment Orders` → accept, prepare, mark ready, dispatch, confirm delivery, inspect history, confirm invalid transition rejected (`409`).
3. **PROVIDER:** Sign in at `jiya-one-pharmacy.vercel.app` → open `Provider Onboarding` → register synthetic provider → upload PDF/PNG to private R2 → submit → verify Admin review status & rejection/resubmission.
4. **Cross-Role Denial:** Confirm `PHARMACIST` gets `403` on `/admin/*`, `PATIENT` gets `403` on `/admin/*` and `/partners/:id/orders`.
