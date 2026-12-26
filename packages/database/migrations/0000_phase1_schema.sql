CREATE TABLE "guardian_links" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"patient_id" uuid NOT NULL,
	"guardian_user_id" uuid NOT NULL,
	"relationship" varchar(60) NOT NULL,
	"status" varchar(30) DEFAULT 'invited' NOT NULL,
	"invited_at" timestamp with time zone DEFAULT now() NOT NULL,
	"accepted_at" timestamp with time zone,
	"revoked_at" timestamp with time zone,
	CONSTRAINT "guardian_links_status_chk" CHECK ("guardian_links"."status" IN ('invited', 'active', 'revoked', 'declined')),
	CONSTRAINT "guardian_links_accepted_after_invited_chk" CHECK ("guardian_links"."accepted_at" IS NULL OR "guardian_links"."accepted_at" >= "guardian_links"."invited_at"),
	CONSTRAINT "guardian_links_revoked_after_invited_chk" CHECK ("guardian_links"."revoked_at" IS NULL OR "guardian_links"."revoked_at" >= "guardian_links"."invited_at")
);
--> statement-breakpoint
CREATE TABLE "partner_members" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"partner_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"partner_role" varchar(50) NOT NULL,
	"status" varchar(30) DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "partner_members_status_chk" CHECK ("partner_members"."status" IN ('active', 'inactive', 'revoked'))
);
--> statement-breakpoint
CREATE TABLE "partners" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(255) NOT NULL,
	"partner_type" varchar(40) NOT NULL,
	"registration_number" varchar(128) NOT NULL,
	"verification_status" varchar(30) DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "partners_type_chk" CHECK ("partners"."partner_type" IN ('pharmacy', 'clinic', 'hospital', 'diagnostic_lab')),
	CONSTRAINT "partners_verification_chk" CHECK ("partners"."verification_status" IN ('pending', 'verified', 'rejected', 'suspended'))
);
--> statement-breakpoint
CREATE TABLE "patient_profiles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"date_of_birth" date,
	"preferred_language" varchar(10) DEFAULT 'en' NOT NULL,
	"timezone" varchar(64) DEFAULT 'Asia/Kolkata' NOT NULL,
	"emergency_contacts" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"accessibility_preferences" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "patient_profiles_lang_chk" CHECK ("patient_profiles"."preferred_language" IN ('en', 'kn'))
);
--> statement-breakpoint
CREATE TABLE "user_roles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"role" varchar(40) NOT NULL,
	"status" varchar(30) DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_roles_role_chk" CHECK ("user_roles"."role" IN ('PATIENT', 'GUARDIAN', 'PHARMACIST', 'DOCTOR', 'CLINIC_STAFF', 'HOSPITAL_STAFF', 'LAB_STAFF', 'ADMIN', 'SUPPORT_AGENT')),
	CONSTRAINT "user_roles_status_chk" CHECK ("user_roles"."status" IN ('active', 'revoked'))
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"firebase_uid" varchar(128) NOT NULL,
	"full_name" varchar(255) NOT NULL,
	"email" varchar(255),
	"phone" varchar(32) NOT NULL,
	"status" varchar(30) DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_status_chk" CHECK ("users"."status" IN ('active', 'suspended', 'deactivated'))
);
--> statement-breakpoint
CREATE TABLE "appointments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"patient_id" uuid NOT NULL,
	"provider_partner_id" uuid,
	"doctor_user_id" uuid,
	"appointment_type" varchar(50) NOT NULL,
	"title" varchar(255) NOT NULL,
	"scheduled_start" timestamp with time zone NOT NULL,
	"scheduled_end" timestamp with time zone,
	"timezone" varchar(64) DEFAULT 'Asia/Kolkata' NOT NULL,
	"location" text,
	"status" varchar(30) DEFAULT 'scheduled' NOT NULL,
	"notes" text,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "appointments_date_range_chk" CHECK ("appointments"."scheduled_end" IS NULL OR "appointments"."scheduled_end" > "appointments"."scheduled_start"),
	CONSTRAINT "appointments_status_chk" CHECK ("appointments"."status" IN ('requested', 'scheduled', 'confirmed', 'rescheduled', 'completed', 'cancelled', 'missed'))
);
--> statement-breakpoint
CREATE TABLE "care_alerts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"patient_id" uuid NOT NULL,
	"alert_type" varchar(40) NOT NULL,
	"reference_id" uuid,
	"title" varchar(255) NOT NULL,
	"safe_message" text NOT NULL,
	"scheduled_at" timestamp with time zone NOT NULL,
	"timezone" varchar(64) DEFAULT 'Asia/Kolkata' NOT NULL,
	"status" varchar(30) DEFAULT 'scheduled' NOT NULL,
	"priority" varchar(20) DEFAULT 'normal' NOT NULL,
	"escalation_enabled" boolean DEFAULT false NOT NULL,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "care_alerts_type_chk" CHECK ("care_alerts"."alert_type" IN ('medicine', 'appointment', 'routine', 'checkin', 'refill', 'custom')),
	CONSTRAINT "care_alerts_status_chk" CHECK ("care_alerts"."status" IN ('scheduled', 'sent', 'acknowledged', 'missed', 'cancelled')),
	CONSTRAINT "care_alerts_priority_chk" CHECK ("care_alerts"."priority" IN ('low', 'normal', 'high', 'critical'))
);
--> statement-breakpoint
CREATE TABLE "health_documents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"patient_id" uuid NOT NULL,
	"document_type" varchar(50) NOT NULL,
	"title" varchar(255) NOT NULL,
	"description" text,
	"storage_key" text NOT NULL,
	"mime_type" varchar(100) NOT NULL,
	"file_size" bigint NOT NULL,
	"checksum_sha256" varchar(64) NOT NULL,
	"uploaded_by" uuid NOT NULL,
	"source_type" varchar(30) NOT NULL,
	"provider_name" varchar(255),
	"document_date" date,
	"upload_status" varchar(30) DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "health_documents_type_chk" CHECK ("health_documents"."document_type" IN ('prescription', 'lab_report', 'scan_report', 'consultation_summary', 'bill', 'insurance')),
	CONSTRAINT "health_documents_source_chk" CHECK ("health_documents"."source_type" IN ('PROVIDER_ISSUED', 'PATIENT_ENTERED', 'AI_EXPLANATION')),
	CONSTRAINT "health_documents_file_size_chk" CHECK ("health_documents"."file_size" >= 0),
	CONSTRAINT "health_documents_checksum_len_chk" CHECK (char_length("health_documents"."checksum_sha256") = 64),
	CONSTRAINT "health_documents_upload_status_chk" CHECK ("health_documents"."upload_status" IN ('pending', 'uploaded', 'verified', 'failed', 'quarantined'))
);
--> statement-breakpoint
CREATE TABLE "medicine_plans" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"patient_id" uuid NOT NULL,
	"medicine_name" varchar(255) NOT NULL,
	"strength" varchar(100),
	"dosage_form" varchar(100),
	"prescribed_dose" varchar(255),
	"instructions" text,
	"schedule" jsonb NOT NULL,
	"prescriber_name" varchar(255),
	"prescription_id" uuid,
	"source_type" varchar(30) NOT NULL,
	"start_date" date NOT NULL,
	"end_date" date,
	"timezone" varchar(64) DEFAULT 'Asia/Kolkata' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "medicine_plans_source_chk" CHECK ("medicine_plans"."source_type" IN ('PROVIDER_ISSUED', 'PATIENT_ENTERED')),
	CONSTRAINT "medicine_plans_date_range_chk" CHECK ("medicine_plans"."end_date" IS NULL OR "medicine_plans"."end_date" >= "medicine_plans"."start_date")
);
--> statement-breakpoint
CREATE TABLE "refill_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"patient_id" uuid NOT NULL,
	"medicine_plan_id" uuid NOT NULL,
	"pharmacy_partner_id" uuid,
	"prescription_id" uuid,
	"status" varchar(30) DEFAULT 'pending' NOT NULL,
	"patient_note" text,
	"requested_at" timestamp with time zone DEFAULT now() NOT NULL,
	"responded_at" timestamp with time zone,
	"completed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "refill_requests_status_chk" CHECK ("refill_requests"."status" IN ('pending', 'available', 'partially_available', 'unavailable', 'clarification_required', 'confirmed', 'completed', 'cancelled'))
);
--> statement-breakpoint
CREATE TABLE "stock_records" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"partner_id" uuid NOT NULL,
	"medicine_name" varchar(255) NOT NULL,
	"strength" varchar(100),
	"pack_size" varchar(100),
	"availability_status" varchar(30) NOT NULL,
	"quantity_band" varchar(30),
	"last_updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid NOT NULL,
	CONSTRAINT "stock_records_availability_chk" CHECK ("stock_records"."availability_status" IN ('in_stock', 'low_stock', 'out_of_stock', 'unknown'))
);
--> statement-breakpoint
CREATE TABLE "consent_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"consent_id" uuid NOT NULL,
	"actor_id" uuid NOT NULL,
	"action" varchar(40) NOT NULL,
	"timestamp" timestamp with time zone DEFAULT now() NOT NULL,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	CONSTRAINT "consent_events_action_chk" CHECK ("consent_events"."action" IN ('granted', 'revoked', 'expired', 'updated'))
);
--> statement-breakpoint
CREATE TABLE "consent_grants" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"patient_id" uuid NOT NULL,
	"grantor_user_id" uuid NOT NULL,
	"grantee_user_id" uuid NOT NULL,
	"resource_type" varchar(50) NOT NULL,
	"resource_id" uuid,
	"permission" varchar(50) NOT NULL,
	"purpose" text NOT NULL,
	"status" varchar(20) DEFAULT 'active' NOT NULL,
	"granted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone,
	"revoked_at" timestamp with time zone,
	"revocation_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "consent_grants_permission_chk" CHECK ("consent_grants"."permission" IN ('VIEW_PROFILE', 'VIEW_MEDICINES', 'MANAGE_REMINDERS', 'VIEW_APPOINTMENTS', 'VIEW_DOCUMENTS', 'UPLOAD_DOCUMENTS', 'VIEW_CARE_STATUS', 'VIEW_EMERGENCY_PROFILE')),
	CONSTRAINT "consent_grants_status_chk" CHECK ("consent_grants"."status" IN ('active', 'revoked', 'expired')),
	CONSTRAINT "consent_grants_expiry_after_grant_chk" CHECK ("consent_grants"."expires_at" IS NULL OR "consent_grants"."expires_at" > "consent_grants"."granted_at"),
	CONSTRAINT "consent_grants_revoked_after_grant_chk" CHECK ("consent_grants"."revoked_at" IS NULL OR "consent_grants"."revoked_at" >= "consent_grants"."granted_at")
);
--> statement-breakpoint
CREATE TABLE "care_notes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"patient_id" uuid NOT NULL,
	"author_id" uuid NOT NULL,
	"note" text NOT NULL,
	"visibility" varchar(30) DEFAULT 'care_team' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "care_notes_visibility_chk" CHECK ("care_notes"."visibility" IN ('private', 'guardians', 'care_team'))
);
--> statement-breakpoint
CREATE TABLE "daily_checkins" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"patient_id" uuid NOT NULL,
	"scheduled_at" timestamp with time zone NOT NULL,
	"completed_at" timestamp with time zone,
	"status" varchar(30) DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "daily_checkins_status_chk" CHECK ("daily_checkins"."status" IN ('pending', 'completed', 'missed'))
);
--> statement-breakpoint
CREATE TABLE "notification_deliveries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"alert_id" uuid NOT NULL,
	"recipient_id" uuid NOT NULL,
	"channel" varchar(30) NOT NULL,
	"delivery_status" varchar(30) DEFAULT 'queued' NOT NULL,
	"attempted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"delivered_at" timestamp with time zone,
	CONSTRAINT "notification_deliveries_channel_chk" CHECK ("notification_deliveries"."channel" IN ('local_alarm', 'push', 'in_app', 'sms', 'whatsapp')),
	CONSTRAINT "notification_deliveries_status_chk" CHECK ("notification_deliveries"."delivery_status" IN ('queued', 'sent', 'delivered', 'failed', 'suppressed'))
);
--> statement-breakpoint
CREATE TABLE "reminder_occurrences" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"alert_id" uuid NOT NULL,
	"scheduled_at" timestamp with time zone NOT NULL,
	"local_timezone" varchar(64) DEFAULT 'Asia/Kolkata' NOT NULL,
	"occurrence_status" varchar(30) DEFAULT 'pending' NOT NULL,
	"action_at" timestamp with time zone,
	"action_by" uuid,
	"idempotency_key" varchar(128) NOT NULL,
	CONSTRAINT "reminder_occurrences_status_chk" CHECK ("reminder_occurrences"."occurrence_status" IN ('pending', 'taken', 'skipped', 'later', 'missed'))
);
--> statement-breakpoint
CREATE TABLE "app_devices" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"device_id" varchar(128) NOT NULL,
	"platform" varchar(20) NOT NULL,
	"push_token" text,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "app_devices_platform_chk" CHECK ("app_devices"."platform" IN ('android', 'ios', 'web'))
);
--> statement-breakpoint
CREATE TABLE "audit_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"actor_id" uuid NOT NULL,
	"patient_id" uuid,
	"action" varchar(80) NOT NULL,
	"resource_type" varchar(60) NOT NULL,
	"resource_id" uuid,
	"timestamp" timestamp with time zone DEFAULT now() NOT NULL,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "support_tickets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_by" uuid NOT NULL,
	"patient_id" uuid,
	"category" varchar(60) NOT NULL,
	"description" text NOT NULL,
	"status" varchar(30) DEFAULT 'open' NOT NULL,
	"assigned_to" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "support_tickets_status_chk" CHECK ("support_tickets"."status" IN ('open', 'in_progress', 'waiting_user', 'resolved', 'closed'))
);
--> statement-breakpoint
ALTER TABLE "guardian_links" ADD CONSTRAINT "guardian_links_patient_id_patient_profiles_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."patient_profiles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "guardian_links" ADD CONSTRAINT "guardian_links_guardian_user_id_users_id_fk" FOREIGN KEY ("guardian_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "partner_members" ADD CONSTRAINT "partner_members_partner_id_partners_id_fk" FOREIGN KEY ("partner_id") REFERENCES "public"."partners"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "partner_members" ADD CONSTRAINT "partner_members_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "patient_profiles" ADD CONSTRAINT "patient_profiles_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_patient_id_patient_profiles_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."patient_profiles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_provider_partner_id_partners_id_fk" FOREIGN KEY ("provider_partner_id") REFERENCES "public"."partners"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_doctor_user_id_users_id_fk" FOREIGN KEY ("doctor_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "care_alerts" ADD CONSTRAINT "care_alerts_patient_id_patient_profiles_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."patient_profiles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "care_alerts" ADD CONSTRAINT "care_alerts_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "health_documents" ADD CONSTRAINT "health_documents_patient_id_patient_profiles_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."patient_profiles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "health_documents" ADD CONSTRAINT "health_documents_uploaded_by_users_id_fk" FOREIGN KEY ("uploaded_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "medicine_plans" ADD CONSTRAINT "medicine_plans_patient_id_patient_profiles_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."patient_profiles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "medicine_plans" ADD CONSTRAINT "medicine_plans_prescription_id_health_documents_id_fk" FOREIGN KEY ("prescription_id") REFERENCES "public"."health_documents"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "medicine_plans" ADD CONSTRAINT "medicine_plans_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "refill_requests" ADD CONSTRAINT "refill_requests_patient_id_patient_profiles_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."patient_profiles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "refill_requests" ADD CONSTRAINT "refill_requests_medicine_plan_id_medicine_plans_id_fk" FOREIGN KEY ("medicine_plan_id") REFERENCES "public"."medicine_plans"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "refill_requests" ADD CONSTRAINT "refill_requests_pharmacy_partner_id_partners_id_fk" FOREIGN KEY ("pharmacy_partner_id") REFERENCES "public"."partners"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "refill_requests" ADD CONSTRAINT "refill_requests_prescription_id_health_documents_id_fk" FOREIGN KEY ("prescription_id") REFERENCES "public"."health_documents"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_records" ADD CONSTRAINT "stock_records_partner_id_partners_id_fk" FOREIGN KEY ("partner_id") REFERENCES "public"."partners"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_records" ADD CONSTRAINT "stock_records_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "consent_events" ADD CONSTRAINT "consent_events_consent_id_consent_grants_id_fk" FOREIGN KEY ("consent_id") REFERENCES "public"."consent_grants"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "consent_events" ADD CONSTRAINT "consent_events_actor_id_users_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "consent_grants" ADD CONSTRAINT "consent_grants_patient_id_patient_profiles_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."patient_profiles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "consent_grants" ADD CONSTRAINT "consent_grants_grantor_user_id_users_id_fk" FOREIGN KEY ("grantor_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "consent_grants" ADD CONSTRAINT "consent_grants_grantee_user_id_users_id_fk" FOREIGN KEY ("grantee_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "care_notes" ADD CONSTRAINT "care_notes_patient_id_patient_profiles_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."patient_profiles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "care_notes" ADD CONSTRAINT "care_notes_author_id_users_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_checkins" ADD CONSTRAINT "daily_checkins_patient_id_patient_profiles_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."patient_profiles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notification_deliveries" ADD CONSTRAINT "notification_deliveries_alert_id_care_alerts_id_fk" FOREIGN KEY ("alert_id") REFERENCES "public"."care_alerts"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notification_deliveries" ADD CONSTRAINT "notification_deliveries_recipient_id_users_id_fk" FOREIGN KEY ("recipient_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reminder_occurrences" ADD CONSTRAINT "reminder_occurrences_alert_id_care_alerts_id_fk" FOREIGN KEY ("alert_id") REFERENCES "public"."care_alerts"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reminder_occurrences" ADD CONSTRAINT "reminder_occurrences_action_by_users_id_fk" FOREIGN KEY ("action_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app_devices" ADD CONSTRAINT "app_devices_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_events" ADD CONSTRAINT "audit_events_actor_id_users_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_events" ADD CONSTRAINT "audit_events_patient_id_patient_profiles_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."patient_profiles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "support_tickets" ADD CONSTRAINT "support_tickets_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "support_tickets" ADD CONSTRAINT "support_tickets_patient_id_patient_profiles_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."patient_profiles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "support_tickets" ADD CONSTRAINT "support_tickets_assigned_to_users_id_fk" FOREIGN KEY ("assigned_to") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "guardian_links_active_uq" ON "guardian_links" USING btree ("patient_id","guardian_user_id") WHERE "guardian_links"."status" IN ('invited', 'active');--> statement-breakpoint
CREATE INDEX "guardian_links_patient_id_idx" ON "guardian_links" USING btree ("patient_id");--> statement-breakpoint
CREATE INDEX "guardian_links_guardian_user_id_idx" ON "guardian_links" USING btree ("guardian_user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "partner_members_partner_user_uq" ON "partner_members" USING btree ("partner_id","user_id");--> statement-breakpoint
CREATE INDEX "partner_members_user_id_idx" ON "partner_members" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "partners_reg_type_uq" ON "partners" USING btree ("partner_type","registration_number");--> statement-breakpoint
CREATE UNIQUE INDEX "patient_profiles_user_id_uq" ON "patient_profiles" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "user_roles_user_role_uq" ON "user_roles" USING btree ("user_id","role");--> statement-breakpoint
CREATE INDEX "user_roles_user_id_idx" ON "user_roles" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "users_firebase_uid_uq" ON "users" USING btree ("firebase_uid");--> statement-breakpoint
CREATE UNIQUE INDEX "users_phone_uq" ON "users" USING btree ("phone");--> statement-breakpoint
CREATE INDEX "appointments_patient_start_idx" ON "appointments" USING btree ("patient_id","scheduled_start");--> statement-breakpoint
CREATE INDEX "care_alerts_patient_scheduled_idx" ON "care_alerts" USING btree ("patient_id","scheduled_at");--> statement-breakpoint
CREATE UNIQUE INDEX "health_documents_storage_key_uq" ON "health_documents" USING btree ("storage_key");--> statement-breakpoint
CREATE INDEX "health_documents_patient_created_idx" ON "health_documents" USING btree ("patient_id","created_at");--> statement-breakpoint
CREATE INDEX "health_documents_patient_type_idx" ON "health_documents" USING btree ("patient_id","document_type");--> statement-breakpoint
CREATE INDEX "medicine_plans_patient_active_idx" ON "medicine_plans" USING btree ("patient_id","is_active");--> statement-breakpoint
CREATE INDEX "refill_requests_patient_status_idx" ON "refill_requests" USING btree ("patient_id","status");--> statement-breakpoint
CREATE INDEX "refill_requests_pharmacy_status_idx" ON "refill_requests" USING btree ("pharmacy_partner_id","status");--> statement-breakpoint
CREATE INDEX "stock_records_partner_medicine_idx" ON "stock_records" USING btree ("partner_id","medicine_name");--> statement-breakpoint
CREATE INDEX "consent_events_consent_ts_idx" ON "consent_events" USING btree ("consent_id","timestamp");--> statement-breakpoint
CREATE INDEX "consent_grants_lookup_idx" ON "consent_grants" USING btree ("patient_id","grantee_user_id","permission","resource_type","status");--> statement-breakpoint
CREATE INDEX "care_notes_patient_created_idx" ON "care_notes" USING btree ("patient_id","created_at");--> statement-breakpoint
CREATE INDEX "daily_checkins_patient_scheduled_idx" ON "daily_checkins" USING btree ("patient_id","scheduled_at");--> statement-breakpoint
CREATE INDEX "notification_deliveries_alert_recipient_idx" ON "notification_deliveries" USING btree ("alert_id","recipient_id");--> statement-breakpoint
CREATE UNIQUE INDEX "reminder_occurrences_idempotency_uq" ON "reminder_occurrences" USING btree ("idempotency_key");--> statement-breakpoint
CREATE INDEX "reminder_occurrences_alert_scheduled_idx" ON "reminder_occurrences" USING btree ("alert_id","scheduled_at");--> statement-breakpoint
CREATE UNIQUE INDEX "app_devices_user_device_uq" ON "app_devices" USING btree ("user_id","device_id");--> statement-breakpoint
CREATE INDEX "audit_events_patient_ts_idx" ON "audit_events" USING btree ("patient_id","timestamp");--> statement-breakpoint
CREATE INDEX "audit_events_actor_ts_idx" ON "audit_events" USING btree ("actor_id","timestamp");--> statement-breakpoint
CREATE INDEX "audit_events_resource_idx" ON "audit_events" USING btree ("resource_type","resource_id");--> statement-breakpoint
CREATE INDEX "support_tickets_status_idx" ON "support_tickets" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "support_tickets_assigned_idx" ON "support_tickets" USING btree ("assigned_to");