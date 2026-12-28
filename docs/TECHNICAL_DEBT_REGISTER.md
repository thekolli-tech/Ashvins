# JIYA ONE — Technical Debt & Risk Register

**Baseline:** `main` @ `8ea975abddd264e0ccb07b4ab2aab1cd30315811`

| ID | Severity | Area | Description | Evidence / Path | Remediation |
| --- | :---: | --- | --- | --- | --- |
| **TD-01** | **CRITICAL** | Auth | Firebase credentials absent (`FIREBASE_*`, `EXPO_PUBLIC_FIREBASE_*`, `google-services.json`); live SMS OTP blocked | `apps/api/src/modules/auth/firebase-admin.service.ts` | Register `com.genemax.ghealth` with SHA-1 `5e8f16062ea3cd2c4a0d547876baa6f38cabf625` & supply env vars |
| **TD-02** | **CRITICAL** | Hosting | NestJS API (`apps/api`) is not deployed to a live host; Vercel only serves Expo SPA + `/api/jiva` | `GET /api/v1/health/ready` → `404` on Vercel | Connect `render.yaml` on Render free tier or container host |
| **TD-03** | **CRITICAL** | Storage | Cloudflare R2 credentials absent; Health Vault cannot execute live PDF upload/download | `apps/api/src/modules/health-documents/r2-storage.service.ts` | Provision private R2 bucket, CORS, scoped API token & run synthetic E2E |
| **TD-04** | **HIGH** | Android | No physical device / emulator runtime testing completed for AlarmManager & reboot recovery | `artifacts/apk/app-debug.apk` (validated, un-run) | Sideload APK onto Android 10+ phone & verify reminders + `logcat` |
| **TD-05** | **HIGH** | Routing | Patient and Guardian `home.tsx` both resolve to `/home` on Expo Web | `apps/mobile/app/(patient)/home.tsx`, `apps/mobile/app/(guardian)/home.tsx` | Rename routes to `/patient-home` and `/guardian-home` (or nested paths) |
| **TD-06** | **MEDIUM** | CI/Repo | GitHub repository URL is still `thekolli-tech/Ashvins.git` and Vercel project is `ashvins` | `git remote -v` | Rename repo/project to `jiya-one` when convenient |
| **TD-07** | **MEDIUM** | AI Cost | `/api/jiva` lacks per-user rate limiting, auth check, and OpenAI spend cap | `api/jiva.ts` | Add Upstash/IP rate limit + token budget before public launch |
| **TD-08** | **MEDIUM** | Testing | API Jest occasionally emits worker exit notice under parallel load (0 open handles in `--runInBand`) | `apps/api` Jest output | Investigate async module teardown or set `maxWorkers` in Jest config |
| **TD-09** | **MEDIUM** | Notifications | Firebase Cloud Messaging (FCM) push delivery not yet wired to live credentials | `apps/api/src/modules/notifications/escalation.service.ts` | Configure FCM service account + device token test |
| **TD-10** | **LOW** | Localization | World language dropdown lists all languages, but full UI translations only exist for `en` and `kn` | `packages/localization` | Add translation packs per pilot language demand |
| **TD-11** | **LOW** | Naming | Internal package scope (`@g-health/*`), Android ID (`com.genemax.ghealth`), and DB roles (`ghealth_*`) retain legacy names | `package.json`, `apps/mobile/app.json` | Intentional for stability; keep until major version bump |
| **TD-12** | **LOW** | Legal | Terms of Use & Privacy Policy links lack dedicated standalone legal pages | `apps/mobile/app/(auth)/welcome.tsx` | Publish reviewed legal pages before public pilot |
