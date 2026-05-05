import type { FileMutationResponseDTO } from "shared-types";

import { toFileDTO } from "./file.mapper";
import type { FileRepositoryPort } from "./file.interface";
import type { FolderRepositoryPort } from "../folder/folder.interface";
import { FolderNotFoundError } from "../folder/folder.service";

export class FileNotFoundError extends Error {
  constructor(fileId: string) {
    super(`File ${fileId} was not found.`);
    this.name = "FileNotFoundError";
  }
}

export class FileContentUnavailableError extends Error {
  constructor(fileId: string) {
    super(`File content for ${fileId} is not available.`);
    this.name = "FileContentUnavailableError";
  }
}

export class FileService {
  constructor(
    private readonly fileRepository: FileRepositoryPort,
    private readonly folderRepository: FolderRepositoryPort,
  ) {}

  async rename(fileId: string, name: string): Promise<FileMutationResponseDTO> {
    const file = await this.fileRepository.update(fileId, { name: name.trim() });

    if (!file) {
      throw new FileNotFoundError(fileId);
    }

    return {
      file: toFileDTO(file),
    };
  }

  async move(fileId: string, folderId: string): Promise<FileMutationResponseDTO> {
    const targetFolder = await this.folderRepository.getById(folderId);

    if (!targetFolder) {
      throw new FolderNotFoundError(folderId);
    }

    const file = await this.fileRepository.update(fileId, { folderId });

    if (!file) {
      throw new FileNotFoundError(fileId);
    }

    return {
      file: toFileDTO(file),
    };
  }

  async delete(fileId: string): Promise<void> {
    const file = await this.fileRepository.getById(fileId);

    if (!file) {
      throw new FileNotFoundError(fileId);
    }

    await this.fileRepository.softDelete(fileId);
  }

  async getContent(fileId: string): Promise<{ file: Bun.BunFile; mimeType: string; name: string }> {
    const fileRecord = await this.fileRepository.getById(fileId);

    if (!fileRecord) {
      throw new FileNotFoundError(fileId);
    }

    if (!fileRecord.storageKey) {
      throw new FileContentUnavailableError(fileId);
    }

    const uploadDirectory = process.env.UPLOAD_DIR ?? "./storage/uploads";
    const file = Bun.file(`${uploadDirectory}/${fileRecord.storageKey}`);

    if (!(await file.exists())) {
      throw new FileContentUnavailableError(fileId);
    }

    return {
      file,
      mimeType: fileRecord.mimeType ?? "application/octet-stream",
      name: fileRecord.name,
    };
  }
}
