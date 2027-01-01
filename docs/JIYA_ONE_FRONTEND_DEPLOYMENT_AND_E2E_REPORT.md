# JIYA ONE — Frontend Deployment & Authenticated E2E Verification Report

**Date:** `2027-01-01`  
**Product:** **JIYA ONE** (*Care, connected.*) · **AI Companion:** **Jiva**  
**Repository:** `thekolli-tech/Ashvins` (`main` @ **`e3598d5`**)  
**Backend Deploy (Render):** **`dep-dcrji2vb9u1s73ao5qeg`** @ **`89fdf2352e5847821620a549743cf134b8f5a955`** — **`Live`**  
**Production Neon DB:** **`ep-floral-block-brzj0x2l / ghealth`** (**9/9 migrations `0000`–`0008`**, **`30` tables**, **`FORCE RLS`**)

---

## 1. Live Frontend Deployment Matrix (All `READY` & Aliased)

| Portal | Production URL | Vercel Deployment ID | Live Bundle | Verified Features in Served JS |
| :--- | :--- | :--- | :--- | :--- |
| **Admin Portal** | `https://jiya-one-admin.vercel.app` | **`dpl_CDGdVMrVT7dkV2e9tWKcbZ6FS46E`** | `/assets/index-DxkK9Q7g.js` | `HAS_FIREBASE=True`, `HAS_ANALYTICS=True`, `HAS_USERS=True`, `HAS_TICKETS=True`, `HAS_AUDIT=True` |
| **Pharmacy & Provider Portal** | `https://jiya-one-pharmacy.vercel.app` | **`dpl_8pAgsn27D33swp62nv7XKL5Fwpem`** | `/assets/index-snrGfgDl.js` | `HAS_FIREBASE=True`, `HAS_ORDERS=True`, `HAS_PROVIDER=True`, `HAS_R2_UPLOAD=True` |
| **Patient / Guardian Portal** | `https://ashvins-sand.vercel.app` | *(existing prod deploy)* | `HTTP 200` | Previously live-verified OTP + session; guest benign chat `502` pending `RD-08` |

> **Firebase Config Safeguard:** Before deploying, `vercel env ls` confirmed `jiya-one-admin` and `jiya-one-pharmacy` had no Vercel project env vars. The public Firebase client config (`VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_API_BASE_URL`) was mapped strictly in-memory from `ashvins` during the Vite build; the temporary pulled file was deleted immediately and zero secret values were printed or committed.

---

