# JIYA ONE — M8 Commercial & Payments Foundation Report (Prompt 4 of 5)

**Date:** `2027-01-01`  
**Repository:** `thekolli-tech/Ashvins` (`main`)  
**Production Neon DB:** **`ep-floral-block-brzj0x2l / ghealth`** (**9/9 migrations applied: `0000`–`0008`**)  
**Billing Status:** **No live payment collection enabled. All pricing plans default to `is_active = false` pending owner approval.**

---

## 1. M8 Schema & RLS Foundation (`COMPLETE AND VERIFIED` — Live on `ghealth`)
Applied atomically via [0008_m8_commercial_payments.sql](file:///c:/Users/ADMIN/Downloads/G-health/packages/database/migrations/0008_m8_commercial_payments.sql):
- **`pricing_plans`:** Configurable billing interval (`free | monthly | quarterly | annual`), currency (`INR`), `amount_minor >= 0`, `trial_days >= 0`, JSONB entitlements, `is_active` default `false` (no hardcoded prices).
- **`subscriptions`:** `CREATED | PENDING_PAYMENT | ACTIVE | PAST_DUE | PAUSED | CANCELLED | EXPIRED` — **`ENABLE` + `FORCE ROW LEVEL SECURITY`** (`subscriptions_select`, `subscriptions_insert`, `subscriptions_update` isolating user ownership & `ADMIN`).
- **`payment_events`:** Immutable webhook event ledger with unique **`(provider, event_id)`** replay protection — **`ENABLE` + `FORCE ROW LEVEL SECURITY`**.
- **`refund_requests`:** Bounded `requested_amount_minor > 0`, unique `(user_id, idempotency_key)`, admin-only update policy — **`ENABLE` + `FORCE ROW LEVEL SECURITY`**.

## 2. M8 Payment Security & State Machine (`COMPLETE AND VERIFIED` — Unit-Tested)
Implemented in [payment-security.ts](file:///c:/Users/ADMIN/Downloads/G-health/apps/api/src/modules/payments/payment-security.ts):
- **`verifyWebhookSignature()`:** Constant-time HMAC-SHA256 verification over raw request body (`timingSafeEqual`); rejects tampered bodies, invalid hex, and empty secrets; never logs secret/signature values.
- **`assertValidSubscriptionTransition()`:** Enforces valid lifecycle (`CREATED → PENDING_PAYMENT → ACTIVE → PAST_DUE → PAUSED | CANCELLED | EXPIRED`), idempotent webhook retries, and `409 Conflict` on invalid transitions.
- **`validateRefundRequest()`:** Prevents over-refunding (`requestedAmountMinor <= paid - alreadyRefunded`), rejects `<= 0` amounts, requires refund reason `>= 5` chars.
- **`isGracePeriodExpired()`:** Evaluates `PAST_DUE` grace-period expiry cleanly.
- Tests: [payment-security.spec.ts](file:///c:/Users/ADMIN/Downloads/G-health/apps/api/src/modules/payments/payment-security.spec.ts) (`3/3` PASS). API total: **`23/23` suites, `78/78` tests PASS**, `tsc` **PASS**, `eslint` **PASS**, `build` **PASS**.

## 3. Honest Status Matrix (Prompt 4)
| Item | Status | Notes |
| :--- | :---: | :--- |
| Migration `0008` (`pricing_plans`, `subscriptions`, `payment_events`, `refund_requests`) | **COMPLETE AND VERIFIED** | Live on `ghealth`, `FORCE RLS` verified |
| HMAC webhook verifier, subscription state machine & refund validator | **COMPLETE AND VERIFIED** | Unit-tested (`payment-security.spec.ts` `3/3`) |
| Razorpay live/sandbox adapter & webhook controller | **NOT STARTED** | Awaiting owner sandbox credentials & Prompt 5 |
| M6 Admin / Pharmacy / M7 Provider Vite UI tab wiring | **PARTIALLY COMPLETE** | Existing portals live (`HTTP 200`); new operational tabs & REST routes queued for Prompt 5 |
| Live R2 provider doc upload / download routes | **PARTIALLY COMPLETE** | Table `0007` + validator complete; REST presign route queued for Prompt 5 |
| Production payment collection | **BLOCKED BY OWNER DEPENDENCY** | Requires Razorpay/gateway approval, pricing sign-off & legal/DPDP review |

## 4. Final Commercial Launch Sync (`f173def`)
- **Authoritative Report:** [JIYA_ONE_FINAL_COMMERCIAL_LAUNCH_CERTIFICATION.md](./JIYA_ONE_FINAL_COMMERCIAL_LAUNCH_CERTIFICATION.md)
- **Live Render Status (`2027-01-01`):** Deployed **`dep-dcrk3bcs728c73d0akrg`** @ **`f173def`**. Verified live: `GET /payments/status` → `200 {"configured":false,"mode":"sandbox","livePaymentsEnabled":false}`, `GET /payments/plans` → `200 []`, unsigned webhook & auth routes → `401`.
- **Implementation Complete:** `PaymentsModule`, `RazorpaySandboxAdapter` (fails closed `503`, blocks live mode unless `RAZORPAY_LIVE_APPROVED=true`), `PaymentsService` (HMAC raw-body verify, replay protection, inactive-plan block, backend entitlements, bounded refunds), `PaymentsController`, and `payments.service.spec.ts` (`4/4` PASS). API total: **`26/26` suites, `90/90` tests PASS**.
- **Owner-only blockers:** `RD-10` (Razorpay sandbox/live credentials), `RD-11` (pricing approval before enabling `pricing_plans.is_active`), `RD-12` (DPDP/legal/clinical sign-offs).
