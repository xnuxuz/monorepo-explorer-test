CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS "folders" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "name" text NOT NULL,
  "parent_id" uuid,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL,
  "deleted_at" timestamp
);

CREATE TABLE IF NOT EXISTS "files" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "name" text NOT NULL,
  "folder_id" uuid NOT NULL,
  "mime_type" text,
  "size" bigint DEFAULT 0 NOT NULL,
  "storage_key" text,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL,
  "deleted_at" timestamp
);

DO $$ BEGIN
  ALTER TABLE "folders"
    ADD CONSTRAINT "folders_parent_id_folders_id_fk"
    FOREIGN KEY ("parent_id") REFERENCES "folders"("id") ON DELETE cascade;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  ALTER TABLE "files"
    ADD CONSTRAINT "files_folder_id_folders_id_fk"
    FOREIGN KEY ("folder_id") REFERENCES "folders"("id") ON DELETE cascade;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

CREATE INDEX IF NOT EXISTS "folders_parent_id_idx" ON "folders" ("parent_id");
CREATE INDEX IF NOT EXISTS "folders_name_idx" ON "folders" ("name");
CREATE INDEX IF NOT EXISTS "folders_deleted_at_idx" ON "folders" ("deleted_at");
CREATE INDEX IF NOT EXISTS "files_folder_id_idx" ON "files" ("folder_id");
CREATE INDEX IF NOT EXISTS "files_name_idx" ON "files" ("name");
CREATE INDEX IF NOT EXISTS "files_deleted_at_idx" ON "files" ("deleted_at");