## 2. Provider Portal Audit & Implementation (`e3598d5`)
- **Finding:** No standalone `apps/provider` directory exists in the monorepo.
- **Resolution (Zero Duplication):** Implemented the complete **M7 Provider Onboarding & Verification** workflow directly inside the existing partner portal ([apps/pharmacy/src/App.tsx](file:///c:/Users/ADMIN/Downloads/G-health/apps/pharmacy/src/App.tsx) → **`Provider Onboarding`** tab) using the existing `@g-health/api-client`, Firebase Auth session, and design system:
  - Register `pharmacy`, `doctor`, `clinic`, `hospital`, or `lab` (`POST /providers`, starts `DRAFT`).
  - Load owned provider profiles (`GET /providers/mine`).
  - Client-side SHA-256 + private Cloudflare R2 verification document upload (`POST /documents/upload-url` → `PUT` → `POST .../complete`).
  - View uploaded document status & rejection reasons.
  - Submit / resubmit application for Admin review (`POST /providers/:id/submit`).
- **Admin Verification:** Wired `Docs` button and short-lived presigned download URLs (`GET /providers/:id/documents/:docId/download-url`) in [apps/admin/src/App.tsx](file:///c:/Users/ADMIN/Downloads/G-health/apps/admin/src/App.tsx).

---

## 3. Authenticated End-to-End Test Status (Honest Classification)

| Role / Workflow | Status | Evidence / Blocker |
| :--- | :---: | :--- |
| **Admin live portal load & Firebase init** | **VERIFIED** | `dpl_CDGdVMrVT7dkV2e9tWKcbZ6FS46E`, served JS verified `HAS_FIREBASE=True` + all 5 M6 endpoints |
| **Pharmacy + Provider live portal load & Firebase init** | **VERIFIED** | `dpl_8pAgsn27D33swp62nv7XKL5Fwpem`, served JS verified `HAS_FIREBASE=True` + `Fulfilment Orders` + `Provider Onboarding` |
| **Admin authenticated E2E** (users, tickets, audit, analytics, provider review) | **BLOCKED BY `RD-04`** | Dedicated `ADMIN` test account not yet approved; existing test phone `+91 70130 10045` is a `PATIENT` account and is properly denied (`"Access denied. This portal requires the ADMIN role."`). |
| **Pharmacist authenticated E2E** (accept/prepare/ready/dispatch/deliver/reject orders) | **BLOCKED BY `RD-04`** | Dedicated `PHARMACIST` test account not yet approved; unit tests pass (`pharmacy-orders.service.spec.ts` `4/4`). |
| **Provider authenticated E2E** (register → R2 upload → submit → admin review → resubmit) | **BLOCKED BY `RD-04`** | Requires an approved test identity + Admin reviewer; unit tests pass (`providers.service.spec.ts` `4/4`). |
| **Patient / Guardian / Jiva** | **PRIOR PASS (unchanged)** | Live OTP + backend session + R2 Health Vault + Jiva Render emergency `108/112` previously PASS; Vercel guest benign chat `502` pending `RD-08`. |

---

## 4. Live Security & Negative-Auth Verification (`2027-01-01`)
All **12/12** unauthenticated requests against the newly deployed Render backend (`dep-dcrji2vb9u1s73ao5qeg` @ `89fdf23`) returned **`HTTP 401`**:
- `GET /admin/users`, `/admin/audit-events`, `/admin/support-tickets`, `/admin/analytics/overview` → `401`
- `GET/POST /partners/:id/orders`, `PATCH /partners/:id/orders/:orderId/status` → `401`
- `POST /providers`, `GET /providers/mine`, `GET /providers/admin/all`, `PATCH /providers/:id/review`, `POST /providers/:id/documents/upload-url` → `401`
- `POST /internal/escalations/run` → `503` (fail-closed)
- `GET /health/ready` → `200` (`database: "connected"`, `firebase: "configured"`, `r2Storage: "configured"`, `jivaOpenAi: "configured"`)
- CORS preflight (`OPTIONS`) for `jiya-one-admin.vercel.app` & `jiya-one-pharmacy.vercel.app` → `204` with exact `Access-Control-Allow-Origin`.

---

## 5. Build & Regression Summary
- `@g-health/api-client`: `build` **PASS**
- `@g-health/admin`: `tsc` + `vite build` (`364.15 kB`) + `eslint src` **PASS**
- `@g-health/pharmacy`: `tsc` + `vite build` (`365.85 kB`) + `eslint src` **PASS**
- `@g-health/api`: Jest **`25/25` suites, `86/86` tests PASS**
- `@g-health/mobile`: Jest **`12/12` suites, `53/53` tests PASS**
- Physical Android (`25057RN09I`): **`NOT VERIFIED`** (`adb devices -l` empty; pending `RD-09`).
- Razorpay live/sandbox payments: **`NOT VERIFIED`** (zero `RAZORPAY_*` creds; `pricing_plans.is_active = false`).

---

## 6. Owner Dependencies & Launch Decisions
- **Owner Dependencies:** `RD-02` (Firebase key rotation), **`RD-04` (Dedicated `ADMIN` & `PHARMACIST` accounts — blocks live portal E2E)**, `RD-06` (Blaze SMS), `RD-07` (Render cron/Redis/Sentry env vars), `RD-08` (Vercel `OPENAI_API_KEY`), `RD-09` (Redmi `v0.1.19` QA), `RD-10` (Razorpay creds), `RD-11` (pricing approval), `RD-12` (DPDP/legal/clinical sign-offs).
- **Internal synthetic-data pilot:** **GO**
- **Controlled real-user pilot:** **CONDITIONAL GO** *(pending `RD-04`, `RD-07`, `RD-08`, `RD-09`)*
- **Public launch:** **NO-GO** *(pending `RD-02`, `RD-06`, Redis/Sentry, `RD-12`)*
- **Commercial launch:** **NO-GO** *(pending `RD-10`, `RD-11`, `RD-12`)*
