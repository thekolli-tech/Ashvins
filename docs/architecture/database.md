# G-Health Database Architecture (Phase 1 MVP)

Canonical package: [`packages/database/`](../../packages/database/) (`@g-health/database`)  
Database engine: **Neon PostgreSQL (18)** · ORM: **Drizzle ORM + Drizzle Kit** · Security: **Forced RLS + Append-Only Audit Ledger**.

## Neon Development Project Configuration (No Secrets)

| Setting | Value |
| --- | --- |
| Project name | `g-health-dev` |
| Project ID | `curly-sound-90933053` |
| Region | AWS Asia Pacific 1 (Singapore) / `aws-ap-southeast-1` *(nearest region to Bengaluru, India available on Neon)* |
| Database name | `ghealth` |
| Postgres version | `18` |
| Primary compute endpoint | `ep-floral-block-brzj0x2l` |
| Owner role | `ghealth_owner` *(initial role setup only — never used by app runtime)* |

> **Never** commit `.env`, passwords, connection strings, or API keys.

## Required Environment Variable Names

| Variable | Role | Purpose |
| --- | --- | --- |
| `NEON_OWNER_DATABASE_URL` | `ghealth_owner` | Local initial role setup only (optional after roles exist) |
| `MIGRATION_DATABASE_URL` | `ghealth_migrator` | Drizzle migrations & dev seeding (**never** used in API runtime) |
| `DATABASE_URL` | `ghealth_app` | NestJS backend runtime (`NOBYPASSRLS`, least privilege) |
| `AUDIT_DATABASE_URL` | `ghealth_audit_reader` | Optional read-only compliance/audit queries |

## Entity Relationship Diagram

```mermaid
erDiagram
  users ||--o{ user_roles : has
  users ||--o| patient_profiles : owns
  patient_profiles ||--o{ guardian_links : links
  users ||--o{ guardian_links : guardian
  partners ||--o{ partner_members : employs
  users ||--o{ partner_members : member
  patient_profiles ||--o{ medicine_plans : has
  patient_profiles ||--o{ refill_requests : submits
  partners ||--o{ refill_requests : fulfills
  partners ||--o{ stock_records : tracks
  patient_profiles ||--o{ appointments : books
  patient_profiles ||--o{ health_documents : stores
  patient_profiles ||--o{ care_alerts : schedules
  care_alerts ||--o{ reminder_occurrences : generates
  care_alerts ||--o{ notification_deliveries : delivers
  patient_profiles ||--o{ consent_grants : controls
  consent_grants ||--o{ consent_events : logs
  patient_profiles ||--o{ care_notes : records
  patient_profiles ||--o{ daily_checkins : tracks
  users ||--o{ support_tickets : creates
  users ||--o{ audit_events : performs
  users ||--o{ app_devices : registers
```

## Canonical Phase 1 Tables (21 Total)

- **Identity & Access:** `users`, `user_roles`, `patient_profiles`, `guardian_links`, `partners`, `partner_members`
- **Care Management:** `medicine_plans`, `refill_requests`, `stock_records`, `appointments`, `health_documents`, `care_alerts`
- **Consent & Privacy:** `consent_grants`, `consent_events`
- **Reminders & Coordination:** `reminder_occurrences`, `notification_deliveries`, `care_notes`, `daily_checkins`
- **Administration:** `support_tickets`, `audit_events`, `app_devices`

All primary keys are UUIDs, all timestamps are UTC `TIMESTAMPTZ`, and scheduling tables carry explicit IANA `timezone` columns. All medical/audit foreign keys use `ON DELETE RESTRICT`.

## Database Roles (`packages/database/sql/roles_setup.sql`)

| Role | `rolsuper` | `rolcreatedb` | `rolcreaterole` | `rolbypassrls` | Privileges |
| --- | --- | --- | --- | --- | --- |
| `ghealth_migrator` | `false` | `false` | `false` | `false` | Schema & table owner; migrations only (CI/ops) |
| `ghealth_app` | `false` | `false` | `false` | `false` | Least-privilege CRUD on app tables; **`INSERT`+`SELECT` only** on `audit_events` & `consent_events` |
| `ghealth_audit_reader` | `false` | `false` | `false` | `false` | **`SELECT` only** on `audit_events` & `consent_events` |

## Row Level Security (RLS)

All 17 sensitive tables have `ENABLE ROW LEVEL SECURITY` and `FORCE ROW LEVEL SECURITY` (default-deny), with **36 RLS policies** total. Backend queries run inside `withRlsContext(db, context, tx => ...)` using transaction-local `set_config(...)` GUCs (`app.user_id`, `app.user_roles`, `app.partner_ids`).

- **Patients:** Access strictly scoped to owned `patient_profiles.user_id`.
- **Guardians:** Requires **both** active `guardian_links` **and** active, unexpired `consent_grants` matching `permission`, `resource_type`, and `resource_id`. A guardian link alone never grants access.
- **Partners:** Scoped strictly to active `partner_members` for their own `stock_records` and directed `refill_requests`/`appointments`.
- **Support Agents:** Confined to `support_tickets` — **no** automatic access to health records.
- **Admins:** Explicitly authorized via `app_has_role('ADMIN')`.
- **Seeding/fixtures:** Because `FORCE ROW LEVEL SECURITY` applies even to `ghealth_migrator`, seed and fixture transactions explicitly set `app.user_roles = 'ADMIN'` via transaction-local `set_config(...)`.

## Immutable Audit Architecture

`audit_events` and `consent_events` are protected by three layers:
1. **PostgreSQL grants:** `REVOKE UPDATE, DELETE, TRUNCATE` on `ghealth_app` and `ghealth_audit_reader` (raises `permission denied`).
2. **Forced RLS:** No `FOR UPDATE` or `FOR DELETE` policy exists, so even `ghealth_migrator` matches `0` rows.
3. **Database trigger:** `BEFORE UPDATE OR DELETE` trigger `prevent_audit_modification()` blocks any modification attempt even from `BYPASSRLS` roles.

**Fail-closed rule:** Every protected document view, upload, download, share, consent grant, or revocation MUST insert its `audit_events` row **before** returning sensitive content. If the audit write fails, the operation fails closed.

## Migrations, Seeds & RLS Test Execution

```bash
# Generate a new Drizzle migration from schema changes
pnpm --filter @g-health/database db:generate --name <migration_name>

# Apply migrations (uses MIGRATION_DATABASE_URL / ghealth_migrator ONLY)
node --env-file=.env -e "require('child_process').execFileSync('pnpm.cmd',['--filter','@g-health/database','db:migrate'],{stdio:'inherit',shell:true})"

# Seed fictional development-only data (refuses NODE_ENV=production)
node --env-file=.env -e "require('child_process').execFileSync('pnpm.cmd',['--filter','@g-health/database','db:seed'],{stdio:'inherit',shell:true})"

# Run live PostgreSQL RLS, constraint, least-privilege & audit tests (15 live tests)
node --env-file=.env -e "require('child_process').execFileSync('pnpm.cmd',['--filter','@g-health/database','test'],{stdio:'inherit',shell:true})"
```

## Safe Development Database Reset

> **Development only (`g-health-dev`). Never run against staging or production.**

1. Prefer creating a fresh Neon branch from the initial state (or dropping/recreating the `ghealth` dev database via Neon Console / `neon` CLI).
2. Re-run `packages/database/sql/roles_setup.sql` (schema usage + role definitions).
3. Re-run `db:migrate` with `MIGRATION_DATABASE_URL`.
4. Re-apply table-level `GRANT`/`REVOKE` statements from `roles_setup.sql`.
5. Re-run `db:seed` (fictional data only).
