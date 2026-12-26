# G-Health Medical Store / Pharmacy Portal Architecture (Prompt 06)

## Core Safeguards
- Self-registered pharmacies always start with `verification_status = 'pending'`.
- Admin verification (`GET /api/v1/admin/partners`, `PATCH /api/v1/admin/partners/:id/verify`) is restricted to `@Roles('ADMIN')` and audited fail-closed.
- `stock_records` are strictly tenant-isolated via PostgreSQL RLS (`app_is_partner_member(partner_id)`) and always carry `last_updated_at`.
- `refill_requests` reference an existing `medicine_plan` — never treated as a valid prescription, never modify dosages, and never auto-substitute medicines.
- Status transitions are validated server-side (`ALLOWED_REFILL_TRANSITIONS`), preventing duplicate fulfillment.
- Pharmacy membership grants **zero** access to unrelated `health_documents`, `appointments`, or `care_notes`.
