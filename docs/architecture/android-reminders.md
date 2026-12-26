# Android Native Reminder Engine Architecture (Phase 1)

## Separation of Responsibilities

- **Exact Reminder Timing:** Native Android `AlarmManager` (Kotlin module wired via Expo prebuild custom development build — **not** Expo Go).
- **Deferred Background Sync:** `WorkManager` syncs local SQLite `reminder_occurrences` actions (`taken`, `skipped`, `later`) back to `POST /api/v1/medicines/occurrences/action` using unique `idempotency_key` values.
- **Recovery Receivers:** Re-registers active alarms from SQLite on:
  - `BOOT_COMPLETED` (phone restart)
  - `TIME_SET` (device clock changed)
  - `TIMEZONE_CHANGED` (timezone changed)
  - `MY_PACKAGE_REPLACED` (app update)

## Lock-Screen Privacy Rule

Every local notification strictly displays:

- **Title:** `G-Health`
- **Body:** `You have a scheduled reminder. Open G-Health to view the details.`

Medicine names, diagnoses, report results, and sensitive health details are **never** shown on the lock screen.

## Policy & Force-Stop Limitations

1. **Exact alarm permission (`SCHEDULE_EXACT_ALARM`):** Varies by Android version and Play Store policy. When denied, the app clearly informs the user of degraded reminder timing and schedules inexact alarms.
2. **Force-stop limitation:** If a user explicitly force-stops G-Health in Android Settings, Android blocks alarms and `WorkManager` until the user reopens the app. G-Health must **never** claim guaranteed delivery after a force-stop.
