# JIYA ONE — Controlled Pilot Playbook (Sprint 3)

**Date:** `2027-01-01` · **Product:** **JIYA ONE** (*Care, connected.*) · **AI Companion:** **Jiva**  
**Repository:** `thekolli-tech/Ashvins` (`main`) · **Android Release:** **`v0.1.20` (`versionCode: 21`)**  
**Backend API:** `https://jiya-one-api.onrender.com/api/v1` (**`dep-dcrk3bcs728c73d0akrg`** @ `f173def`)

> **Governance Notice:** This playbook does not represent clinical approval or DPDP/legal certification (`RD-12`). All pilot testing uses synthetic, non-PHI data until required approvals are signed off.

---

## 1. Role Minimum-Permission Matrix & Provisioning (`RD-04`)

| Role | Minimum Permissions | Explicitly Denied | Provisioning Method |
| :--- | :--- | :--- | :--- |
| **`ADMIN`** | Users list, role assign/revoke, support tickets, audit ledger (redacted), partner/provider review, signed verification docs, aggregate analytics | Cannot read raw secrets or alter immutable audit rows | Owner bootstrap SQL once for first `ADMIN` (`RD-04`); subsequent roles via `POST /admin/users/:id/roles` |
| **`PHARMACIST`** | Own pharmacy stock, refills, fulfilment orders (`PENDING → DELIVERED`), own order history | Zero `/admin/*` access; zero cross-pharmacy or unconsented patient data | Assigned by `ADMIN` after verifying dedicated pharmacy identity |
| **`PROVIDER`** | Own provider profile (`DRAFT`/`SUBMITTED`), private R2 verification docs, application submit/resubmit | Zero self-approval; zero cross-provider or `/admin/*` access | Self-registers in `DRAFT`; approved only by `ADMIN` |
| **`PATIENT`** | Own profile, medicines, reminders, appointments, Health Vault, consent grants, Jiva, own notifications | Never elevated to privileged roles; zero cross-user access | Standard app registration |
| **`GUARDIAN`** | Linked dependants only (explicit consent), care notes, daily check-ins, family notifications | Zero access after consent revocation; zero unlinked patient data | Explicit patient invitation + acceptance |
| **`ESCALATION_WORKER`** | Scoped escalation sweep + `INSERT`-only `in_app_notifications` & `audit_events` | Blocked from interactive login (`403`); zero `SELECT` on PHI tables | Non-login service row (already live in `ghealth`) |

---

## 2. Exact `RD-07` Configuration Required (Render + GitHub Secrets)
- **Render Dashboard → `jiya-one-api` → Environment (masked):**
  1. `ESCALATION_CRON_SECRET` (random 32+ byte string)
  2. `ESCALATION_WORKER_USER_ID` (UUID of `internal-escalation-worker` in `ghealth`)
  3. *(Optional)* `UPSTASH_REDIS_REST_URL` & `UPSTASH_REDIS_REST_TOKEN` (distributed rate limiting)
  4. *(Optional)* `SENTRY_DSN` (exception tracking)
- **GitHub Repository → Settings → Secrets → Actions:**
  1. `ESCALATION_CRON_SECRET` (exact same value used by `.github/workflows/escalation-cron.yml`)
- **Verification:** `GET /api/v1/health/metrics` switches `escalationCronConfigured` to `true`, and `workflow_dispatch` on **Escalation Cron Sweep** returns `HTTP 200`.

---

## 3. Controlled Pilot Test Plan (Synthetic Data Only)
1. **Patient & Guardian Isolation:** Create synthetic Patient A, Patient B, and Guardian A; verify Guardian A sees Patient A only while consented, and loses access immediately after revocation.
2. **Medicine Reminders & 12-Hr AM/PM:** Add morning/evening reminders using `ClockTimePicker`, verify exact scheduling, `Taken`/`Later`/`Skipped` recording, and duplicate-alarm prevention.
3. **Notifications & Escalation Failure/Recovery:** Verify `POST /internal/escalations/run` rejects missing/wrong secret (`503` unconfigured / `401` invalid), retries transient failures, and suppresses duplicates on repeat sweeps.
4. **Offline & Network Recovery:** Toggle offline mode while viewing Today/Medicines, verify graceful error/empty states, reconnect and confirm sync without data loss.
5. **Document Access Isolation:** Upload synthetic PDF to Health Vault (Patient A); confirm Patient B receives `404`/`0` rows on list/download/delete.
6. **Jiva Fallback & Safety:** Verify `"severe chest pain"` returns `108/112` emergency guardrail, diagnosis/dosage prompts return deterministic refusals, and provider outages return safe non-diagnostic fallback text.
7. **Admin / Pharmacy / Provider Lifecycle:** Execute after `RD-04` (user lookup, ticket update, audit inspect, order `PENDING → ACCEPTED → PREPARING → READY → DISPATCHED → DELIVERED`, invalid transition `409`, provider submit → reject with reason → resubmit → approve).

