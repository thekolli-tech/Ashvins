# G-Health Authorization & RLS Architecture (Phase 1 MVP)

## Role Matrix

| Role | Self-assignable at signup? | Health Record Access |
| --- | --- | --- |
| `PATIENT` | Yes (default) | Own records only (`patient_profiles.user_id = app.user_id`) |
| `GUARDIAN` | Yes (or on invite accept) | **Denied by default.** Requires active `guardian_links` **AND** active, unexpired, resource-specific `consent_grants` |
| `ADMIN` | **No** (trusted provisioning only) | Audited administrative access |
| `SUPPORT_AGENT` | **No** (trusted provisioning only) | `support_tickets` only — **no** health-record access |
| Partner roles | **No** | Scoped to active `partner_members` (future phase) |

## Server-Side Enforcement

1. `FirebaseAuthGuard` resolves `users` and active `user_roles` from PostgreSQL — never from client payloads.
2. `RolesGuard` enforces `@Roles(...)` metadata and rejects unauthorized callers with `403 Forbidden`.
3. `DatabaseService.withRls(...)` wraps protected database operations in a transaction using `set_config(..., true)` (transaction-local GUCs: `app.user_id`, `app.user_roles`, `app.partner_ids`, `app.user_phone`).
4. Context clears automatically on `COMMIT` / `ROLLBACK`, preventing connection-pool identity leakage across requests.
5. `POST /api/v1/admin/users/:userId/roles` is restricted to `@Roles('ADMIN')` and writes an immutable `audit_events` record within the same transaction.
