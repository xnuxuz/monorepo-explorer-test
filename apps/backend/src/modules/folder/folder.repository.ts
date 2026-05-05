import { db } from "../../db/client";
import { folders } from "../../db/schema";
import { and, asc, eq, ilike, isNull } from "drizzle-orm";
import { FolderRepositoryPort } from "./folder.interface";
import type { Folder, NewFolder } from "../../db/types";

export class FolderRepository extends FolderRepositoryPort {
  override async getAll(): Promise<Folder[]> {
    return db
      .select()
      .from(folders)
      .where(isNull(folders.deletedAt))
      .orderBy(asc(folders.parentId), asc(folders.name));
  }

  override async getById(id: string): Promise<Folder | null> {
    const result = await db
      .select()
      .from(folders)
      .where(
        and(
          eq(folders.id, id),
          isNull(folders.deletedAt),
        ),
      )
      .limit(1);

    return result[0] ?? null;
  }

  override async getRoots(): Promise<Folder[]> {
    return db
      .select()
      .from(folders)
      .where(
        and(
          isNull(folders.parentId),
          isNull(folders.deletedAt),
        ),
      )
      .orderBy(asc(folders.name));
  }

  override async getChildren(parentId: string): Promise<Folder[]> {
    return db
      .select()
      .from(folders)
      .where(
        and(
          eq(folders.parentId, parentId),
          isNull(folders.deletedAt),
        ),
      )
      .orderBy(asc(folders.name));
  }

  override async searchByName(query: string, limit: number): Promise<Folder[]> {
    return db
      .select()
      .from(folders)
      .where(
        and(
          ilike(folders.name, `%${query}%`),
          isNull(folders.deletedAt),
        ),
      )
      .orderBy(asc(folders.name))
      .limit(limit);
  }

  override async create(data: NewFolder): Promise<Folder> {
    const result = await db
      .insert(folders)
      .values(data)
      .returning();

    const created = result[0];

    if (!created) {
      throw new Error("Failed to create folder.");
    }

    return created;
  }

  override async update(id: string, data: Partial<NewFolder>): Promise<Folder | null> {
    const result = await db
      .update(folders)
      .set({
        ...data,
        updatedAt: new Date(),
      })
      .where(and(eq(folders.id, id), isNull(folders.deletedAt)))
      .returning();

    return result[0] ?? null;
  }

  override async hasDescendant(folderId: string, descendantId: string): Promise<boolean> {
    const allFolders = await this.getAll();
    let parentId = allFolders.find((folder) => folder.id === descendantId)?.parentId ?? null;

    while (parentId) {
      if (parentId === folderId) {
        return true;
      }

      parentId = allFolders.find((folder) => folder.id === parentId)?.parentId ?? null;
    }

    return false;
  }

  override async softDelete(id: string): Promise<void> {
    await db
      .update(folders)
      .set({
        deletedAt: new Date(),
      })
      .where(and(eq(folders.id, id), isNull(folders.deletedAt)));
  }
}
