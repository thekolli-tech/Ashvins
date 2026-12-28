# JIYA ONE — Deployment & Environment Configuration

Product: **JIYA ONE** (*Care, connected.*) · AI Companion: **Jiva** · Owner: **Genemax IT Solution Private Limited**

## Environments

| Environment | `APP_ENV` / `EXPO_PUBLIC_APP_ENV` | Purpose | Preview OTP (`123456`) |
| --- | --- | --- | --- |
| **Development** | `development` | Local engineering & automated tests | Allowed only when `__DEV__` is true or `EXPO_PUBLIC_ENABLE_PREVIEW_OTP=true` |
| **Staging** | `staging` | Pre-production QA on Vercel Preview / staging API | Allowed only if explicitly set and `firebaseConfigured` is `false` |
| **Production** | `production` | Live patient/guardian/partner traffic | **Hard-blocked in code** (never allowed, even if flag is set) |

## Server-Side Secrets (NestJS API / Vercel Serverless)

Never prefix server secrets with `EXPO_PUBLIC_` or `VITE_`. Never commit `.env`.

### Neon PostgreSQL
- `DATABASE_URL` — Restricted runtime role (`ghealth_app`, `NOBYPASSRLS`, RLS enforced)
- `MIGRATION_DATABASE_URL` — Migration role (`ghealth_migrator`, CI/migrations only)
- `AUDIT_DATABASE_URL` — Optional read-only audit role (`ghealth_audit_reader`)

### Firebase Admin SDK (Backend)
- `FIREBASE_PROJECT_ID`
- `FIREBASE_CLIENT_EMAIL`
- `FIREBASE_PRIVATE_KEY` (PEM key with `\n` escapes)
- `FIREBASE_WEB_API_KEY` (server-side verification utilities if needed)

### Cloudflare R2 (Private Health Vault — No Public Bucket URLs)
- `R2_ACCOUNT_ID`
- `R2_ACCESS_KEY_ID`
- `R2_SECRET_ACCESS_KEY`
- `R2_BUCKET_NAME` (private bucket; no public access enabled)
- `R2_SIGNED_URL_TTL_SECONDS` (max `300`, i.e., 5 minutes)

### OpenAI / Jiva (Server-Side Only)
- `OPENAI_API_KEY` (server-only — **never** expose to mobile/web clients)
- `OPENAI_MODEL` (default `gpt-4o-mini`)
- `SKYDIVE_PROVIDER` (`openai` or `deterministic`)

### API Networking
- `PORT` (default `3000`)
- `API_PREFIX` (default `api/v1`)
- `CORS_ORIGINS` (comma-separated allowed origins per environment)

## Client-Side Public Configuration

### Mobile / Expo Web (`apps/mobile`)
- `EXPO_PUBLIC_API_BASE_URL` — Backend REST API base URL (e.g., `https://api.jiyaone.example/api/v1`)
- `EXPO_PUBLIC_APP_ENV` — `development` | `staging` | `production`
- `EXPO_PUBLIC_FIREBASE_API_KEY`
- `EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN`
- `EXPO_PUBLIC_FIREBASE_PROJECT_ID`
- `EXPO_PUBLIC_ENABLE_PREVIEW_OTP` — **Development/Staging only**. Automatically ignored when `EXPO_PUBLIC_APP_ENV=production` or `NODE_ENV=production`.

### Admin & Pharmacy Portals (`apps/admin`, `apps/pharmacy`)
- `VITE_API_BASE_URL`
- `VITE_APP_ENV`

## Vercel Routing Contract (`vercel.json`)
- `/api/(.*)` is handled exclusively by Vercel serverless functions (`api/jiva.ts`).
- All other routes rewrite via `{ "source": "/((?!api/).*)", "destination": "/index.html" }`.
- Ensure **Production** env vars on Vercel do **not** contain `EXPO_PUBLIC_ENABLE_PREVIEW_OTP=true`.
