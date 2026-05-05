import { bigint, type AnyPgColumn, index, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const folders = pgTable("folders", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  parentId: uuid("parent_id").references((): AnyPgColumn => folders.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  deletedAt: timestamp("deleted_at"),
},
  (table) => [
    index("folders_parent_id_idx").on(table.parentId),
    index("folders_name_idx").on(table.name),
    index("folders_deleted_at_idx").on(table.deletedAt),
  ],
);

export const files = pgTable("files", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  folderId: uuid("folder_id").notNull().references(() => folders.id, { onDelete: "cascade" }),
  mimeType: text("mime_type"),
  size: bigint("size", { mode: "number" }).default(0).notNull(),
  storageKey: text("storage_key"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  deletedAt: timestamp("deleted_at"),
},
  (table) => [
    index("files_folder_id_idx").on(table.folderId),
    index("files_name_idx").on(table.name),
    index("files_deleted_at_idx").on(table.deletedAt),
  ],
);
