import type { Folder, NewFolder } from "../../db/types";

export abstract class FolderRepositoryPort {
  abstract getAll(): Promise<Folder[]>;
  abstract getById(id: string): Promise<Folder | null>;
  abstract getRoots(): Promise<Folder[]>;
  abstract getChildren(parentId: string): Promise<Folder[]>;
  abstract searchByName(query: string, limit: number): Promise<Folder[]>;

  abstract create(data: NewFolder): Promise<Folder>;
  abstract update(id: string, data: Partial<NewFolder>): Promise<Folder | null>;
  abstract hasDescendant(folderId: string, descendantId: string): Promise<boolean>;

  abstract softDelete(id: string): Promise<void>;
}
