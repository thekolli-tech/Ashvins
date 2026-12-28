# JIYA ONE — Prioritized Product Roadmap

**Baseline:** `main` @ `8ea975abddd264e0ccb07b4ab2aab1cd30315811`

## Phase A — Pilot Activation (Immediate Blockers)
1. **Host NestJS API (`apps/api`)**: Connect `render.yaml` (Singapore region) with Neon `DATABASE_URL` (`ghealth_app`), verify live `GET /api/v1/health/ready` returns `database: "connected"`, and set `EXPO_PUBLIC_API_BASE_URL` on Vercel.
2. **Activate Firebase Phone Auth**: Provision `jiya-one-dev/staging/prod`, register `com.genemax.ghealth` with debug SHA-1 `5e8f16062ea3cd2c4a0d547876baa6f38cabf625`, install `google-services.json`, and run live SMS OTP end-to-end tests.
3. **Activate Cloudflare R2 Private Vault**: Provision private buckets, scoped S3 tokens, and CORS; execute synthetic PDF upload → `complete` → download → revoke consent → soft delete test.
4. **Physical Android Runtime QA**: Install `artifacts/apk/app-debug.apk` on Android 10+ devices; verify AlarmManager exact alarms, lock-screen privacy, reboot recovery, and notification channels.

## Phase B — Pilot Hardening (30–50 Bengaluru Families)
5. Fix `/home` Expo Router web collision between Patient and Guardian layouts.
6. Deploy `apps/admin` and `apps/pharmacy` Vite portals with live API & auth wiring.
7. Enable live FCM push notifications for guardian escalation alerts.
8. Add rate limiting & spend guardrails to `api/jiva.ts` and publish standalone Privacy Policy / Terms pages.
9. Run signed release APK/AAB build pipeline (`assembleRelease` / Play Console internal testing track).

## Phase C — Post-Pilot Growth & Commercial Readiness
10. Phone number change / account recovery flows.
11. Expanded Indian language packs beyond English & Kannada.
12. Privacy-safe product analytics & operational alerting (Pager/Slack/email).
13. Partner billing/subscriptions and hospital/lab operational portals (Phase 2).
14. iOS companion build using the existing Expo architecture.
