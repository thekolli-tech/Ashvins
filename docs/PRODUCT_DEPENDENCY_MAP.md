# JIYA ONE — Product Dependency Map

**Baseline:** `main` @ `8ea975abddd264e0ccb07b4ab2aab1cd30315811`

```mermaid
flowchart TD
  DB["14. Neon PostgreSQL + RLS (31/31 Verified)"] --> API["15. NestJS API (50 Endpoints)"]
  API --> HOST["17. Hosted API (Render/Docker - Pending)"]
  FB["1. Firebase Phone Auth & Admin SDK (Blocked)"] --> HOST
  R2["7. Cloudflare R2 Private Bucket (Blocked)"] --> HOST
  HOST --> MOB["2-6. Mobile Patient Flows"]
  HOST --> GUARD["8-9. Guardian Care & Consent"]
  HOST --> PHARM["11. Pharmacy Portal"]
  HOST --> ADMIN["12. Admin Portal"]
  HOST --> JIVA["10. Jiva Authorized Record Search"]
  FB --> FCM["13. FCM Push Escalations (Blocked)"]
  APK["16. Android Debug APK (Verified Built)"] --> DEV["5. Physical Device Reminder QA"]
  DEV --> PILOT["Pilot Go-Live (30-50 Bengaluru Families)"]
  HOST --> PILOT
  FB --> PILOT
  R2 --> PILOT
  LEGAL["18. Privacy Policy & Terms Pages"] --> PILOT
  PILOT --> COMM["P2/P3: Recovery, Analytics, Billing"]
```

## Critical Path Order
1. **Foundation (Complete):** Neon PostgreSQL schema + 17 `FORCE RLS` tables + NestJS API + Green Ubuntu CI & APK build.
2. **External Activation (Blocking Pilot):** Deploy NestJS (`render.yaml`) + Activate Firebase Auth + Activate Cloudflare R2 private bucket.
3. **Device Verification (Blocking Pilot):** Sideload `artifacts/apk/app-debug.apk` on Android hardware and verify AlarmManager, reboot recovery, and lock-screen privacy.
4. **Operational Launch:** Fix `/home` web route collision, host Admin & Pharmacy portals, publish legal pages, and enable FCM push notifications.
