CREATE TABLE "hod_managers" (
	"hod_user_id" uuid NOT NULL,
	"manager_user_id" uuid NOT NULL,
	CONSTRAINT "hod_managers_hod_user_id_manager_user_id_pk" PRIMARY KEY("hod_user_id","manager_user_id")
);
--> statement-breakpoint
ALTER TABLE "hod_managers" ADD CONSTRAINT "hod_managers_hod_user_id_users_id_fk" FOREIGN KEY ("hod_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "hod_managers" ADD CONSTRAINT "hod_managers_manager_user_id_users_id_fk" FOREIGN KEY ("manager_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
