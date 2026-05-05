import type { File, NewFile } from "../../db/types";

export abstract class FileRepositoryPort {
  abstract getById(id: string): Promise<File | null>;
  abstract getByFolderId(folderId: string): Promise<File[]>;
  abstract create(data: NewFile): Promise<File>;
  abstract update(id: string, data: Partial<NewFile>): Promise<File | null>;
  abstract softDelete(id: string): Promise<void>;
}
