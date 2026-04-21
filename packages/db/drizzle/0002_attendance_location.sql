ALTER TABLE "attendance_sessions"
ADD COLUMN "check_in_latitude" real;

ALTER TABLE "attendance_sessions"
ADD COLUMN "check_in_longitude" real;

ALTER TABLE "attendance_sessions"
ADD COLUMN "check_in_accuracy_m" real;

ALTER TABLE "attendance_sessions"
ADD COLUMN "check_out_latitude" real;

ALTER TABLE "attendance_sessions"
ADD COLUMN "check_out_longitude" real;

ALTER TABLE "attendance_sessions"
ADD COLUMN "check_out_accuracy_m" real;
