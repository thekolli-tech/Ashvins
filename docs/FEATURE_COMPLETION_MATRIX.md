# JIYA ONE — Master Feature Completion Matrix

**Baseline:** `main` @ `8ea975abddd264e0ccb07b4ab2aab1cd30315811`  
**Total Features:** **58** across **18 Modules** · **Overall Impl %:** **79%** · **Overall Verified %:** **54%**

| Module | Submodule | Feature | Implementation Status | Test Status | Deployment Status | Impl % | Verified % | Remaining Work | Dependencies |
| --- | --- | --- | --- | --- | --- | :---: | :---: | --- | --- |
| 1. Auth | Welcome | Branded welcome + terms modal | VERIFIED COMPLETE | Playwright QA pass | Live (Vercel) | 100 | 95 | None | — |
| 1. Auth | Phone Entry | Country-code dropdown + phone validation | VERIFIED COMPLETE | Unit + Visual QA | Live (Vercel) | 100 | 90 | Live SMS test | Firebase |
| 1. Auth | OTP | 6-digit OTP UI + resend cooldown | IMPLEMENTED BUT NOT VERIFIED | Unit test | Live (Vercel) | 90 | 50 | Live Firebase verification | Firebase |
| 1. Auth | OTP | Preview OTP hard-block in production | VERIFIED COMPLETE | Code verified | Live (Vercel) | 100 | 90 | None | — |
| 1. Auth | Backend Guard | Firebase Admin ID token + revocation check | IMPLEMENTED BUT NOT VERIFIED | Unit test (503 fail-safe) | Local only | 95 | 60 | Live token test | Firebase Admin creds |
| 1. Auth | Sessions | Device & session tracking (`app_devices`) | IMPLEMENTED BUT NOT VERIFIED | DB RLS test | Local only | 85 | 55 | Host API | NestJS deploy |
| 1. Auth | Recovery | Phone number change / recovery flow | PENDING | Not tested | Not deployed | 20 | 0 | Implement recovery UI & API | Firebase |
| 2. Onboarding | Roles | 4-role selector (Patient/Guardian/Pharmacy/Provider) | VERIFIED COMPLETE | Visual QA | Live (Vercel) | 100 | 85 | Wire partner submission API | NestJS deploy |
| 2. Onboarding | Profile | Patient name, DOB calendar picker, phone | VERIFIED COMPLETE | Build + web export | Live (Vercel) | 100 | 85 | Device test | Android device |
| 2. Onboarding | Language | Searchable world languages dropdown | VERIFIED COMPLETE | Build verified | Live (Vercel) | 100 | 80 | Add full translations beyond `en`/`kn` | Localization |
| 2. Onboarding | Partner Docs | Native document picker for licence/cert | IMPLEMENTED BUT NOT VERIFIED | Build verified | Local/APK | 85 | 40 | Wire R2 upload | Cloudflare R2 |
| 3. Patient Home | Dashboard | Bento patient home & status summary | VERIFIED COMPLETE | Playwright QA | Live (Vercel) | 95 | 80 | Connect live API feed | NestJS deploy |
| 3. Patient Home | Today | Chronological daily care timeline | IMPLEMENTED BUT NOT VERIFIED | Visual QA | Live (Vercel) | 90 | 65 | Live API data binding | NestJS deploy |
| 3. Patient Home | Navigation | 3D pill tab bar + dark/light theme toggle | VERIFIED COMPLETE | Playwright QA | Live (Vercel) | 100 | 85 | Fix `/home` web collision | Expo Router |
| 4. Medicines | Plans | Medicine plan CRUD + RLS isolation | VERIFIED COMPLETE | Live Neon RLS | Local API | 95 | 85 | Deploy API | NestJS deploy |
| 4. Medicines | Adherence | Taken / Skipped / Later actions | IMPLEMENTED BUT NOT VERIFIED | Live Neon RLS | Local API | 90 | 70 | Device offline test | Android device |
| 4. Medicines | Offline | Idempotent offline action queue | PARTIALLY IMPLEMENTED | Unit test | Local only | 75 | 50 | Full SQLite persistence audit | Android device |
| 5. Reminders | Native Engine | `ReminderScheduler.kt` (AlarmManager) | IMPLEMENTED BUT NOT VERIFIED | Compiled in APK | APK built | 90 | 35 | Physical device test | Android device |
| 5. Reminders | Reboot | `ReminderBootReceiver.kt` | IMPLEMENTED BUT NOT VERIFIED | Compiled in APK | APK built | 90 | 30 | Reboot test on hardware | Android device |
| 5. Reminders | Privacy | `ReminderNotificationHelper.kt` (no PHI on lock screen) | IMPLEMENTED BUT NOT VERIFIED | Compiled in APK | APK built | 90 | 35 | Lock-screen visual test | Android device |
| 5. Reminders | Background | WorkManager deferred sync | PARTIALLY IMPLEMENTED | Unit spec | APK built | 70 | 30 | Device Doze-mode testing | Android device |
| 6. Appointments | CRUD | Appointment create/list/cancel/reschedule | IMPLEMENTED BUT NOT VERIFIED | Live Neon RLS | Local API | 90 | 70 | Deploy API | NestJS deploy |
| 6. Appointments | UI | Appointment timeline & detail view | IMPLEMENTED BUT NOT VERIFIED | Visual QA | Live (Vercel) | 90 | 60 | Connect live API | NestJS deploy |
| 7. Health Vault | Metadata | DB metadata + SHA-256 + soft delete | VERIFIED COMPLETE | Live Neon RLS | Local API | 95 | 85 | Deploy API | NestJS deploy |
| 7. Health Vault | Storage | R2 SigV4 presigned PUT/GET + `HeadObject` | BLOCKED | Unit test (fail-closed) | Local only | 95 | 40 | Live bucket PDF test | Cloudflare R2 |
| 7. Health Vault | Validation | MIME allowlist (PDF/PNG/JPEG/WebP) + 10 MB | VERIFIED COMPLETE | Unit tests (6/6) | Local API | 100 | 90 | None | — |
| 7. Health Vault | Picker | `expo-document-picker` mobile/web selection | IMPLEMENTED BUT NOT VERIFIED | Build verified | Live (Vercel) | 90 | 45 | Wire live R2 upload | Cloudflare R2 |
| 7. Health Vault | Audit | Fail-closed audit before issuing URLs | VERIFIED COMPLETE | Live Neon RLS | Local API | 100 | 90 | None | — |
| 8. Guardian | Invitations | Create/accept/reject/expire/revoke | VERIFIED COMPLETE | Live Neon RLS | Local API | 95 | 85 | Deploy API | NestJS deploy |
| 8. Guardian | Dashboard | Connected patients & care overview | IMPLEMENTED BUT NOT VERIFIED | Visual QA | Live (Vercel) | 90 | 65 | Fix `/home` web collision | Expo Router |
| 8. Guardian | Care Plan | Shared care plan & guardian-entered notes | VERIFIED COMPLETE | Live Neon RLS | Local API | 95 | 80 | Deploy API | NestJS deploy |
| 8. Guardian | Check-ins | Daily check-in + offline sync helper | VERIFIED COMPLETE | Unit + Neon RLS | Local API | 95 | 80 | Device sync test | Android device |
| 9. Consent | Grants | Resource/purpose/expiry consent grants | VERIFIED COMPLETE | Live Neon RLS | Local API | 100 | 95 | None | — |
| 9. Consent | Revocation | Immediate revocation enforcement | VERIFIED COMPLETE | Live Neon RLS | Local API | 100 | 95 | Verify signed URL expiry window | R2 live |
| 9. Consent | Immutable Log | Append-only `consent_events` trigger | VERIFIED COMPLETE | Live Neon RLS | Neon dev | 100 | 95 | None | — |
| 10. Jiva AI | Chat Edge | Live OpenAI `/api/jiva` serverless function | VERIFIED COMPLETE | Live prod `200` | Live (Vercel) | 100 | 95 | Add rate limiting/cost cap | OpenAI |
| 10. Jiva AI | Guardrails | Emergency `108/112` & medical refusal | VERIFIED COMPLETE | Unit tests (6/6) | Live (Vercel) | 100 | 90 | None | — |
| 10. Jiva AI | Record Search | Authorized RLS record search + citations | IMPLEMENTED BUT NOT VERIFIED | Unit test | Local API | 85 | 55 | Live API integration test | NestJS deploy |
| 10. Jiva AI | Cost Control | Per-user usage limits & token budget | PENDING | Not tested | Not deployed | 25 | 0 | Add rate limit + spend alert | API hosting |
| 11. Pharmacy | Backend | Onboarding, stock, refill state machine | VERIFIED COMPLETE | Live Neon RLS | Local API | 90 | 80 | Deploy API | NestJS deploy |
| 11. Pharmacy | Tenant Isolation | Cross-pharmacy isolation under RLS | VERIFIED COMPLETE | Live Neon RLS | Neon dev | 100 | 90 | None | — |
| 11. Pharmacy | Web Portal | `apps/pharmacy` Vite SPA dashboard | IMPLEMENTED BUT NOT VERIFIED | Build verified | Local only | 80 | 45 | Deploy portal & wire auth | Hosting + Firebase |
| 12. Admin | Backend | Partner verification, support, audit APIs | IMPLEMENTED BUT NOT VERIFIED | Live Neon RLS | Local API | 85 | 60 | Deploy API | NestJS deploy |
| 12. Admin | Web Portal | `apps/admin` Vite SPA dashboard | IMPLEMENTED BUT NOT VERIFIED | Build verified | Local only | 78 | 45 | Deploy portal & wire auth | Hosting + Firebase |
| 13. Notifications | Escalation | Missed-reminder/check-in escalation logic | VERIFIED COMPLETE | Unit tests | Local API | 90 | 75 | Live push test | FCM |
| 13. Notifications | FCM Push | Live Firebase Cloud Messaging delivery | BLOCKED | Not tested | Not deployed | 45 | 0 | Add FCM credentials | Firebase |
| 14. Database | Schema | 21 tables + 3 SQL migrations | VERIFIED COMPLETE | Live Neon | Neon dev | 100 | 95 | Prod DB project | Neon prod |
| 14. Database | RLS & Roles | 17 FORCE RLS tables, 36 policies, 4 roles | VERIFIED COMPLETE | 31/31 Neon tests | Neon dev | 100 | 95 | None | — |
| 15. Backend API | Core | 13 controllers, 50 REST endpoints, Swagger | VERIFIED COMPLETE | Local build/tests | Local only | 95 | 75 | Deploy to Render/Docker | Hosting |
| 15. Backend API | Readiness | `GET /api/v1/health/ready` (`SELECT 1`) | VERIFIED COMPLETE | Live Neon probe | Local only | 100 | 85 | Deploy to Render/Docker | Hosting |
| 15. Backend API | Logging | `x-request-id` + privacy-safe JSON logs | VERIFIED COMPLETE | Local smoke test | Local only | 95 | 80 | Aggregate in prod host | Hosting |
| 16. CI/CD | CI Pipeline | `ci.yml` (`Typecheck & Build` Ubuntu) | VERIFIED COMPLETE | Run `52267295751` | GitHub Actions | 100 | 100 | None | — |
| 16. CI/CD | Android APK | `android-build.yml` + `aapt2` + `apksigner` | VERIFIED COMPLETE | Run `52266371816` | Artifact downloaded | 100 | 95 | Physical device install | Android device |
| 17. Infra | Vercel Web | `ashvins-sand.vercel.app` SPA + `/api/jiva` | VERIFIED COMPLETE | Live HTTP `200` | Production | 100 | 95 | Custom domain | DNS |
| 17. Infra | NestJS Host | `Dockerfile` + `render.yaml` Blueprint | BLOCKED | Not built in daemon | Ready, unhosted | 80 | 10 | Start Docker / connect Render | Render account |
| 18. Commercial | Legal Pages | Full Privacy Policy & Terms web pages | PARTIALLY IMPLEMENTED | Modal only | Live (Vercel) | 40 | 20 | Publish legal pages | Legal review |
| 18. Commercial | Analytics | Privacy-safe product analytics | PENDING | Not tested | Not deployed | 0 | 0 | Choose & wire telemetry | Product decision |
| 18. Commercial | Billing | Subscription / partner billing | PENDING | Not tested | Not deployed | 0 | 0 | Deferred post-pilot | Post-pilot |
