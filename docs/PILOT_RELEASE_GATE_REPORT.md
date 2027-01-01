# JIYA ONE — Final Integration & Controlled Pilot Release Gate

**Gate Date:** `2027-01-01`  
**Repository:** `thekolli-tech/Ashvins` (`main` @ `4d1750f`; implementation commit `22d9ce0`)  
**Android Release Candidate:** **`v0.1.19` (`versionCode: 20`)** — SHA-256 `2ac0c6ed840e8c95754e37b63ecaba31c5c46a20473ca302d823fe5451c94741`  
**Live Render API:** `https://jiya-one-api.onrender.com/api/v1` (**`dep-dcrialajnfac738sc220`** @ `99f2857`)

---

## 1. Ten-Gate Evidence Classification (`PASS` / `PARTIAL` / `BLOCKED` / `FAIL`)

| # | Gate | Classification | Concrete Evidence / Remaining Gap |
| :---: | :--- | :---: | :--- |
| 1 | **Code implementation** | **PASS** | M4.5 Steps 1–5 + M3 hardening + `v0.1.19` all committed (`22d9ce0`). API `18/18` (`60` tests), Mobile `12/12` (`53` tests), DB `schema.spec.ts` `6/6`, all `tsc`/`eslint`/`build` green. |
| 2 | **Production database readiness** | **BLOCKED** | Migration `0003_m4_5_notifications_foundation.sql` is authored & validated, **not yet applied** to JIYA ONE's Neon DB. Connected Neon MCP only holds unrelated projects (`vahni-bharata`, `property studio`), untouched. |
| 3 | **Backend deployment readiness** | **PARTIAL** | Render `dep-dcrialajnfac738sc220` (`99f2857`) is live (`/health/ready` `200`, `/health/metrics` `200`, `/internal/escalations/run` `503` fail-closed, auth `401`). Commits `dc32afe`–`22d9ce0` intentionally held until `0003` is applied on Neon. |
| 4 | **Notification delivery readiness** | **PARTIAL** | All 6 M4.5 layers are implemented & unit-tested (`EscalationSchedulerController` now calls `EscalationWorkerService.runConnectedSweep()` — empty-array gap **closed**). **Not yet production-deployed or physically verified:** awaits migration `0003` apply on Neon, `ESCALATION_CRON_SECRET` + `ESCALATION_WORKER_USER_ID`, Render deploy, and live FCM push receipt. |
| 5 | **Jiva readiness** | **PARTIAL** | Render `jivaOpenAi: "configured"` + prior live `201` emergency/benign **PASS**. Vercel guest emergency guardrail (`108/112`) → **`200`**. Authenticated web chat falls back to Render (`b864c2e`). **Guest general chat returns `502`** (6d-old stale Vercel `OPENAI_API_KEY`). |
| 6 | **Android physical QA** | **PARTIAL** | Redmi `25057RN09I` verified `v0.1.18`: in-place upgrades, `allowBackup="false"`, `POST_NOTIFICATIONS: granted=true`, single FCM token, `SCHEDULE_EXACT_ALARM: allow`, exact `window=0` firing (**`+81ms`**), auto next-day reschedule, `0` crashes. **Device currently unplugged:** `v0.1.19` install, reboot restoration, Notification Centre E2E, and Console FCM push receipt remain pending. |
| 7 | **Security and privacy** | **PARTIAL** | Zero secrets/PHI in repo or logs; RLS forced on new tables; allowlisted deep links; `allowBackup="false"`. **Open:** Firebase key `65fc90ef...` manual rotation (`RD-02`). |
| 8 | **Admin and Pharmacy operational readiness** | **BLOCKED** | Both portals live (`HTTP 200`), Firebase OTP + verbatim wrong-role RBAC rejections **PASS**. Blocked on owner-approved dedicated `ADMIN` & `PHARMACIST` accounts (`RD-04`). |
| 9 | **Controlled pilot readiness** | **PARTIAL** | Ready for **internal/synthetic-data pilot** on `v0.1.18`/`99f2857` (exact offline alarms, R2 Vault, Jiva Render). **Not yet cleared** for full M4.5 pilot traffic until `0003` Neon apply, Render deploy, and Redmi `v0.1.19` + reboot check pass. |
| 10 | **Public launch readiness** | **BLOCKED** | Blocked on `RD-02` key rotation, `RD-06` Firebase Blaze SMS OTP billing approval, `0003` migration, clinical safety review, DPDP legal sign-off, and full FCM push receipt. |

---

## 2. Owner Checklist — Migration `0003` & Production Activation Sequence

**Step 1 — Duplicate Pre-Check (read-only on JIYA ONE Neon DB):**
```sql
SELECT alert_id, recipient_id, channel, COUNT(*) AS cnt
FROM notification_deliveries
GROUP BY alert_id, recipient_id, channel
HAVING COUNT(*) > 1;
```
*(Must return `0` rows before Step 2. Migration `0003` is 100% additive and safe for existing `99f2857` code.)*

**Step 2 — Apply Migration `0003`:**
```bash
MIGRATION_DATABASE_URL="<jiya-one-owner-url>" pnpm --filter @g-health/database db:migrate --confirm-production
```

**Step 3 — Post-Migration Schema Verification (read-only):**
```sql
SELECT tablename, rowsecurity FROM pg_tables
WHERE tablename IN ('in_app_notifications', 'notification_preferences', 'notification_deliveries');
```
*(Confirm `rowsecurity = true` for all 3 tables.)*

**Step 4 — Deploy `main` to Render (`jiya-one-api`):**
- Verify `GET /api/v1/health/ready` → `200`, `GET /api/v1/health/metrics` → `200`, unauth `GET /api/v1/notifications` → `401`.

**Step 5 — Optional Env Activation (no secrets in Git):**
- **Mandatory for guest web Jiva:** Replace stale `OPENAI_API_KEY` in Vercel (`thekolli/ashvins`).
- **Optional on Render:** `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` (activates `/multi-exec` distributed limiter), `ESCALATION_CRON_SECRET` (also GitHub Actions secret), `SENTRY_DSN`.

---

## 3. Manual Redmi `v0.1.19` QA Checklist (Once Reconnected)

1. `adb install -r artifacts\jiya-one-v0.1.19-build20.apk` (do **not** clear data).
2. Confirm `versionCode=20`, `versionName=0.1.19`, `ALLOW_BACKUP` absent, `POST_NOTIFICATIONS: granted=true`, `SCHEDULE_EXACT_ALARM: allow`.
3. Launch app → confirm `0` crashes and existing reminders preserved in `dumpsys alarm` (`window=0`).
4. Open **Home → Inbox** → verify graceful error/empty state (or live inbox after `0003` apply & Render deploy).
5. Reboot phone → after unlock, run `adb shell dumpsys alarm` to confirm `ReminderBootReceiver` restored exact `window=0` alarms with zero duplicates.
6. Send one Firebase Console test message → verify lock-screen privacy (`Jiya One` generic text) and tap deep-link routing.
