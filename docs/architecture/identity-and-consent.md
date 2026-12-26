# G-Health Identity, Guardian Linking & Consent Foundation

## Patient Onboarding Flow

- Verified users call `GET /api/v1/users/me/onboarding` to resume or check status.
- `POST /api/v1/users/me/onboarding/complete` validates fields via `completeOnboardingSchema` (Zod):
  - `fullName`, `dateOfBirth` (past `YYYY-MM-DD`), `preferredLanguage` (`en` | `kn`), `timezone` (valid IANA, default `Asia/Kolkata`), optional emergency contact.
- Sets `patient_profiles.onboarding_completed_at` and writes a fail-closed `audit_events` entry.

## Guardian Invitation & Linking Flow

1. **Patient invites** (`POST /api/v1/guardians/invitations`): creates `guardian_links` row with `status = 'invited'`, `guardian_phone` (E.164), `expires_at` (default 72h). Self-invites and duplicate active/pending invites are rejected.
2. **Guardian authenticates** via Firebase Phone OTP.
3. **RLS visibility**: `guardian_links_select` allows the invitee to view *only* pending invitations matching their verified `app.user_phone` or `guardian_user_id`.
4. **Accept / Reject** (`POST /api/v1/guardians/invitations/accept` | `/reject`): checks status, expiry, revocation, and verified phone ownership. Accepting activates the link and assigns the `GUARDIAN` role.
5. **Consent boundary**: Accepting a guardian link grants **zero** access to `health_documents`, `medicine_plans`, or `appointments`. The patient must create an explicit, purpose-specific, resource-specific `consent_grants` row.
6. **Revocation** (`DELETE /api/v1/guardians/relationships/:id`): patient sets `status = 'revoked'`, `revoked_at = now()`, immediately blocking future guardian access via RLS.

## Device & Session Management

- `app_devices` stores `device_id`, `platform` (`android` | `ios` | `web`), optional `device_name`, `app_version`, `push_token`, `last_seen_at`, and `revoked_at`.
- FCM push tokens are **never** treated as authentication credentials and are redacted from audit logs.
- Every device registration, update, and revocation is scoped to the authenticated owner and audited fail-closed.
