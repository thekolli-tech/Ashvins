# JIYA ONE — M6 Admin & Pharmacy Operations Report (Prompt 2 of 5)

**Date:** `2027-01-01`  
**Repository:** `thekolli-tech/Ashvins` (`main`)  
**Production Neon DB:** **`ep-floral-block-brzj0x2l / ghealth`** (**7/7 migrations applied: `0000`–`0006`**)

---

## 1. Dependency Remediation Results (`pnpm-workspace.yaml` Overrides)
- **Before:** `110` advisories (`12 low | 35 moderate | 61 high | 2 critical`)
- **Applied narrowly scoped overrides in `pnpm-workspace.yaml` (pnpm v12 syntax):**
  - `tar: '>=7.5.19'` (resolved `@expo/cli` critical advisory)
  - `js-yaml: '>=4.3.3'` (resolved `@nestjs/swagger` high advisory)
- **After:** **`69` advisories (`8 low | 24 moderate | 36 high | 1 critical`) — `41` advisories eliminated.**
- **Remaining critical:** `pnpm@12.8.1` CLI itself (`GHSA-jg5c-8mvg-5wph`, build-time tooling only; bump local & CI `pnpm` to `>= 12.10.0` in lockstep).

## 2. M6 Admin Live Operations (`apps/api/src/modules/admin/admin.controller.ts`)
All endpoints enforce strict **`@Roles('ADMIN')`**, Zod pagination/filter validation (`limit <= 50`), RLS, and zero PHI/secrets:
- `GET /api/v1/admin/users` — paginated users with active roles, status, and search.
- `GET /api/v1/admin/audit-events` — read-only paginated audit ledger with automatic secret redaction (`token`, `secret`, `password`, `otp`, `pushToken`, `privateKey`).
- `GET /api/v1/admin/support-tickets` — paginated real support tickets (`status`, `category` filters).
- `PATCH /api/v1/admin/support-tickets/:id` — controlled status/assignment updates (audited).
- `GET /api/v1/admin/analytics/overview` — live aggregate operational counts (users, verified/pending partners, open tickets, medicine plans, appointments, health documents, audit events, active devices) — zero individual patient PHI.
- Tests: [admin.controller.spec.ts](file:///c:/Users/ADMIN/Downloads/G-health/apps/api/src/modules/admin/admin.controller.spec.ts) (`4/4` PASS).

## 3. M6 Pharmacy Fulfilment & Order State Machine
- **Database Migration (`0006_m6_pharmacy_orders.sql` — APPLIED & RLS-VERIFIED):**
  - Table `pharmacy_orders` with `UNIQUE (partner_id, idempotency_key)`, `quantity > 0`, `status` check constraint, `ENABLE` + `FORCE ROW LEVEL SECURITY` (`pharmacy_orders_select`, `pharmacy_orders_insert`, `pharmacy_orders_update` isolating patients, pharmacy members, and `ADMIN`).
- **Validated State Machine & Concurrency Guards:** [pharmacy-order-state.ts](file:///c:/Users/ADMIN/Downloads/G-health/apps/api/src/modules/partners/pharmacy-order-state.ts)
  - `PENDING → ACCEPTED → PREPARING → READY → DISPATCHED → DELIVERED` (+ valid `CANCELLED` / `REJECTED` paths, idempotent same-state retry, `409 Conflict` on invalid transitions).
  - Stock reservation only on `PENDING → ACCEPTED`; release on `CANCELLED`/`REJECTED` only when previously reserved; `computeNextInventoryQuantity()` blocks negative stock / overselling.
- Tests: [pharmacy-order-state.spec.ts](file:///c:/Users/ADMIN/Downloads/G-health/apps/api/src/modules/partners/pharmacy-order-state.spec.ts) (`4/4` PASS).

## 4. Test & Build Evidence
- `@g-health/api`: `tsc` **PASS**, `eslint src` **PASS**, Jest **`21/21` suites, `72/72` tests PASS**, `tsc -p tsconfig.build.json` **PASS**.
- Neon `0006_m6_pharmacy_orders.sql`: **`APPLIED_OK`**, `relrowsecurity=true`, `relforcerowsecurity=true`, 3 policies verified.

## 5. Remaining Scope for Prompt 3 (M7 + UI Wiring)
- Wire Admin & Pharmacy Vite portals (`apps/admin`, `apps/pharmacy`) directly to the new live endpoints (Users, Audit, Tickets, Analytics, Orders queue/transitions).
- Add REST controller routes in `PartnersController` invoking `pharmacy-order-state.ts` against `pharmacy_orders` table.
- Upgrade `pnpm` to `>= 12.10.0` in lockstep with `.github/workflows/android-release.yml`.
- Build **M7 Provider Ecosystem** (Doctor/Clinic/Hospital/Lab onboarding + R2 verification docs + portal MVP).
- **External owner dependencies unchanged:** Render cron secrets, Vercel guest `OPENAI_API_KEY`, Redmi `v0.1.19` QA, `RD-02` key rotation, `RD-04` dedicated `ADMIN`/`PHARMACIST` accounts, `RD-06` Blaze SMS billing.
