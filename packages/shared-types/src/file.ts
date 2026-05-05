export type FileDTO = {
  folderId: string;
  id: string;
  mimeType: string | null;
  name: string;
  size: number;
  storageKey: string | null;
};

export type CreateFileDTO = {
  folderId: string;
  mimeType?: string | null;
  name: string;
  size?: number;
  storageKey?: string | null;
};

export type RenameFileDTO = {
  name: string;
};

export type MoveFileDTO = {
  folderId: string;
};

export type FileMutationResponseDTO = {
  file: FileDTO;
};

export type CreateChunkUploadDTO = {
  chunkSize: number;
  mimeType: string | null;
  name: string;
  size: number;
  totalChunks: number;
};

export type ChunkUploadSessionDTO = {
  chunkSize: number;
  expiresAt: string;
  totalChunks: number;
  uploadId: string;
  uploadedChunks: number[];
};

export type ChunkUploadStatusDTO = ChunkUploadSessionDTO & {
  isComplete: boolean;
};

export type UploadChunkResponseDTO = {
  chunkIndex: number;
  uploadedChunks: number[];
};
