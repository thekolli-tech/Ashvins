# JIYA ONE — Production Incident & DPDP Readiness Runbook

**Company:** Genemax IT Solution Private Limited · **Product:** JIYA ONE (*Care, connected.*)  
**Production DB:** `ep-floral-block-brzj0x2l / ghealth` · **API:** `https://jiya-one-api.onrender.com/api/v1`

---

## 1. Operational Health Indicators (No Fabricated SLA Commitments)
- **API Readiness:** `GET /api/v1/health/ready` (`database`, `firebase`, `r2Storage`, `jivaOpenAi`)
- **Runtime Metrics:** `GET /api/v1/health/metrics` (`uptimeSeconds`, `memoryRssMb`, `rateLimiterMode`, `escalationCronConfigured`, `sentryConfigured`)
- **Uptime Automation:** `.github/workflows/uptime-monitor.yml` (every 30 min)
- **Payment Safety:** `GET /api/v1/payments/status` (`livePaymentsEnabled: false` until owner approval)

## 2. Severity & Escalation Procedures
- **SEV-1 (API Down / Auth Bypass / Data Exposure):** Roll back Render deploy immediately to previous known-good `dep-*`, revoke compromised credentials, preserve `audit_events`, and notify project owner immediately.
- **SEV-2 (Jiva OpenAI Failure / R2 Upload Failure / Escalation Cron Failure):** Confirm deterministic `108/112` emergency guardrail still returns `HTTP 200`, inspect Render logs (no PHI/secrets), rotate failing provider keys cleanly without printing values.
- **SEV-3 (Portal UI Defect / Single-Store Order Issue):** Redeploy prior Vercel `dpl_*` alias instantly via Vercel Dashboard.

## 3. Rollback Procedure
- **Render API:** Render Dashboard → `jiya-one-api` → Deploys → select last verified `dep-*` → **Rollback to this deploy**.
- **Vercel Portals:** Vercel Dashboard → `jiya-one-admin` / `jiya-one-pharmacy` / `ashvins` → Deployments → **Promote to Production** on prior `READY` deployment.
- **Database:** All migrations `0000`–`0008` are strictly additive. Never run destructive `DROP TABLE` against production `ghealth`.

## 4. Safe Isolated Database Restore Drill (Never Against Production!)
1. In **Neon Console** (`ep-floral-block-brzj0x2l`), create a **temporary child branch** from `main` (point-in-time restore test).
2. Run read-only integrity checks on the child branch (`count(*)` on `users`, `patient_profiles`, `pharmacy_orders`, `health_documents`, and verify `FORCE RLS` flags).
3. Delete the temporary child branch immediately after verification. **Never run destructive restore commands on production `ghealth`.**

## 5. Escalation Scheduler & Monitoring Configuration (`RD-07` Exact Render Env Names)
- **Automated Cron Workflow:** [.github/workflows/escalation-cron.yml](../.github/workflows/escalation-cron.yml) (`*/15 * * * *`, sends `x-cron-secret`, skips safely until secret is configured).
- Set these **masked** environment variables in Render Dashboard → `jiya-one-api` → Environment (and copy `ESCALATION_CRON_SECRET` to GitHub repo Secrets; never commit values):
  - `ESCALATION_CRON_SECRET` — cryptographically random 32+ byte secret.
  - `ESCALATION_WORKER_USER_ID` — UUID of the existing non-login `ESCALATION_WORKER` row in `ghealth`.
  - *(Optional)* `UPSTASH_REDIS_REST_URL` & `UPSTASH_REDIS_REST_TOKEN` — upgrades `rateLimiterMode` from `in_memory_single_instance` to distributed atomic `/multi-exec`.
  - *(Optional)* `SENTRY_DSN` — enables structured exception reporting (`sentryConfigured: true`).

## 6. DPDP Act 2023 & Clinical Governance Checklist (Requires Qualified Legal / Clinical Sign-Off)
See full checklist in [DPDP_AND_CLINICAL_APPROVAL_CHECKLIST.md](./DPDP_AND_CLINICAL_APPROVAL_CHECKLIST.md).
- Privacy notice & consent withdrawal flows (implemented in app; **awaiting counsel sign-off**).
- Data minimization & private R2 storage with short-lived presigned URLs (implemented; **awaiting DPO review**).
- Data-subject access / deletion procedure & retention schedule (**awaiting legal review**).
- Vendor/processor inventory: Neon (PostgreSQL), Render (API host), Vercel (web host), Firebase (Auth/FCM), Cloudflare R2 (private object storage), OpenAI (Jiva AI), Razorpay (sandbox-only, disabled).
- Clinical safety disclaimer (`108/112` emergency guidance; Jiva never diagnoses or prescribes; **awaiting clinical advisor sign-off**).
- **Status:** NOT legally certified or clinically certified until signed off by qualified counsel/clinicians (`RD-12`).
