# Android Permissions Documentation — G-Health (Phase 1 MVP)

Managed reproducibly in [`apps/mobile/app.json`](../../apps/mobile/app.json) so `expo prebuild --platform android` produces the exact least-privilege manifest.

## Retained Permissions

| Permission | Reason | Policy / Runtime Notes |
| --- | --- | --- |
| `android.permission.INTERNET` | REST API communication (NestJS), Firebase Auth OTP, push token sync, Health Vault uploads/downloads. | Normal permission; granted at install time. |
| `android.permission.POST_NOTIFICATIONS` | Local scheduled medicine/appointment reminders and guardian alerts (lock-screen safe text only). | Runtime permission required on Android 13+ (API 33+). |
| `android.permission.RECEIVE_BOOT_COMPLETED` | Re-register native Kotlin `AlarmManager` reminder alarms after device restart. | Normal permission; cannot recover from explicit user force-stop until next launch. |
| `android.permission.SCHEDULE_EXACT_ALARM` | Exact-time medicine reminders via native Android `AlarmManager`. | Special app access on Android 12+/14+. If denied, app must explain degraded reminder timing and fall back gracefully. Subject to Play Store policy declaration for health/reminder apps. |
| `android.permission.VIBRATE` | Haptic alert feedback on scheduled reminder notifications. | Normal permission; granted at install time. |

## Blocked (Removed) Permissions

The following permissions were auto-added by the default React Native / Expo Android template and are **not** required by any Phase 1 dependency or feature:

| Permission | Reason Blocked |
| --- | --- |
| `android.permission.READ_EXTERNAL_STORAGE` | Deprecated on Android 13+. Future Health Vault uploads will use the Android System Photo Picker / Storage Access Framework (`ACTION_OPEN_DOCUMENT`), which requires no broad storage permission. |
| `android.permission.WRITE_EXTERNAL_STORAGE` | Deprecated on Android 10+ scoped storage; not needed for Phase 1. |
| `android.permission.SYSTEM_ALERT_WINDOW` | Only used for React Native dev overlay on debug builds; must not be requested by production apps. |
