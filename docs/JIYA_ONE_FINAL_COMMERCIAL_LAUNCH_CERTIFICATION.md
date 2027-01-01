# JIYA ONE — Final Commercial Launch Certification

**Definitive Project Closure Report:** [JIYA_ONE_FINAL_PROJECT_CLOSURE_REPORT.md](./JIYA_ONE_FINAL_PROJECT_CLOSURE_REPORT.md) (**Engineering: COMPLETE** · **Controlled Real-User Pilot: CONDITIONAL GO** · **Public Commercial Launch: NO-GO**).

**Certification Date:** `2027-01-01`  
**Product:** **JIYA ONE** (*Care, connected.*) · **AI Companion:** **Jiva**  
**Company:** Genemax IT Solution Private Limited  
**Repository:** `thekolli-tech/Ashvins` (`main` @ **`f173def`**)  
**Production Neon DB:** **`ep-floral-block-brzj0x2l / ghealth`** (**9/9 migrations `0000`–`0008`**, **`30` tables**, **`FORCE RLS`**)

---

## 1. Exact Production Deployment Identifiers

| Component | Production URL / Artifact | Exact Deploy ID / Version | Exact Git SHA | Status |
| :--- | :--- | :--- | :--- | :---: |
| **Backend API (Render)** | `https://jiya-one-api.onrender.com/api/v1` | **`dep-dcrk3bcs728c73d0akrg`** | **`f173def0ec69273838a8d3070e3248390e22d2b2`** | **`Live`** |
| **Admin Portal (Vercel)** | `https://jiya-one-admin.vercel.app` | **`dpl_CDGdVMrVT7dkV2e9tWKcbZ6FS46E`** | `e3598d5` (`index-DxkK9Q7g.js`) | **`READY`** |
| **Pharmacy & Provider Portal (Vercel)** | `https://jiya-one-pharmacy.vercel.app` | **`dpl_8pAgsn27D33swp62nv7XKL5Fwpem`** | `e3598d5` (`index-snrGfgDl.js`) | **`READY`** |
| **Patient / Guardian Web (Vercel)** | `https://ashvins-sand.vercel.app` | *(existing prod deploy)* | `HTTP 200` | **`READY`** |
| **Signed Android APK** | GitHub Release `v0.1.20` | **`v0.1.20` (`versionCode: 21`)** | SHA-256 **`1549280a1e3b494095ff58f68de1ef4aae21d9bc9a9eb363ca784c564a69bf8f`** | **Published (`53099834450`, `68,547,612` B)** *(clean mandatory `UpdatePrompt.tsx`; Redmi `RD-09` excluded/pending)* |

---

## 2. Final Four Launch Decisions

| Launch Level | Decision | Exact Basis |
| :--- | :---: | :--- |
| **Internal synthetic-data pilot** | **GO** | Full M4.5/M6/M7/M8 backend live on Render (`dep-dcrk3bcs728c73d0akrg` @ `f173def`), both Admin & Pharmacy+Provider portals live on Vercel, Neon `0000`–`0008` `FORCE RLS` verified, **`26/26` API (`90/90` tests)** + **`12/12` mobile (`53/53` tests)** PASS, **`0` critical advisories**. |
| **Controlled real-user pilot** | **CONDITIONAL GO** | Pending: `RD-04` (dedicated `ADMIN`/`PHARMACIST`/`PROVIDER` accounts), `RD-07` (Render scheduler/Redis/Sentry secrets), `RD-08` (Vercel `OPENAI_API_KEY` refresh), `RD-09` (Redmi `v0.1.19` install/reboot/FCM push receipt). |
| **Public launch** | **NO-GO** | Pending `RD-02` (Firebase key `65fc90ef...` rotation), `RD-06` (Firebase Blaze real SMS billing), live Redis/Sentry, and `RD-12` (DPDP/legal/clinical approvals). |
| **Commercial launch** | **NO-GO** | Pending `RD-10` (Razorpay sandbox/live credentials & live sandbox checkout verification), `RD-11` (approved pricing plans; currently `[]` / `is_active = false`), and `RD-12` (DPDP/legal/clinical sign-offs). |

---

## 3. Master Product, Security & Verification Matrix

