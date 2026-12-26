# ADR 0001 — Phase 1 Locked Architecture Decisions

Status: **Accepted**  
Owner: Genemax IT Solution Private Limited

| Decision | Locked Default |
| --- | --- |
| Mobile platforms | Android only for Phase 1; architecture remains iOS-compatible |
| Mobile framework | React Native + Expo prebuild + custom development builds (no Expo Go for production reminders) |
| Authentication | Firebase Authentication (phone OTP) |
| Backend auth | NestJS JWT verification via Firebase Admin SDK |
| Local database | SQLite on Android |
| Reminder scheduling | Native Android Kotlin `AlarmManager` (exact) + `WorkManager` (deferred sync) |
| Cloud database | Neon PostgreSQL with Drizzle ORM |
| File storage | Cloudflare R2 private buckets with short-lived signed access |
| AI layer | OpenAI API behind provider-independent Skydive service |
| STT/TTS | Deferred; provider interfaces defined, Android speech services first |
| Languages | Kannada (`kn`) and English (`en`) at launch |
| Deployment | Separate `development`, `staging`, and `production` environments |

## Non-Negotiable Architectural Rules

1. Mobile apps never connect directly to Neon or Cloudflare R2 using privileged credentials.
2. All sensitive operations pass through the NestJS backend.
3. The backend enforces authorization, consent checks, and fail-closed audit logging.
4. R2 objects stay private; document downloads require freshly authorized short-lived signed URLs.
5. Skydive accesses records only through approved backend functions — never unrestricted DB access.
6. Patient and guardian experiences share business logic with separate permission-aware interfaces.
7. Future partner portals (pharmacy, doctor, clinic, hospital, lab) use this same backend and database.
8. Lock-screen notifications never display medicine names, diagnoses, or sensitive health details.
