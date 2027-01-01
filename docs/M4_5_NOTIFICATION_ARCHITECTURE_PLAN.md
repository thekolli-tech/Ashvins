# JIYA ONE — M4.5 Three-Tier Notification & Alarm Architecture Plan

**Date:** `2027-01-01`  
**Baseline:** `main` @ `57474ad` · Render `dep-dcri6aavcj2c73f9h4m0` · Android `v0.1.18` (`versionCode: 19`)  
**Prerequisite:** Existing offline Kotlin medicine alarms (`ReminderEngineModule` + `ReminderStore` + `AlarmManager`, verified `window=0` and `+81ms` precision on Redmi `25057RN09I`) **must remain completely independent of FCM and internet connectivity**.

---

## 1. Three Strictly Separated Tiers

| Tier | Responsibility | Transport / Storage | Independence Guarantee |
| :--- | :--- | :--- | :--- |
| **Tier 1: Normal App Notifications** | Appointments, Guardian alerts, Pharmacy refills, Health Vault shares, Jiva updates, Account notices, Care alerts | NestJS → Persistent Outbox → FCM → Android Notification Channels (`appointments`, `guardian`, `pharmacy`, `vault`, `jiva`, `account`, `care_alerts`) | Bounded retry + dead-letter; lock-screen-safe copy; zero PHI |
| **Tier 2: Offline Alarm-Style Medicine Reminders** | Daily/one-shot medicine reminders with exact `RTC_WAKEUP` timing, snooze/dismiss actions, sound/vibration settings, reboot recovery | Native Kotlin (`AlarmManager` + `ReminderStore` `SharedPreferences` + dedicated `medicine_alarms` channel + optional Android 14+ full-screen intent) | **100% offline; zero dependency on FCM, Redis, or Render** |
| **Tier 3: In-App Notification Centre** | Persistent inbox, unread badge, category filter, mark read / mark all read, archive/delete, deep links, quiet hours & category preferences | Postgres (`in_app_notifications` + `notification_preferences`, RLS-scoped) + authenticated REST API + mobile/web Inbox screen | Shared `event_id` deduplication across Tiers 1 & 3 |

---

## 2. Database Schema & Migrations (Additive, Non-Destructive)

1. **`notification_deliveries` hardening** (existing table in `packages/database/src/schema/reminders.ts`):
   - Add unique index `notification_deliveries_alert_recipient_channel_uq` on `(alert_id, recipient_id, channel)` to prevent concurrent duplicate `queued` inserts.
   - Add nullable retry metadata: `attempt_count`, `next_retry_at`, `last_error_code`, `event_id` (unique per logical event).
2. **`in_app_notifications`** (new table, RLS strictly by `recipient_id = current_user_id`):
   - `id`, `recipient_id`, `event_id`, `category`, `title`, `safe_body`, `deep_link`, `read_at`, `archived_at`, `created_at`.
   - Zero PHI stored in lock-screen-visible payloads.
3. **`notification_preferences`** (new table, RLS by `user_id = current_user_id`):
   - Per-category toggles (`appointments`, `guardian`, `pharmacy`, `vault`, `jiva`, `account`, `care_alerts`), `quiet_hours_start`, `quiet_hours_end`, `timezone`, `sound_enabled`, `vibration_enabled`.

---

## 3. Bounded Retry & Outbox Design

- **Claiming:** Worker (`POST /api/v1/internal/escalations/run`, guarded by `ESCALATION_CRON_SECRET`) selects due `queued`/`retryable` rows in small batches (`LIMIT 50`).
- **Backoff schedule:** `attempt 1` → immediate · `attempt 2` → `+2m` · `attempt 3` → `+10m` · `attempt 4` → `+30m` · terminal **`failed`** (no infinite retry storms).
- **Per-item isolation:** Each row runs inside a `try/catch`; errors log `error.name` / code only (no PHI, no FCM tokens).
- **Invalid FCM tokens:** Reuse `CareAlertsService`'s existing revocation (`pushToken = null`, `revokedAt = now`).
- **Quiet hours:** Non-urgent categories defer to end of quiet window; **urgent care alerts** and **Tier 2 offline medicine alarms** are never suppressed by quiet hours.

---

## 4. Implementation Sequence & Dependencies

