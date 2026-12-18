CREATE SCHEMA "app";
--> statement-breakpoint
CREATE TABLE "app"."audit_entry" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "app"."audit_entry_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"org_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"at" timestamp with time zone NOT NULL,
	"actor_kind" text NOT NULL,
	"actor_staff_id" uuid,
	"interface" text NOT NULL,
	"action_name" text NOT NULL,
	"subject_type" text,
	"subject_id" uuid,
	"outcome" text NOT NULL,
	"reason" text,
	"before" jsonb,
	"after" jsonb,
	"request_id" text,
	"client_hash" "bytea",
	CONSTRAINT "audit_entry_actor_kind_check" CHECK ("app"."audit_entry"."actor_kind" in ('staff', 'automation', 'public', 'system')),
	CONSTRAINT "audit_entry_interface_check" CHECK ("app"."audit_entry"."interface" in ('screen', 'automation', 'public_api', 'webhook', 'worker', 'provisioning')),
	CONSTRAINT "audit_entry_outcome_check" CHECK ("app"."audit_entry"."outcome" in ('ok', 'denied', 'failed'))
);
--> statement-breakpoint
CREATE TABLE "app"."event" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "app"."event_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"org_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"type" text NOT NULL,
	"occurred_at" timestamp with time zone NOT NULL,
	"actor_kind" text NOT NULL,
	"actor_staff_id" uuid,
	"interface" text NOT NULL,
	"subject_type" text NOT NULL,
	"subject_id" uuid NOT NULL,
	"data" jsonb NOT NULL,
	"is_silent" boolean DEFAULT false NOT NULL,
	CONSTRAINT "event_actor_kind_check" CHECK ("app"."event"."actor_kind" in ('staff', 'automation', 'public', 'system')),
	CONSTRAINT "event_interface_check" CHECK ("app"."event"."interface" in ('screen', 'automation', 'public_api', 'webhook', 'worker', 'provisioning')),
	CONSTRAINT "event_data_check" CHECK (jsonb_typeof("app"."event"."data") = 'object')
);
--> statement-breakpoint
CREATE TABLE "app"."idempotency_record" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"scope" text NOT NULL,
	"key" text NOT NULL,
	"request_hash" "bytea" NOT NULL,
	"result" jsonb NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "idempotency_record_org_id_scope_key_key" UNIQUE("org_id","scope","key")
);
--> statement-breakpoint
CREATE TABLE "app"."job" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"kind" text NOT NULL,
	"payload" jsonb NOT NULL,
	"status" text DEFAULT 'queued' NOT NULL,
	"due_at" timestamp with time zone NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"max_attempts" integer NOT NULL,
	"locked_until" timestamp with time zone,
	"idempotency_key" text NOT NULL,
	"cause_event_id" bigint,
	"last_error" text,
	"finished_at" timestamp with time zone,
	CONSTRAINT "job_org_id_idempotency_key_key" UNIQUE("org_id","idempotency_key"),
	CONSTRAINT "job_status_check" CHECK ("app"."job"."status" in ('queued', 'running', 'retry', 'succeeded', 'dead', 'uncertain', 'cancelled')),
	CONSTRAINT "job_payload_check" CHECK (jsonb_typeof("app"."job"."payload") = 'object'),
	CONSTRAINT "job_attempts_check" CHECK ("app"."job"."attempts" >= 0 and "app"."job"."max_attempts" >= 1)
);
--> statement-breakpoint
CREATE TABLE "app"."permission" (
	"key" text PRIMARY KEY NOT NULL,
	"module" text NOT NULL,
	"risk_class" text NOT NULL,
	"scoped" boolean NOT NULL,
	"requires_aal2" boolean NOT NULL,
	"description" text NOT NULL,
	CONSTRAINT "permission_risk_class_check" CHECK ("app"."permission"."risk_class" in ('read', 'routine_write', 'external_send', 'money', 'publish', 'access'))
);
--> statement-breakpoint
CREATE TABLE "app"."role" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"key" text NOT NULL,
	"name" text NOT NULL,
	"is_preset" boolean NOT NULL,
	"description" text,
	"archived_at" timestamp with time zone,
	CONSTRAINT "role_org_id_key_key" UNIQUE("org_id","key")
);
--> statement-breakpoint
CREATE TABLE "app"."role_permission" (
	"role_id" uuid NOT NULL,
	"permission_key" text NOT NULL,
	"scope" text,
	CONSTRAINT "role_permission_pkey" PRIMARY KEY("role_id","permission_key"),
	CONSTRAINT "role_permission_scope_check" CHECK ("app"."role_permission"."scope" in ('own', 'team', 'all'))
);
--> statement-breakpoint
CREATE TABLE "app"."staff_role" (
	"org_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"staff_user_id" uuid NOT NULL,
	"role_id" uuid NOT NULL,
	"granted_by" uuid,
	CONSTRAINT "staff_role_pkey" PRIMARY KEY("staff_user_id","role_id")
);
--> statement-breakpoint
CREATE TABLE "app"."staff_user" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"auth_user_id" uuid,
	"email" text NOT NULL,
	"display_name" text NOT NULL,
	"phone" text,
	"avatar_path" text,
	"team_id" uuid,
	"status" text NOT NULL,
	"accepts_assignment" boolean DEFAULT true NOT NULL,
	"access_expires_at" timestamp with time zone,
	"notification_prefs" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"ui_prefs" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"deactivated_at" timestamp with time zone,
	CONSTRAINT "staff_user_auth_user_id_key" UNIQUE("auth_user_id"),
	CONSTRAINT "staff_user_org_id_email_key" UNIQUE("org_id","email"),
	CONSTRAINT "staff_user_email_check" CHECK ("app"."staff_user"."email" = lower("app"."staff_user"."email") and "app"."staff_user"."email" ~ '^[^@]+@[^@]+$'),
	CONSTRAINT "staff_user_phone_check" CHECK ("app"."staff_user"."phone" ~ '^\+[1-9][0-9]{6,14}$'),
	CONSTRAINT "staff_user_status_check" CHECK ("app"."staff_user"."status" in ('invited', 'active', 'deactivated')),
	CONSTRAINT "staff_user_notification_prefs_check" CHECK (jsonb_typeof("app"."staff_user"."notification_prefs") = 'object'),
	CONSTRAINT "staff_user_ui_prefs_check" CHECK (jsonb_typeof("app"."staff_user"."ui_prefs") = 'object')
);
--> statement-breakpoint
CREATE TABLE "app"."team" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"name" text NOT NULL,
	"lead_id" uuid,
	CONSTRAINT "team_org_id_name_key" UNIQUE("org_id","name")
);
--> statement-breakpoint
CREATE TABLE "app"."rate_limit_counter" (
	"bucket" text NOT NULL,
	"window_start" timestamp with time zone NOT NULL,
	"hits" integer NOT NULL,
	CONSTRAINT "rate_limit_counter_pkey" PRIMARY KEY("bucket","window_start")
);
--> statement-breakpoint
CREATE TABLE "app"."organisation" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"legal_name" text NOT NULL,
	"display_name" text NOT NULL,
	"regional_profile" text NOT NULL,
	"time_zone" text DEFAULT 'Asia/Kolkata' NOT NULL,
	"currency" char(3) DEFAULT 'INR' NOT NULL,
	"status" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "organisation_regional_profile_check" CHECK ("app"."organisation"."regional_profile" in ('IN')),
	CONSTRAINT "organisation_currency_check" CHECK ("app"."organisation"."currency" = upper("app"."organisation"."currency")),
	CONSTRAINT "organisation_status_check" CHECK ("app"."organisation"."status" in ('setting_up', 'live', 'suspended'))
);
--> statement-breakpoint
ALTER TABLE "app"."audit_entry" ADD CONSTRAINT "audit_entry_org_id_organisation_id_fk" FOREIGN KEY ("org_id") REFERENCES "app"."organisation"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."audit_entry" ADD CONSTRAINT "audit_entry_actor_staff_id_staff_user_id_fk" FOREIGN KEY ("actor_staff_id") REFERENCES "app"."staff_user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."event" ADD CONSTRAINT "event_org_id_organisation_id_fk" FOREIGN KEY ("org_id") REFERENCES "app"."organisation"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."event" ADD CONSTRAINT "event_actor_staff_id_staff_user_id_fk" FOREIGN KEY ("actor_staff_id") REFERENCES "app"."staff_user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."idempotency_record" ADD CONSTRAINT "idempotency_record_org_id_organisation_id_fk" FOREIGN KEY ("org_id") REFERENCES "app"."organisation"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."job" ADD CONSTRAINT "job_org_id_organisation_id_fk" FOREIGN KEY ("org_id") REFERENCES "app"."organisation"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."job" ADD CONSTRAINT "job_cause_event_id_event_id_fk" FOREIGN KEY ("cause_event_id") REFERENCES "app"."event"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."role" ADD CONSTRAINT "role_org_id_organisation_id_fk" FOREIGN KEY ("org_id") REFERENCES "app"."organisation"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."role_permission" ADD CONSTRAINT "role_permission_role_id_role_id_fk" FOREIGN KEY ("role_id") REFERENCES "app"."role"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."role_permission" ADD CONSTRAINT "role_permission_permission_key_permission_key_fk" FOREIGN KEY ("permission_key") REFERENCES "app"."permission"("key") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."staff_role" ADD CONSTRAINT "staff_role_org_id_organisation_id_fk" FOREIGN KEY ("org_id") REFERENCES "app"."organisation"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."staff_role" ADD CONSTRAINT "staff_role_staff_user_id_staff_user_id_fk" FOREIGN KEY ("staff_user_id") REFERENCES "app"."staff_user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."staff_role" ADD CONSTRAINT "staff_role_role_id_role_id_fk" FOREIGN KEY ("role_id") REFERENCES "app"."role"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."staff_role" ADD CONSTRAINT "staff_role_granted_by_staff_user_id_fk" FOREIGN KEY ("granted_by") REFERENCES "app"."staff_user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."staff_user" ADD CONSTRAINT "staff_user_org_id_organisation_id_fk" FOREIGN KEY ("org_id") REFERENCES "app"."organisation"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."staff_user" ADD CONSTRAINT "staff_user_team_id_team_id_fk" FOREIGN KEY ("team_id") REFERENCES "app"."team"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."team" ADD CONSTRAINT "team_org_id_organisation_id_fk" FOREIGN KEY ("org_id") REFERENCES "app"."organisation"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."team" ADD CONSTRAINT "team_lead_id_staff_user_id_fk" FOREIGN KEY ("lead_id") REFERENCES "app"."staff_user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "audit_entry_subject_type_subject_id_at_idx" ON "app"."audit_entry" USING btree ("subject_type","subject_id","at");--> statement-breakpoint
CREATE INDEX "audit_entry_org_id_action_name_at_idx" ON "app"."audit_entry" USING btree ("org_id","action_name","at");--> statement-breakpoint
CREATE INDEX "event_org_id_type_occurred_at_idx" ON "app"."event" USING btree ("org_id","type","occurred_at");--> statement-breakpoint
CREATE INDEX "event_subject_type_subject_id_idx" ON "app"."event" USING btree ("subject_type","subject_id");--> statement-breakpoint
CREATE INDEX "idempotency_record_expires_at_idx" ON "app"."idempotency_record" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "job_due_at_idx" ON "app"."job" USING btree ("due_at") WHERE "app"."job"."status" in ('queued', 'retry');--> statement-breakpoint
CREATE INDEX "job_org_id_finished_at_idx" ON "app"."job" USING btree ("org_id","finished_at" DESC NULLS LAST) WHERE "app"."job"."status" in ('dead', 'uncertain');--> statement-breakpoint
CREATE INDEX "rate_limit_counter_window_start_idx" ON "app"."rate_limit_counter" USING btree ("window_start");