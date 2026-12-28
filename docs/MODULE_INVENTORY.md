# JIYA ONE — Module & Submodule Inventory

**Baseline:** `main` @ `8ea975abddd264e0ccb07b4ab2aab1cd30315811`

## 1. Applications (4)

| App | Path | Stack | Purpose |
| --- | --- | --- | --- |
| **Mobile (Patient + Guardian)** | `apps/mobile` | React Native + Expo SDK 52 + Expo Router | Android-first & Web SPA client for patients/seniors and family guardians |
| **Backend API** | `apps/api` | NestJS 10 + TypeScript + Swagger | Authoritative REST API (`/api/v1`, 13 controllers, 50 endpoints) |
| **Admin Portal** | `apps/admin` | React + Vite 6 + TypeScript | Partner verification, user management, support tickets, audit review |
| **Pharmacy Portal** | `apps/pharmacy` | React + Vite 6 + TypeScript | Pharmacy dashboard, inventory management, refill fulfillment pipeline |
| **Serverless AI Edge** | `api/jiva.ts` | Vercel Node Serverless Function | Live OpenAI Jiva endpoint with deterministic safety guardrails |

## 2. Shared Packages (7)

| Package | Path | Purpose |
| --- | --- | --- |
| `@g-health/shared-types` | `packages/shared-types` | Canonical domain types, API DTO interfaces, role enums |
| `@g-health/validation` | `packages/validation` | Zod schemas for auth, profiles, medicines, appointments, documents, consent |
| `@g-health/database` | `packages/database` | Drizzle ORM schema (21 tables), 3 migrations, RLS helpers, seed & integration tests |
| `@g-health/permissions` | `packages/permissions` | RBAC and consent-evaluation helpers |
| `@g-health/api-client` | `packages/api-client` | Typed REST client with token injection & 401 handler |
| `@g-health/localization` | `packages/localization` | English (`en`) and Kannada (`kn`) message catalogs |
| `@g-health/design-tokens` | `packages/design-tokens` | Brand colors, typography (`Satoshi`/`Inter`), spacing, accessibility tokens |

## 3. NestJS Backend Modules (13 Controllers, 50 Endpoints)

| Controller | Path | Purpose |
| --- | --- | --- |
| `HealthController` | `apps/api/src/common/health.controller.ts` | Public liveness (`/health`) & live DB readiness (`/health/ready`) |
| `AuthController` | `apps/api/src/modules/auth/auth.controller.ts` | Session creation, Firebase ID token verification, logout |
| `UsersController` | `apps/api/src/modules/users/users.controller.ts` | User identity, profile retrieval, account deactivation |
| `DevicesController` | `apps/api/src/modules/devices/devices.controller.ts` | Registered device & FCM token lifecycle |
| `MedicinesController` | `apps/api/src/modules/medicines/medicines.controller.ts` | Medicine plans & reminder adherence actions |
| `AppointmentsController` | `apps/api/src/modules/appointments/appointments.controller.ts` | Appointment CRUD, cancellation, rescheduling |
| `HealthDocumentsController` | `apps/api/src/modules/health-documents/health-documents.controller.ts` | Vault metadata, presigned PUT/GET URLs, `HeadObject` completion, soft delete |
| `GuardiansController` | `apps/api/src/modules/guardians/guardians.controller.ts` | Invitations, accept/reject/revoke, care plan, care notes, check-ins |
| `ConsentController` | `apps/api/src/modules/consent/consent.controller.ts` | Resource-specific consent grants, revocation, audit events |
| `CareAlertsController` | `apps/api/src/modules/care-alerts/care-alerts.controller.ts` | Alert & escalation management |
| `PartnersController` | `apps/api/src/modules/partners/partners.controller.ts` | Pharmacy onboarding, inventory, refill request workflow |
| `SkydiveController` | `apps/api/src/modules/skydive/skydive.controller.ts` | Jiva/Skydive backend query with RLS record search & safety guardrails |
| `AdminController` | `apps/api/src/modules/admin/admin.controller.ts` | Partner verification, support tickets, audit inspection |

## 4. Mobile Routes & Native Android Components

- **Auth Routes (`apps/mobile/app/(auth)/`)**: `welcome.tsx`, `phone.tsx`, `otp.tsx`
- **Patient Routes (`apps/mobile/app/(patient)/`)**: `onboarding.tsx`, `home.tsx`, `today.tsx`, `medicines.tsx`, `appointments.tsx`, `vault.tsx`, `skydive.tsx`, `permissions.tsx`, `help.tsx`
- **Guardian Routes (`apps/mobile/app/(guardian)/`)**: `home.tsx`, `invitations.tsx`, `care-plan.tsx`, `checkins.tsx`, `settings.tsx`
- **Core UI Components (`apps/mobile/src/components/`)**: `AppShell.tsx`, `JivaChatWidget.tsx`, `JivaMascot.tsx`, `Motion.tsx`, `PulseBackdrop.tsx`
- **Core Mobile Services (`apps/mobile/src/services/`)**: `api.ts`, `auth-context.tsx`, `auth-logic.ts`, `checkin-sync.ts`, `document-picker.ts`, `firebase.ts`, `reminder-engine.ts`, `secure-storage.ts`, `theme-context.tsx`
- **Native Android Kotlin (`apps/mobile/android/app/src/main/java/com/genemax/ghealth/reminders/`)**: `ReminderAlarmReceiver.kt`, `ReminderBootReceiver.kt`, `ReminderNotificationHelper.kt`, `ReminderScheduler.kt`

## 5. Database Schema (21 Tables, 17 FORCE RLS, 36 Policies)

- **Identity (`schema/identity.ts`)**: `users`, `user_roles`, `patient_profiles`, `guardian_links`, `partners`, `partner_members`
- **Care (`schema/care.ts`)**: `medicine_plans`, `refill_requests`, `stock_records`, `appointments`, `health_documents`, `care_alerts`
- **Consent (`schema/consent.ts`)**: `consent_grants`, `consent_events`
- **Reminders (`schema/reminders.ts`)**: `reminder_occurrences`, `notification_deliveries`
- **Admin & Coordination (`schema/admin.ts`)**: `care_notes`, `daily_checkins`, `support_tickets`, `audit_events`, `app_devices`
- **Migrations**: `0000_phase1_schema.sql`, `0001_roles_and_rls.sql`, `0002_identity_auth_fields.sql`
- **Roles**: `ghealth_owner`, `ghealth_migrator`, `ghealth_app` (`NOBYPASSRLS`), `ghealth_audit_reader`

## 6. Test Suites Inventory (20 Automated Files)

- **API Unit (8)**: `health.controller.spec.ts`, `firebase-auth.spec.ts`, `guardian-care.service.spec.ts`, `guardians.service.spec.ts`, `health-documents.service.spec.ts`, `escalation.service.spec.ts`, `partners.service.spec.ts`, `skydive.service.spec.ts`
- **Mobile Unit (3)**: `auth-logic.spec.ts`, `checkin-sync.spec.ts`, `reminder-engine.spec.ts`
- **Database & Live Neon RLS (6)**: `schema.spec.ts`, `rls.integration.spec.ts`, `security-hardening.integration.spec.ts`, `patient-journey.integration.spec.ts`, `guardian-care.integration.spec.ts`, `pharmacy-portal.integration.spec.ts`
- **Shared Packages (3)**: `api-client/src/index.spec.ts`, `permissions/src/index.spec.ts`, `validation/src/index.spec.ts`
- **Visual QA**: `scripts/visual-qa.mjs` (Playwright Chromium suite)