---

## 4. Support & Operating Guides (Concise SOPs)
- **Pilot Onboarding Guide:** Install `v0.1.20` APK → complete onboarding → add one synthetic medicine reminder → verify lock-screen privacy & notification preference → confirm emergency `108/112` Help screen.
- **Admin Operating Guide:** Sign in at `jiya-one-admin.vercel.app` → review KPIs → triage open tickets daily → review `SUBMITTED` providers and verify private R2 docs before approving → inspect `audit-events` for any role changes.
- **Pharmacist Operating Guide:** Sign in at `jiya-one-pharmacy.vercel.app` → check `Fulfilment Orders` → accept only when stock is available → progress `ACCEPTED → PREPARING → READY → DISPATCHED → DELIVERED` → never auto-substitute medicines.
- **Provider Operating Guide:** Sign in → `Provider Onboarding` → register organization (`DRAFT`) → upload PDF/PNG/JPEG/WebP license to private R2 → click `Submit` → address rejection reasons before clicking `Resubmit`.
- **Incident Reporting & Escalation:** Follow [PRODUCTION_INCIDENT_RUNBOOK.md](./PRODUCTION_INCIDENT_RUNBOOK.md) (SEV-1 rollback Render/Vercel immediately; SEV-2 confirm `108/112` guardrail; SEV-3 patch forward).
- **Account Recovery & Data Backup:** Users recover via verified account identity; DB backups follow Neon point-in-time recovery (test restores only on isolated child branches — never on production `ghealth`).
- **Pilot Feedback Collection:** Submit reproducible non-PHI defect reports (app version, screen name, exact error message, timestamp) into support tickets (`support_tickets`).

---

## 5. Measurable Pilot Metrics (Privacy-Minimized)

| Metric | Definition / Formula | Source (Zero Extra PHI) |
| :--- | :--- | :--- |
| Successful registrations | New active `users` rows / period | `GET /admin/analytics/overview` (`totalUsers`) |
| Onboarding completion rate | Users with `onboarding_completed_at IS NOT NULL` / total patients | Aggregate DB count |
| Guardian connection success | Accepted invitations / total invitations | Aggregate `guardian_invitations` status counts |
| Reminder scheduling success | Active plans scheduled with valid times / created plans | Aggregate `medicine_plans` + Android diagnostics |
| Reminder delivery success | Fired occurrences / scheduled occurrences | Aggregate `reminder_occurrences` status counts |
| Notification failure rate | `failed` / (`sent` + `failed`) deliveries | `notification_deliveries` aggregate counts |
| Jiva request success rate | `200`/`201` responses / total requests | Render HTTP access logs (no prompts logged) |
| API availability | Successful `uptime-monitor.yml` checks / total checks | GitHub Actions `uptime-monitor.yml` |
| Critical incidents | Count of SEV-1 / SEV-2 incidents | Incident tracker / runbook log |
| User-reported defects | Open vs resolved `support_tickets` | `GET /admin/support-tickets` |

---

## 6. Three Separate Pilot Gate Decisions (`2027-01-01`)

| Gate | Decision | Basis |
| :--- | :---: | :--- |
| **1. Synthetic-data pilot readiness** | **GO** | `v0.1.20` (`build 21`) published, Render `dep-dcrk3bcs728c73d0akrg` live, `26/26` API (`90/90`), `12/12` mobile (`53/53`), `8/8` DB schema, live `FORCE RLS` isolation **PASS**, `0` critical advisories. |
| **2. Controlled real-user pilot readiness** | **CONDITIONAL GO** | Pending: `RD-07` Render + GitHub `ESCALATION_CRON_SECRET` / `ESCALATION_WORKER_USER_ID`, `RD-04` dedicated `ADMIN`/`PHARMACIST`/`PROVIDER` identities, and applicable external approvals (`RD-09`, `RD-12`). |
| **3. Public commercial launch readiness** | **NO-GO** | Pending excluded items: `RD-02`, `RD-06`, `RD-09`, `RD-10`, `RD-11`, `RD-12`. |
