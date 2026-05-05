import type { FileMutationResponseDTO } from "shared-types";

import { toFileDTO } from "../file/file.mapper";
import type { FileRepositoryPort } from "../file/file.interface";
import type { FolderRepositoryPort } from "./folder.interface";
import { FolderNotFoundError } from "./folder.service";

const uploadDirectory = process.env.UPLOAD_DIR ?? new URL("../../../storage/uploads", import.meta.url).pathname;
const largeFileThresholdBytes = Number(process.env.LARGE_UPLOAD_THRESHOLD_BYTES ?? 100 * 1024 * 1024);

export class UploadTooLargeError extends Error {
  constructor() {
    super(`Files larger than ${Math.floor(largeFileThresholdBytes / (1024 * 1024))}MB must use resumable chunk upload.`);
    this.name = "UploadTooLargeError";
  }
}

export class FolderUploadService {
  constructor(
    private readonly folderRepository: FolderRepositoryPort,
    private readonly fileRepository: FileRepositoryPort,
  ) {}

  async upload(folderId: string, file: File): Promise<FileMutationResponseDTO> {
    if (file.size > largeFileThresholdBytes) {
      throw new UploadTooLargeError();
    }

    const folder = await this.folderRepository.getById(folderId);

    if (!folder) {
      throw new FolderNotFoundError(folderId);
    }

    const storageKey = `${crypto.randomUUID()}-${sanitizeFileName(file.name)}`;
    const uploadPath = `${uploadDirectory}/${storageKey}`;

    await ensureUploadDirectory();
    await Bun.write(uploadPath, file);

    const created = await this.fileRepository.create({
      folderId,
      mimeType: file.type || null,
      name: file.name,
      size: file.size,
      storageKey,
    });

    return {
      file: toFileDTO(created),
    };
  }
}

const sanitizeFileName = (name: string): string =>
  name
    .trim()
    .replaceAll(/[^a-zA-Z0-9._-]/g, "_")
    .slice(0, 180) || "upload";

const ensureUploadDirectory = async (): Promise<void> => {
  await Bun.$`mkdir -p ${uploadDirectory}`.quiet();
};