1. **Step 1 (`1.5d`) — `SCHEMA & MIGRATION COMPLETE (awaits Neon apply)`:** Additive Drizzle schema (`packages/database/src/schema/reminders.ts`), migration [`0003_m4_5_notifications_foundation.sql`](../packages/database/migrations/0003_m4_5_notifications_foundation.sql) (unique `(alert_id, recipient_id, channel)`, retry columns, `notification_deliveries_update` RLS policy, `in_app_notifications`, `notification_preferences` with forced recipient-only RLS), and `schema.spec.ts` validation (`6/6` PASS). **Not yet executed against production Neon DB** — apply via `MIGRATION_DATABASE_URL=... pnpm --filter @g-health/database db:migrate --confirm-production`.
2. **Step 2 (`2d`) — `CODE COMPLETE (awaits migration 0003 apply & Render deploy)`:** Implemented `NotificationOutboxService` (idempotent `eventId` dedupe, bounded retry `0 → +2m → +10m → +30m → failed`, safe error classification, non-retry on `TIMEOUT_AMBIGUOUS`/`INVALID_TOKEN`, timezone-aware overnight quiet hours exempting `care_alerts`) + `NotificationCentreService` / `NotificationCentreController` (`GET /notifications`, `GET /notifications/unread-count`, `POST /notifications/:id/read`, `POST /notifications/read-all`, `DELETE /notifications/:id` soft-delete archive, `GET/PUT /notifications/preferences`). API **`17/17` suites, `56/56` tests PASS**. *(Migration `0003` remains **PENDING** execution against production Neon.)*
3. **Step 3 (`1.5d`) — `CODE COMPLETE (awaits migration 0003 apply before deploy)`:** Implemented `EscalationWorkerService` (RLS-scoped `discoverEligibleCareAlerts` + optimistic atomic claiming `processDuePushDeliveries` with bounded backoff, terminal `TIMEOUT_AMBIGUOUS`/`INVALID_TOKEN`, per-item failure isolation, zero-PHI logging) + `notification-payload.ts` (Android category channels & deep links, zero PHI). **Explicit note:** FCM does not guarantee exactly-once delivery across ambiguous network timeouts; retries apply only to definite retryable failures (`NETWORK_ERROR`, `UPSTREAM_5XX`). API **`18/18` suites, `60/60` tests PASS**. *(Do **not** deploy to live traffic until migration `0003` is applied on Neon.)*
4. **Step 4 (`1.5d`) — `CODE COMPLETE (ships in v0.1.19)`:** Added 7 lock-screen-private Android notification channels (`appointments`, `guardian`, `pharmacy`, `vault`, `jiva`, `account`, `care_alerts`) in `ReminderNotificationHelper.kt` (separate from offline `ghealth_reminders`) and allowlisted category/deep-link routing in `native-fcm.ts` (`native-fcm.spec.ts` PASS).
5. **Step 5 (`1.5d`) — `CODE COMPLETE (ships in v0.1.19; awaits migration 0003)`:** Implemented `notifications-api.ts` + In-App Notification Centre screen (`apps/mobile/app/(patient)/notifications.tsx`) with unread badge, mark read/all, soft-delete archive, category filters, preferences & quiet hours, loading/empty/error states, and `Inbox` button on `home.tsx` (`12/12` mobile suites, `53/53` tests PASS).
**Status Update (`2027-01-01`):** Migration **`0003_m4_5_notifications_foundation.sql`** is **APPLIED & LIVE-RLS-VERIFIED** on `ep-floral-block-brzj0x2l / ghealth` (`rls_enabled=true, rls_forced=true`, 5 indexes, 9 policies, `USER_B` `0/0/0`). Render **`dep-dcrio6flot8c73f8eso0`** (`7e85df4`) is **Live** with all 7 Notification Centre endpoints (`401` unauth) and connected escalation worker (`503` fail-closed).

6. **Step 6 — `LIVE ON RENDER (awaits cron env vars & FCM receipt)`:** Wired `EscalationSchedulerController.runSweep()` directly to `EscalationWorkerService.runConnectedSweep()` (eliminating the `[]` placeholder). Fails closed (`503`) unless both `ESCALATION_CRON_SECRET` and `ESCALATION_WORKER_USER_ID` are configured. Orchestrates: RLS discovery → idempotent `notification_deliveries` creation (`EscalationService`) → idempotent Tier 3 `in_app_notifications` creation (`NotificationOutboxService`) → atomic optimistic claim & FCM dispatch (`CareAlertsService`) → non-PHI summary. API **`18/18` suites, `61/61` tests PASS**.

**Total M4.5 Effort:** **`~8 engineering days`** (follows existing roadmap estimate).

---

## 5. Exact Environment Variable Reference (No Secrets Committed)

| Variable | Where to Set | Required / Optional | Purpose |
| :--- | :--- | :---: | :--- |
| `OPENAI_API_KEY` | **Vercel** (`thekolli/ashvins`, Production) | **Required for guest web Jiva** | Replace 6-day-old stale key with active `jiya-one-api` key so unauth guest chat returns `200` (auth web already falls back to Render) |
| `UPSTASH_REDIS_REST_URL` | **Render** (`jiya-one-api`) | Optional (free tier) | Activates `RedisRestAtomicCounterStore` (`rateLimiterMode: "redis_distributed"`) |
| `UPSTASH_REDIS_REST_TOKEN` | **Render** (`jiya-one-api`) | Optional (free tier) | Bearer token for Upstash REST endpoint |
| `ESCALATION_CRON_SECRET` | **Render** + **GitHub Actions Secret** | Optional until M4.5 cron active | Authenticates `POST /api/v1/internal/escalations/run` (`503` fail-closed while unset) |
| `SENTRY_DSN` | **Render** (`jiya-one-api`) | Optional | Enables error tracking flag in `/health/metrics` (`sentryConfigured: true`) |
