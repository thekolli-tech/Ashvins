# G-Health Authentication Architecture (Phase 1 MVP)

- **Identity Provider:** Firebase Authentication (Phone OTP — India `+91` default)
- **Backend Verification:** NestJS global `FirebaseAuthGuard` using `firebase-admin`
- **Database Runtime Role:** `ghealth_app` (`DATABASE_URL`, `NOBYPASSRLS`)

## Sequence Diagram

```mermaid
sequenceDiagram
  participant Mobile as Mobile App (Expo)
  participant Firebase as Firebase Auth
  participant API as NestJS API (/api/v1)
  participant DB as Neon PostgreSQL (ghealth_app)

  Mobile->>Firebase: Phone OTP verification (no hardcoded OTP)
  Firebase-->>Mobile: Signed Firebase ID Token (JWT)
  Mobile->>API: POST /api/v1/auth/session (Bearer ID Token)
  API->>Firebase: verifyIdToken(token, checkRevoked=true)
  Firebase-->>API: Verified uid, phone_number, iss, aud, sub
  API->>DB: Idempotent user lookup/create + transaction-local RLS context
  API->>DB: INSERT audit_events (USER_REGISTERED / AUTH_SESSION_ESTABLISHED)
  DB-->>API: AuthUserSummary + onboardingRequired
  API-->>Mobile: Session response
```

## Security Controls

- `FirebaseAuthGuard` runs globally (`APP_GUARD`). Only routes marked `@Public()` (e.g., `GET /api/v1/health`) bypass authentication.
- Tokens are verified with `checkRevoked = true`, validating signature, expiration, issuer, audience, subject, and verified `phone_number`.
- Client-supplied phone numbers, user IDs, or roles in request bodies are **never** trusted as proof of identity or privilege.
- Rate limiting is enabled globally via `ThrottlerGuard` (`60 req / 60s`), with tighter limits on guardian invitations (`10 req / 60s`).
- Sensitive tokens, OTPs, passwords, and push tokens are **redacted** from audit metadata and never logged.

## Logout vs. Token Revocation

- **Local logout** (`logout()`): signs out from Firebase client SDK, calls `POST /api/v1/auth/logout` (optionally revoking the device row & clearing FCM token), deletes `expo-secure-store` session metadata, and resets in-memory auth state.
- **Server token revocation**: `verifyIdToken(token, true)` rejects revoked refresh/ID tokens. Previously issued unexpired JWTs remain invalid immediately once Firebase revocation takes effect.

## Required Environment Variables

- **Backend:** `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, `FIREBASE_WEB_API_KEY`, `DATABASE_URL`
- **Mobile:** `EXPO_PUBLIC_FIREBASE_API_KEY`, `EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN`, `EXPO_PUBLIC_FIREBASE_PROJECT_ID`, `EXPO_PUBLIC_API_BASE_URL`
- **Android native build:** `google-services.json` (git-ignored, never committed) + SHA-1/SHA-256 fingerprints registered in Firebase Console.
