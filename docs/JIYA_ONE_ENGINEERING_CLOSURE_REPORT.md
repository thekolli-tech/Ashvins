# JIYA ONE — Post-Certification Engineering Closure Report

**Date:** `2027-01-01`  
**Product:** **JIYA ONE** (*Care, connected.*) · **AI Companion:** **Jiva**  
**Company:** Genemax IT Solution Private Limited  
**Repository:** `thekolli-tech/Ashvins` (`main` @ **`89fdf23`**)  
**Live Render Backend:** `https://jiya-one-api.onrender.com/api/v1` (**`dep-dcrji2vb9u1s73ao5qeg`** @ **`89fdf2352e5847821620a549743cf134b8f5a955`** — **`Live`**)  
**Production Neon DB:** **`ep-floral-block-brzj0x2l / ghealth`** (**9/9 migrations applied: `0000`–`0008`**, **`30` tables**, **`FORCE RLS` verified live**)

---

## 1. Completed Implementation (`89fdf23`)
1. **M6 Pharmacy Orders REST API (`pharmacy-orders.controller.ts` & `pharmacy-orders.service.ts`):**
   - `GET /api/v1/partners/:partnerId/orders` (optional `?status=` filter, membership + RLS enforced)
   - `GET /api/v1/partners/:partnerId/orders/:orderId`
   - `POST /api/v1/partners/:partnerId/orders` (idempotent on `(partner_id, idempotency_key)` with concurrent conflict recovery)
   - `PATCH /api/v1/partners/:partnerId/orders/:orderId/status` (`FOR UPDATE` row lock, strict state machine transitions, atomic `stock_reserved` tracking, mandatory >=5-char reason for `REJECTED`, idempotent same-state retry, audited)
   - `GET /api/v1/partners/:partnerId/orders/:orderId/history` (immutable `audit_events` ledger)
2. **M7 Provider Ecosystem REST API (`providers.controller.ts` & `providers.service.ts`):**
   - Reuses existing private `R2StorageService` from `HealthDocumentsModule` (zero public URLs, raw `object_key` never returned).
   - `GET /api/v1/providers/mine` & `GET /api/v1/providers/admin/all` (`@Roles('ADMIN')`)
   - `POST /api/v1/providers` (supports `pharmacy`, `doctor`, `clinic`, `hospital`, `lab`; starts `DRAFT`/`pending`)
   - `PATCH /api/v1/providers/:partnerId/profile` & `POST /api/v1/providers/:partnerId/submit`
   - `POST /api/v1/providers/:partnerId/documents/upload-url`, `POST .../complete`, `GET .../documents`, `GET .../:docId/download-url` (strict MIME/extension/size validation, short-lived presigned URLs, audited)
   - `PATCH /api/v1/providers/:partnerId/review` (`@Roles('ADMIN')`, blocks self-approval, requires >=5-char rejection reason, supports suspend/reinstate)
3. **Typed API Client (`@g-health/api-client`):** Added M6 Admin ops, M6 Pharmacy orders, and M7 Provider lifecycle/document methods.
4. **Live Portal UI Integrations:**
   - **Admin Portal (`apps/admin/src/App.tsx`):** Wired `dashboard` (live `/admin/analytics/overview`), `users` (`/admin/users` search + refresh), `tickets` (`/admin/support-tickets` GET/PATCH status updates), `audit` (`/admin/audit-events`), and `partners` (`Docs` drawer + short-lived signed download URLs).
   - **Pharmacy Portal (`apps/pharmacy/src/App.tsx`):** Added **`Fulfilment Orders`** tab wired to `listPharmacyOrders`, `transitionPharmacyOrderStatus` (`Accept`/`Reject`/`Prepare`/`Ready`/`Dispatch`/`Delivered`), and `getPharmacyOrderHistory`.
5. **M8 Payment Readiness:** Verified `0008_m8_commercial_payments.sql` (`FORCE RLS`, `pricing_plans.is_active = false`) and `payment-security.spec.ts` (`3/3` PASS). Zero `RAZORPAY_*` credentials exist locally or on Render — **live payment collection NOT activated; Razorpay live sandbox `NOT VERIFIED`**.

## 2. Backend API Inventory (Newly Deployed & Verified on Render)
| Endpoint | Auth | Live Status (`89fdf23`) |
| :--- | :---: | :---: |
| `GET /api/v1/health/ready` | Public | **`HTTP 200`** (`database: "connected"`, `firebase: "configured"`, `r2Storage: "configured"`, `jivaOpenAi: "configured"`) |
| `GET /api/v1/health/metrics` | Public | **`HTTP 200`** (`rateLimiterMode: "in_memory_single_instance"`, `escalationCronConfigured: false`, `sentryConfigured: false`) |
| `GET /api/v1/admin/users` | `ADMIN` | **`HTTP 401`** (unauth rejected; deployed!) |
| `GET /api/v1/admin/audit-events` | `ADMIN` | **`HTTP 401`** (unauth rejected; deployed!) |
| `GET /api/v1/admin/support-tickets` | `ADMIN` | **`HTTP 401`** (unauth rejected; deployed!) |
| `GET /api/v1/admin/analytics/overview` | `ADMIN` | **`HTTP 401`** (unauth rejected; deployed!) |
| `GET /api/v1/partners/:id/orders` | Member / `ADMIN` | **`HTTP 401`** (unauth rejected; deployed!) |
| `GET /api/v1/providers/mine` | Auth | **`HTTP 401`** (unauth rejected; deployed!) |
| `GET /api/v1/providers/admin/all` | `ADMIN` | **`HTTP 401`** (unauth rejected; deployed!) |
| `POST /api/v1/internal/escalations/run` | Cron Secret | **`HTTP 503`** (fail-closed) |
| CORS `OPTIONS` (Admin & Pharmacy origins) | Preflight | **`HTTP 204`** (`Access-Control-Allow-Origin` echoed cleanly) |

