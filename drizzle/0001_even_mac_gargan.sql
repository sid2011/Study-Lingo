CREATE TYPE "public"."generation_job_item_status" AS ENUM('pending', 'running', 'done', 'failed');--> statement-breakpoint
CREATE TYPE "public"."generation_job_status" AS ENUM('pending', 'running', 'done', 'failed', 'partial');--> statement-breakpoint
CREATE TABLE "generation_job_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"job_id" integer NOT NULL,
	"topic_title" text NOT NULL,
	"source_text" text NOT NULL,
	"status" "generation_job_item_status" DEFAULT 'pending' NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"error" text,
	"topic_id" integer,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "generation_jobs" (
	"id" serial PRIMARY KEY NOT NULL,
	"subject_id" integer NOT NULL,
	"chapter_id" integer NOT NULL,
	"language" text NOT NULL,
	"syllabus_label" text NOT NULL,
	"status" "generation_job_status" DEFAULT 'pending' NOT NULL,
	"created_by" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "generation_job_items" ADD CONSTRAINT "generation_job_items_job_id_generation_jobs_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."generation_jobs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "generation_job_items" ADD CONSTRAINT "generation_job_items_topic_id_topics_id_fk" FOREIGN KEY ("topic_id") REFERENCES "public"."topics"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "generation_jobs" ADD CONSTRAINT "generation_jobs_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "generation_jobs" ADD CONSTRAINT "generation_jobs_chapter_id_chapters_id_fk" FOREIGN KEY ("chapter_id") REFERENCES "public"."chapters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "generation_job_items_job_id_idx" ON "generation_job_items" USING btree ("job_id");--> statement-breakpoint
CREATE INDEX "generation_job_items_status_idx" ON "generation_job_items" USING btree ("status");--> statement-breakpoint
CREATE INDEX "generation_job_items_topic_id_idx" ON "generation_job_items" USING btree ("topic_id");--> statement-breakpoint
CREATE INDEX "generation_jobs_subject_id_idx" ON "generation_jobs" USING btree ("subject_id");--> statement-breakpoint
CREATE INDEX "generation_jobs_chapter_id_idx" ON "generation_jobs" USING btree ("chapter_id");--> statement-breakpoint
CREATE INDEX "generation_jobs_status_idx" ON "generation_jobs" USING btree ("status");