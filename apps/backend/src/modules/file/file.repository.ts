import { asc, and, eq, isNull } from "drizzle-orm";

import { db } from "../../db/client";
import { files } from "../../db/schema";
import type { File, NewFile } from "../../db/types";
import { FileRepositoryPort } from "./file.interface";

export class FileRepository extends FileRepositoryPort {
  override async getById(id: string): Promise<File | null> {
    const result = await db
      .select()
      .from(files)
      .where(and(eq(files.id, id), isNull(files.deletedAt)))
      .limit(1);

    return result[0] ?? null;
  }

  override async getByFolderId(folderId: string): Promise<File[]> {
    return db
      .select()
      .from(files)
      .where(and(eq(files.folderId, folderId), isNull(files.deletedAt)))
      .orderBy(asc(files.name));
  }

  override async create(data: NewFile): Promise<File> {
    const result = await db.insert(files).values(data).returning();
    const created = result[0];

    if (!created) {
      throw new Error("Failed to create file.");
    }

    return created;
  }

  override async update(id: string, data: Partial<NewFile>): Promise<File | null> {
    const result = await db
      .update(files)
      .set({
        ...data,
        updatedAt: new Date(),
      })
      .where(and(eq(files.id, id), isNull(files.deletedAt)))
      .returning();

    return result[0] ?? null;
  }

  override async softDelete(id: string): Promise<void> {
    await db
      .update(files)
      .set({
        deletedAt: new Date(),
      })
      .where(and(eq(files.id, id), isNull(files.deletedAt)));
  }
}
