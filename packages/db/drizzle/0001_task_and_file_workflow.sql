ALTER TABLE "tasks"
ADD COLUMN "assigned_at" timestamp with time zone DEFAULT now() NOT NULL;

ALTER TABLE "tasks"
ADD COLUMN "completed_at" timestamp with time zone;

ALTER TABLE "attachments"
ADD COLUMN "client_id" uuid;

ALTER TABLE "attachments"
ADD COLUMN "description" text;

ALTER TABLE "attachments"
ADD CONSTRAINT "attachments_client_id_clients_id_fk"
FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE set null ON UPDATE no action;