## 3. Frontend Integration & Deployment Status
- **Source & Build:** `@g-health/admin` (`vite build` `363.48 kB` + `eslint src` **PASS**) and `@g-health/pharmacy` (`vite build` `358.85 kB` + `eslint src` **PASS**).
- **Live Vercel Status:** Existing static builds at `jiya-one-admin.vercel.app`, `jiya-one-pharmacy.vercel.app`, and `ashvins-sand.vercel.app` return `HTTP 200`. Because Admin and Pharmacy Vercel projects have GitHub auto-deploy disconnected (isolated Vite static deploys), **their latest `89fdf23` UI bundles have NOT yet been pushed to Vercel** — live workflow testing with real `ADMIN` / `PHARMACIST` accounts remains pending `RD-04`.

## 4. Test Counts & Build Results
- **`@g-health/api`:** `tsc` **PASS**, `eslint src` **PASS**, `tsc -p tsconfig.build.json` **PASS**, Jest **`25/25` suites, `86/86` tests PASS** *(includes new `pharmacy-orders.service.spec.ts` `4/4` & `providers.service.spec.ts` `4/4`)*
- **`@g-health/mobile`:** Jest **`12/12` suites, `53/53` tests PASS**
- **`@g-health/api-client`:** `tsc` **PASS**
- **`@g-health/admin`:** `tsc` + `vite build` + `eslint src` **PASS**
- **`@g-health/pharmacy`:** `tsc` + `vite build` + `eslint src` **PASS**
- **Dependency Audit (`pnpm@12.10.0`):** `pnpm audit --prod --audit-level=critical` exited **`0`** (**`68` advisories: `8 low | 24 moderate | 36 high | 0 critical`**)
- **Database Verification (`ep-floral-block-brzj0x2l / ghealth`):** `9/9` migrations (`0000`–`0008`), `30` tables, `FORCE RLS` confirmed on all 8 new sensitive tables.

## 5. Android Physical QA Status (`25057RN09I`)
- **`NOT VERIFIED`** — `adb devices -l` returned `0` attached devices. Last hardware-verified build on device remains `v0.1.18` (`versionCode: 19`, `SCHEDULE_EXACT_ALARM: allow`, `window=0`, `+81ms`). Signed `v0.1.19` (`versionCode: 20`) install, reboot restore, and live FCM push receipt remain pending `RD-09`.

## 6. Remaining Engineering Work & Owner Dependencies
- **Engineering remaining:** Push updated `apps/admin` and `apps/pharmacy` Vite dist bundles to Vercel; build Razorpay sandbox/live adapter + webhook controller once `RD-10` is supplied; post-pilot Jiva enhancements (history persistence, voice STT/TTS, PDF/OCR); Doctor/Clinic/Lab dedicated frontend portal.
- **Owner Dependencies (`RD-02`–`RD-12`):** Unchanged (`RD-02` Firebase key rotation, `RD-04` dedicated `ADMIN`/`PHARMACIST` accounts, `RD-06` Blaze SMS billing, `RD-07` Render cron/Redis/Sentry secrets, `RD-08` Vercel `OPENAI_API_KEY`, `RD-09` Redmi reconnect, `RD-10` Razorpay creds, `RD-11` pricing approval, `RD-12` DPDP/legal/clinical sign-offs).

## 7. Updated Launch Recommendations
| Launch Level | Decision | Basis |
| :--- | :---: | :--- |
| **Internal synthetic-data pilot** | **GO** | Full M6/M7 backend live on Render (`dep-dcrji2vb9u1s73ao5qeg` @ `89fdf23`), DB/RLS (`0000`–`0008`), `25/25` API + `12/12` mobile tests PASS, `0` critical advisories. |
| **Controlled real-user pilot** | **CONDITIONAL GO** | Requires `RD-04` pilot accounts, `RD-07` Render cron vars, `RD-08` Vercel OpenAI key refresh, `RD-09` Redmi `v0.1.19` QA, and deploying updated Admin/Pharmacy Vite builds to Vercel. |
| **Public launch** | **NO-GO** | Requires `RD-02`, `RD-06`, live `UPSTASH_REDIS_REST_*` / `SENTRY_DSN`, and `RD-12`. |
| **Commercial launch** | **NO-GO** | Requires Razorpay sandbox/live integration (`RD-10`), approved pricing (`RD-11`), and `RD-12`. |
