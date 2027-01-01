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

## 4. Final Certification Sync (Prompt 5 of 5)
- **Authoritative Certification:** [JIYA_ONE_FINAL_RELEASE_CERTIFICATION.md](./JIYA_ONE_FINAL_RELEASE_CERTIFICATION.md)
- **Live Status (`2027-01-01`):** Migration `0008_m8_commercial_payments.sql` verified live on `ghealth` (`subscriptions`, `payment_events`, `refund_requests`: `relrowsecurity=true`, `relforcerowsecurity=true`). All pricing plans remain `is_active = false`; zero live payment collection enabled.
- **Remaining M8 / Commercial `v1.0.0` Scope:** Wire Razorpay sandbox/live adapter + webhook controller invoking `payment-security.ts` against `0008`; wire Admin, Pharmacy & Provider portal UI tabs + remaining order/provider REST routes (`0006`/`0007`); deploy `main` to Render & Vercel portals.
- **Owner-only blockers:** Render cron secrets (`RD-07`), Vercel guest `OPENAI_API_KEY` (`RD-08`), Redmi `v0.1.19` QA (`RD-09`), `RD-02` key rotation, `RD-04` accounts, `RD-06` Blaze SMS, Razorpay credentials (`RD-10`), pricing approval (`RD-11`), DPDP & clinical sign-offs (`RD-12`).
