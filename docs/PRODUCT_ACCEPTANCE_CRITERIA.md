# JIYA ONE — Product Acceptance Criteria

**Baseline:** `main` @ `8ea975abddd264e0ccb07b4ab2aab1cd30315811`

A feature may **never** be marked `VERIFIED COMPLETE` solely because its UI renders or its code compiles. Every module must satisfy the measurable criteria below:

| Module | Mandatory Acceptance Criteria |
| --- | --- |
| **1. Identity & Auth** | Real Firebase SMS OTP succeeds on Android & web; revoked/expired ID tokens return `401`; preview OTP `123456` is rejected in production builds even if env flag is set. |
| **2. Onboarding** | Patient DOB calendar picker, world language selection, and role assignment persist in Neon via authenticated API; validation rejects malformed inputs server-side. |
| **3. Patient Home / Today** | Displays live patient-scoped medicines & appointments; zero `/home` route collision on web; senior-accessible touch targets (`>= 44px`). |
| **4. Medicines & Adherence** | CRUD strictly isolated by RLS; Taken/Skipped/Later actions persist offline and sync idempotently on reconnect without duplicates. |
| **5. Android Reminders** | Exact alarms fire on physical Android 10+ device; survive reboot via `ReminderBootReceiver`; lock-screen notification exposes **zero** medicine names or dosages. |
| **6. Appointments** | Create, reschedule, and cancel mutate Neon with audit events; cross-patient access denied. |
| **7. Health Vault (R2)** | Private bucket only (no public URL); MIME allowlist (`PDF/PNG/JPEG/WebP`) + 10 MB cap enforced; `upload-url` → PUT → `HeadObject` `complete` → signed `GET` (≤ 300s) → soft delete all audited fail-closed. |
| **8. Family / Guardian** | Linking alone grants **zero** record access; guardian sees only consented resource categories; guardian-entered notes clearly labeled. |
| **9. Consent & Privacy** | Resource/purpose/expiry consent enforced server-side & in Postgres RLS; revocation immediately denies subsequent API & document download requests; `consent_events` immutable. |
| **10. Jiva AI** | Live OpenAI replies work on `/api/jiva` and `/skydive/query`; emergency symptoms escalate to `108/112`; diagnosis/dosage/substitution/injection prompts refused deterministically. |
| **11. Pharmacy Portal** | Hosted Vite SPA connects to live API; strict tenant isolation verified across two pharmacy partners; refill status transitions audited. |
| **12. Admin Portal** | Hosted Vite SPA enforces `ADMIN`-only RBAC (`403` for non-admin); partner verification & audit review live. |
| **13. Notifications & Escalation** | Missed-reminder/check-in escalations deliver real FCM push notifications without duplicate sends or PHI leakage. |
| **14. Database (Neon)** | 21 tables, 17 `FORCE RLS` tables, 36 policies, `ghealth_app` stays `NOBYPASSRLS`, 31/31 live Neon tests pass. |
| **15. Backend API** | Hosted HTTPS service returns `200` on `/api/v1/health` and `database: "connected"` on `/api/v1/health/ready`; `x-request-id` propagated; zero secrets in logs. |
| **16. CI/CD & APK** | Ubuntu `ci.yml` & `android-build.yml` stay green; `aapt2` confirms `com.genemax.ghealth` and `Jiya One`. |
| **17. Deployment & Monitoring** | Separate dev/staging/prod env vars; Vercel web + NestJS API connected; structured logs omit bodies/OTPs/tokens. |
| **18. Legal & Commercial** | Standalone Privacy Policy & Terms pages published; healthcare disclaimer visible; pilot feedback & deletion procedures active. |