| Area | Status | Verified Evidence |
| :--- | :---: | :--- |
| **Backend API (`@g-health/api`)** | **COMPLETE & LIVE** | `typecheck`, `lint`, `build`, Jest **`26/26` suites (`90/90` tests PASS)**; Render `dep-dcrk3bcs728c73d0akrg` `Live` |
| **M6 Admin Portal & APIs** | **COMPLETE & DEPLOYED** | `/admin/users`, `/admin/audit-events`, `/admin/support-tickets` GET/PATCH, `/admin/analytics/overview`, Provider `Docs` signed downloads (`dpl_CDGdVMrVT7dkV2e9tWKcbZ6FS46E`); live E2E blocked on `RD-04` |
| **M6 Pharmacy Orders & Portal** | **COMPLETE & DEPLOYED** | `pharmacy_orders` (`0006`, `FORCE RLS`), `FOR UPDATE` locking, idempotent create, `Fulfilment Orders` tab (`dpl_8pAgsn27D33swp62nv7XKL5Fwpem`); live E2E blocked on `RD-04` |
| **M7 Provider Ecosystem & R2 Docs** | **COMPLETE & DEPLOYED** | `0007` (`FORCE RLS`), private `R2StorageService` presign/complete/download, `Provider Onboarding` tab live at `jiya-one-pharmacy.vercel.app`; live E2E blocked on `RD-04` |
| **M8 Payments & Razorpay Sandbox** | **CODE COMPLETE / SANDBOX UNCONFIGURED** | `0008` (`FORCE RLS`), `PaymentsModule` + `RazorpaySandboxAdapter` + HMAC webhook receiver live at `/api/v1/payments/*`: `status` → `200 {"configured":false,"mode":"sandbox","livePaymentsEnabled":false}`, `plans` → `200 []`, unsigned webhook & auth routes → `401` |
| **Patient / Guardian / Health Vault** | **COMPLETE** | Prior live OTP + session + private R2 `PUT/GET/SHA-256/DELETE` + cross-user isolation **PASS** |
| **Jiva AI (`108/112` safety)** | **PARTIAL (`RD-08`)** | Render `jivaOpenAi: "configured"`; Vercel guest emergency → `HTTP 200`; `api/jiva.ts` now returns a safe `fallback_unavailable` (`HTTP 200`) instead of raw `502` when guest OpenAI key returns `401`/`403` (key refresh still pending `RD-08`). |
| **Android Release & Exact Alarms** | **HW QA PENDING (`RD-09`)** | `v0.1.18` HW-verified on Redmi `25057RN09I` (`window=0`, `+81ms`). `v0.1.19` published; mandatory clean `UpdatePrompt.tsx` committed (`c8f4645`) for `v0.1.20`. Device unplugged (`NOT VERIFIED`). |
| **Database & RLS (`ghealth`)** | **COMPLETE & VERIFIED** | `9/9` migrations (`0000`–`0008`), `30` tables, `FORCE RLS` on all 8 new sensitive tables, `ESCALATION_WORKER` non-login active row |
| **Dependency Security** | **COMPLETE (`0` critical)** | `pnpm@12.10.0` + `tar`/`js-yaml` overrides: `pnpm audit --prod --audit-level=critical` exit **`0`** (`68` total: `8 low | 24 mod | 36 high | 0 critical`) |
| **Incident Runbook & DPDP Prep** | **DOCUMENTED** | [PRODUCTION_INCIDENT_RUNBOOK.md](./PRODUCTION_INCIDENT_RUNBOOK.md) (incl. isolated Neon child-branch restore drill & `RD-07` env spec) + [DPDP_AND_CLINICAL_APPROVAL_CHECKLIST.md](./DPDP_AND_CLINICAL_APPROVAL_CHECKLIST.md); legal/clinical certification pending **`RD-12`** |

---

## 4. Exact Actions Required Before First Paying Customer
1. **`RD-04`:** Create dedicated `ADMIN`, `PHARMACIST`, and `PROVIDER` accounts (see [JIYA_ONE_PRODUCTION_ACCESS_READINESS_REPORT.md](./JIYA_ONE_PRODUCTION_ACCESS_READINESS_REPORT.md)) and execute the Admin/Pharmacy/Provider synthetic-data E2E checklist.
2. **`RD-08`:** Refresh `OPENAI_API_KEY` in Vercel project `thekolli/ashvins` (fixes guest benign `502`).
3. **`RD-07`:** Set masked `ESCALATION_CRON_SECRET`, `ESCALATION_WORKER_USER_ID`, and optional `UPSTASH_REDIS_REST_*` / `SENTRY_DSN` in Render.
4. **`RD-09`:** Connect Redmi `25057RN09I`, install `v0.1.19`, verify reboot alarm restore & live FCM push receipt.
5. **`RD-02` & `RD-06`:** Rotate Firebase service-account key `65fc90ef...` and enable Firebase Blaze billing for real carrier SMS OTP.
6. **`RD-10` & `RD-11`:** Provide Razorpay **sandbox** credentials, run full sandbox checkout/webhook/refund verification, approve final INR pricing tiers, and only then explicitly approve live collection.
7. **`RD-12`:** Obtain qualified legal (DPDP Act 2023) and clinical safety advisor sign-offs.
