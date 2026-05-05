import type {
  ChunkUploadSessionDTO,
  ChunkUploadStatusDTO,
  CreateChunkUploadDTO,
  FileMutationResponseDTO,
  UploadChunkResponseDTO,
} from "shared-types";

import { getRedis } from "../../redis/client";
import { toFileDTO } from "../file/file.mapper";
import type { FileRepositoryPort } from "../file/file.interface";
import type { FolderRepositoryPort } from "./folder.interface";
import { FolderNotFoundError } from "./folder.service";

const uploadDirectory = process.env.UPLOAD_DIR ?? "./storage/uploads";
const chunkDirectory = `${uploadDirectory}/chunks`;
const sessionTtlSeconds = Number(process.env.UPLOAD_SESSION_TTL_SECONDS ?? 86_400);
const largeFileThresholdBytes = Number(process.env.LARGE_UPLOAD_THRESHOLD_BYTES ?? 100 * 1024 * 1024);

type UploadSession = {
  chunkSize: number;
  createdAt: string;
  folderId: string;
  mimeType: string | null;
  name: string;
  size: number;
  storageKey: string;
  totalChunks: number;
};

export class ChunkUploadNotFoundError extends Error {
  constructor(uploadId: string) {
    super(`Upload session ${uploadId} was not found.`);
    this.name = "ChunkUploadNotFoundError";
  }
}

export class ChunkUploadIncompleteError extends Error {
  constructor() {
    super("Upload cannot be completed until every chunk is uploaded.");
    this.name = "ChunkUploadIncompleteError";
  }
}

export class ChunkUploadService {
  constructor(
    private readonly folderRepository: FolderRepositoryPort,
    private readonly fileRepository: FileRepositoryPort,
  ) {}

  async createSession(folderId: string, data: CreateChunkUploadDTO): Promise<ChunkUploadSessionDTO> {
    const folder = await this.folderRepository.getById(folderId);

    if (!folder) {
      throw new FolderNotFoundError(folderId);
    }

    const uploadId = crypto.randomUUID();
    const storageKey = `${uploadId}-${sanitizeFileName(data.name)}`;
    const session: UploadSession = {
      chunkSize: data.chunkSize,
      createdAt: new Date().toISOString(),
      folderId,
      mimeType: data.mimeType,
      name: data.name,
      size: data.size,
      storageKey,
      totalChunks: data.totalChunks,
    };

    await ensureDirectories(uploadId);
    await getRedis().set(sessionKey(uploadId), JSON.stringify(session), "EX", sessionTtlSeconds);

    return this.toSessionDTO(uploadId, session, []);
  }

  async getStatus(folderId: string, uploadId: string): Promise<ChunkUploadStatusDTO> {
    const session = await this.getSession(uploadId);
    this.assertFolder(session, folderId);
    const uploadedChunks = await this.getUploadedChunks(uploadId);

    return {
      ...this.toSessionDTO(uploadId, session, uploadedChunks),
      isComplete: uploadedChunks.length === session.totalChunks,
    };
  }

  async uploadChunk(
    folderId: string,
    uploadId: string,
    chunkIndex: number,
    chunk: File,
  ): Promise<UploadChunkResponseDTO> {
    const session = await this.getSession(uploadId);
    this.assertFolder(session, folderId);

    if (!Number.isInteger(chunkIndex) || chunkIndex < 0 || chunkIndex >= session.totalChunks) {
      throw new RangeError("chunkIndex is outside the upload session range.");
    }

    await ensureDirectories(uploadId);
    await Bun.write(chunkPath(uploadId, chunkIndex), chunk);
    await getRedis().sadd(chunksKey(uploadId), String(chunkIndex));
    await getRedis().expire(chunksKey(uploadId), sessionTtlSeconds);

    return {
      chunkIndex,
      uploadedChunks: await this.getUploadedChunks(uploadId),
    };
  }

  async complete(folderId: string, uploadId: string): Promise<FileMutationResponseDTO> {
    const session = await this.getSession(uploadId);
    this.assertFolder(session, folderId);
    const uploadedChunks = await this.getUploadedChunks(uploadId);

    if (uploadedChunks.length !== session.totalChunks) {
      throw new ChunkUploadIncompleteError();
    }

    const finalPath = `${uploadDirectory}/${session.storageKey}`;
    await ensureUploadDirectory();

    const output = Bun.file(finalPath).writer();

    for (let index = 0; index < session.totalChunks; index += 1) {
      const chunkFile = Bun.file(chunkPath(uploadId, index));
      output.write(await chunkFile.arrayBuffer());
    }

    await output.end();

    const file = await this.fileRepository.create({
      folderId,
      mimeType: session.mimeType,
      name: session.name,
      size: session.size,
      storageKey: session.storageKey,
    });

    await getRedis().del(sessionKey(uploadId), chunksKey(uploadId));
    await Bun.$`rm -rf ${chunkUploadDirectory(uploadId)}`.quiet();

    return {
      file: toFileDTO(file),
    };
  }

  isLargeFile(size: number): boolean {
    return size > largeFileThresholdBytes;
  }

  private async getSession(uploadId: string): Promise<UploadSession> {
    const value = await getRedis().get(sessionKey(uploadId));

    if (!value) {
      throw new ChunkUploadNotFoundError(uploadId);
    }

    return JSON.parse(value) as UploadSession;
  }

  private async getUploadedChunks(uploadId: string): Promise<number[]> {
    const chunks = await getRedis().smembers(chunksKey(uploadId));

    return chunks
      .map((chunk) => Number(chunk))
      .filter(Number.isInteger)
      .sort((left, right) => left - right);
  }

  private assertFolder(session: UploadSession, folderId: string): void {
    if (session.folderId !== folderId) {
      throw new ChunkUploadNotFoundError("folder mismatch");
    }
  }

  private toSessionDTO(
    uploadId: string,
    session: UploadSession,
    uploadedChunks: number[],
  ): ChunkUploadSessionDTO {
    return {
      chunkSize: session.chunkSize,
      expiresAt: new Date(Date.now() + sessionTtlSeconds * 1000).toISOString(),
      totalChunks: session.totalChunks,
      uploadId,
      uploadedChunks,
    };
  }
}

const sessionKey = (uploadId: string): string => `uploads:${uploadId}:session`;
const chunksKey = (uploadId: string): string => `uploads:${uploadId}:chunks`;
const chunkUploadDirectory = (uploadId: string): string => `${chunkDirectory}/${uploadId}`;
const chunkPath = (uploadId: string, chunkIndex: number): string =>
  `${chunkUploadDirectory(uploadId)}/${chunkIndex}.part`;

const sanitizeFileName = (name: string): string =>
  name
    .trim()
    .replaceAll(/[^a-zA-Z0-9._-]/g, "_")
    .slice(0, 180) || "upload";

const ensureUploadDirectory = async (): Promise<void> => {
  await Bun.$`mkdir -p ${uploadDirectory}`.quiet();
};

const ensureDirectories = async (uploadId: string): Promise<void> => {
  await Bun.$`mkdir -p ${chunkUploadDirectory(uploadId)}`.quiet();
};
