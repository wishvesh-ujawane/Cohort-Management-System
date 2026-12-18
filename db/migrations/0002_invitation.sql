CREATE TABLE "app"."invitation" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"email" text NOT NULL,
	"role_ids" uuid[] NOT NULL,
	"invited_by" uuid,
	"expires_at" timestamp with time zone NOT NULL,
	"access_expires_at" timestamp with time zone,
	"accepted_at" timestamp with time zone,
	"revoked_at" timestamp with time zone,
	CONSTRAINT "invitation_email_check" CHECK ("app"."invitation"."email" = lower("app"."invitation"."email") and "app"."invitation"."email" ~ '^[^@]+@[^@]+$'),
	CONSTRAINT "invitation_role_ids_check" CHECK (cardinality("app"."invitation"."role_ids") > 0)
);
--> statement-breakpoint
ALTER TABLE "app"."invitation" ADD CONSTRAINT "invitation_org_id_organisation_id_fk" FOREIGN KEY ("org_id") REFERENCES "app"."organisation"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."invitation" ADD CONSTRAINT "invitation_invited_by_staff_user_id_fk" FOREIGN KEY ("invited_by") REFERENCES "app"."staff_user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "invitation_email_org_id_key" ON "app"."invitation" USING btree ("email","org_id") WHERE "app"."invitation"."accepted_at" is null and "app"."invitation"."revoked_at" is null;