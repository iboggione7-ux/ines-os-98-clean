CREATE TABLE "sessions" (
	"sid" varchar PRIMARY KEY NOT NULL,
	"sess" jsonb NOT NULL,
	"expire" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" varchar,
	"first_name" varchar,
	"last_name" varchar,
	"profile_image_url" varchar,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "cat_gallery" (
	"id" serial PRIMARY KEY NOT NULL,
	"src" text NOT NULL,
	"caption" text NOT NULL,
	"caption_en" text,
	"date" text,
	"date_en" text,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "behind_the_seams_captions" (
	"id" serial PRIMARY KEY NOT NULL,
	"src" text NOT NULL,
	"caption_es" text,
	"caption_en" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "behind_the_seams_captions_src_unique" UNIQUE("src")
);
--> statement-breakpoint
CREATE TABLE "behind_the_seams_credits" (
	"id" serial PRIMARY KEY NOT NULL,
	"key" text NOT NULL,
	"credits_json" text DEFAULT '{}' NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "behind_the_seams_credits_key_unique" UNIQUE("key")
);
--> statement-breakpoint
CREATE TABLE "editorial_captions" (
	"id" serial PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"src" text NOT NULL,
	"caption_es" text,
	"caption_en" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "editorial_credits" (
	"id" serial PRIMARY KEY NOT NULL,
	"key" text NOT NULL,
	"credits_json" text DEFAULT '{}' NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "editorial_credits_key_unique" UNIQUE("key")
);
--> statement-breakpoint
CREATE TABLE "editorial_gallery" (
	"id" serial PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"src" text NOT NULL,
	"caption_es" text,
	"caption_en" text,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "editorial_hidden_photo" (
	"id" serial PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"src" text NOT NULL,
	"hidden_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "editorial_meta" (
	"id" serial PRIMARY KEY NOT NULL,
	"key" text NOT NULL,
	"name_es" text,
	"name_en" text,
	"type_es" text,
	"type_en" text,
	"year" text,
	"desc_es" text,
	"desc_en" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "editorial_meta_key_unique" UNIQUE("key")
);
--> statement-breakpoint
CREATE TABLE "travel_captions" (
	"id" serial PRIMARY KEY NOT NULL,
	"photo_id" integer NOT NULL,
	"location_es" text,
	"location_en" text,
	"date_es" text,
	"date_en" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "travel_captions_photo_id_unique" UNIQUE("photo_id")
);
--> statement-breakpoint
CREATE TABLE "music_tracks" (
	"id" serial PRIMARY KEY NOT NULL,
	"playlist_key" text NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"title" text NOT NULL,
	"artist" text NOT NULL,
	"art" text DEFAULT '' NOT NULL,
	"preview_url" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "technical_sheet_files" (
	"id" serial PRIMARY KEY NOT NULL,
	"folder_id" text NOT NULL,
	"name" text NOT NULL,
	"mime_type" text NOT NULL,
	"src" text NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "travel_gallery" (
	"id" serial PRIMARY KEY NOT NULL,
	"src" text NOT NULL,
	"location_es" text,
	"location_en" text,
	"date_es" text,
	"date_en" text,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"is_static" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sustainability_experiment" (
	"id" serial PRIMARY KEY NOT NULL,
	"slot_index" integer NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"src" text,
	"title_es" text,
	"title_en" text,
	"desc_es" text,
	"desc_en" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sustainability_experiment_slot_index_unique" UNIQUE("slot_index")
);
--> statement-breakpoint
CREATE TABLE "cv_page" (
	"id" serial PRIMARY KEY NOT NULL,
	"lang" text NOT NULL,
	"page_index" integer NOT NULL,
	"src" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "material_lab_card" (
	"id" serial PRIMARY KEY NOT NULL,
	"card_key" text NOT NULL,
	"src" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "material_lab_card_card_key_unique" UNIQUE("card_key")
);
--> statement-breakpoint
CREATE TABLE "material_lab_gallery" (
	"id" serial PRIMARY KEY NOT NULL,
	"src" text NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "about_bio" (
	"id" serial PRIMARY KEY NOT NULL,
	"bio_es" text,
	"bio_en" text,
	"messenger_reply_es" text,
	"messenger_reply_en" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "favorites_board" (
	"section" text NOT NULL,
	"slot_index" integer NOT NULL,
	"object_path" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "favorites_board_section_slot_index_pk" PRIMARY KEY("section","slot_index")
);
--> statement-breakpoint
CREATE TABLE "sketchbook_page" (
	"id" serial PRIMARY KEY NOT NULL,
	"src" text NOT NULL,
	"chapter" text,
	"caption_es" text,
	"caption_en" text,
	"annotation_es" text,
	"annotation_en" text,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "collection_section_image" (
	"id" serial PRIMARY KEY NOT NULL,
	"section_id" integer NOT NULL,
	"src" text NOT NULL,
	"group_label" text,
	"group_sort_order" integer DEFAULT 0 NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "collection_section" (
	"id" serial PRIMARY KEY NOT NULL,
	"collection_id" text NOT NULL,
	"type" text NOT NULL,
	"title_en" text NOT NULL,
	"title_es" text NOT NULL,
	"desc_en" text,
	"desc_es" text,
	"sort_order" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "collection" (
	"id" text PRIMARY KEY NOT NULL,
	"name_en" text NOT NULL,
	"name_es" text NOT NULL,
	"year" text,
	"cover" text,
	"desc_en" text,
	"desc_es" text,
	"editorial_id" text,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "final_project_page" (
	"id" serial PRIMARY KEY NOT NULL,
	"project_slug" text NOT NULL,
	"page_index" integer NOT NULL,
	"src" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "collection_section_image" ADD CONSTRAINT "collection_section_image_section_id_collection_section_id_fk" FOREIGN KEY ("section_id") REFERENCES "public"."collection_section"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "collection_section" ADD CONSTRAINT "collection_section_collection_id_collection_id_fk" FOREIGN KEY ("collection_id") REFERENCES "public"."collection"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "IDX_session_expire" ON "sessions" USING btree ("expire");--> statement-breakpoint
CREATE UNIQUE INDEX "editorial_captions_project_id_src_unique" ON "editorial_captions" USING btree ("project_id","src");--> statement-breakpoint
CREATE UNIQUE INDEX "editorial_hidden_photo_project_src_unique" ON "editorial_hidden_photo" USING btree ("project_id","src");