import { Elysia, t } from "elysia";

import type { FileRepositoryPort } from "../file/file.interface";
import type { FolderRepositoryPort } from "./folder.interface";
import {
  ChunkUploadIncompleteError,
  ChunkUploadNotFoundError,
  ChunkUploadService,
} from "./chunk-upload.service";
import {
  FolderNotFoundError,
  FolderService,
  InvalidFolderMoveError,
} from "./folder.service";
import { FolderUploadService, UploadTooLargeError } from "./folder-upload.service";

export const createFolderModule = (
  folderRepository: FolderRepositoryPort,
  fileRepository: FileRepositoryPort,
) => {
  const folderService = new FolderService(folderRepository, fileRepository);
  const folderUploadService = new FolderUploadService(folderRepository, fileRepository);
  const chunkUploadService = new ChunkUploadService(folderRepository, fileRepository);

  return new Elysia({ prefix: "/api/v1/folders" })
    .get(
      "/tree",
      async () => folderService.getTree(),
      {
        detail: {
          description: "Return the complete folder tree for the left explorer panel.",
          tags: ["Folders"],
        },
      },
    )
    .post(
      "/",
      async ({ body }) => folderService.create(body),
      {
        body: t.Object({
          name: t.String({ minLength: 1, maxLength: 255 }),
          parentId: t.Nullable(t.String({ format: "uuid" })),
        }),
        detail: {
          description: "Create a folder.",
          tags: ["Folders"],
        },
      },
    )
    .get(
      "/search",
      async ({ query }) => folderService.search(query.q, query.limit ?? 20),
      {
        detail: {
          description: "Search folders by name.",
          tags: ["Folders"],
        },
        query: t.Object({
          limit: t.Optional(t.Number({ default: 20, maximum: 100, minimum: 1 })),
          q: t.String({ minLength: 1 }),
        }),
      },
    )
    .get(
      "/:id/children",
      async ({ params }) => folderService.getChildren(params.id),
      {
        detail: {
          description: "Return direct subfolders and files for the selected folder.",
          tags: ["Folders"],
        },
        params: t.Object({
          id: t.String({ format: "uuid" }),
        }),
      },
    )
    .patch(
      "/:id",
      async ({ body, params }) => folderService.rename(params.id, body),
      {
        body: t.Object({
          name: t.String({ minLength: 1, maxLength: 255 }),
        }),
        detail: {
          description: "Rename a folder.",
          tags: ["Folders"],
        },
        params: t.Object({
          id: t.String({ format: "uuid" }),
        }),
      },
    )
    .patch(
      "/:id/move",
      async ({ body, params }) => folderService.move(params.id, body),
      {
        body: t.Object({
          parentId: t.Nullable(t.String({ format: "uuid" })),
        }),
        detail: {
          description: "Move a folder by changing its parent id.",
          tags: ["Folders"],
        },
        params: t.Object({
          id: t.String({ format: "uuid" }),
        }),
      },
    )
    .post(
      "/:id/files",
      async ({ body, params }) => folderUploadService.upload(params.id, body.file),
      {
        body: t.Object({
          file: t.File(),
        }),
        detail: {
          description: "Upload a file into a folder.",
          tags: ["Files"],
        },
        params: t.Object({
          id: t.String({ format: "uuid" }),
        }),
      },
    )
    .post(
      "/:id/files/uploads",
      async ({ body, params }) => chunkUploadService.createSession(params.id, body),
      {
        body: t.Object({
          chunkSize: t.Number({ minimum: 1 }),
          mimeType: t.Nullable(t.String()),
          name: t.String({ minLength: 1, maxLength: 255 }),
          size: t.Number({ minimum: 1 }),
          totalChunks: t.Number({ minimum: 1 }),
        }),
        detail: {
          description: "Create or restart a Redis-backed resumable upload session.",
          tags: ["Files"],
        },
        params: t.Object({
          id: t.String({ format: "uuid" }),
        }),
      },
    )
    .get(
      "/:id/files/uploads/:uploadId",
      async ({ params }) => chunkUploadService.getStatus(params.id, params.uploadId),
      {
        detail: {
          description: "Return uploaded chunk indexes for resuming a large upload.",
          tags: ["Files"],
        },
        params: t.Object({
          id: t.String({ format: "uuid" }),
          uploadId: t.String({ format: "uuid" }),
        }),
      },
    )
    .post(
      "/:id/files/uploads/:uploadId/chunks",
      async ({ body, params }) =>
        chunkUploadService.uploadChunk(
          params.id,
          params.uploadId,
          Number(body.chunkIndex),
          body.chunk,
        ),
      {
        body: t.Object({
          chunk: t.File(),
          chunkIndex: t.String({ pattern: "^[0-9]+$" }),
        }),
        detail: {
          description: "Upload one chunk for a resumable file upload.",
          tags: ["Files"],
        },
        params: t.Object({
          id: t.String({ format: "uuid" }),
          uploadId: t.String({ format: "uuid" }),
        }),
      },
    )
    .post(
      "/:id/files/uploads/:uploadId/complete",
      async ({ params }) => chunkUploadService.complete(params.id, params.uploadId),
      {
        detail: {
          description: "Assemble all uploaded chunks and create the file record.",
          tags: ["Files"],
        },
        params: t.Object({
          id: t.String({ format: "uuid" }),
          uploadId: t.String({ format: "uuid" }),
        }),
      },
    )
    .delete(
      "/:id",
      async ({ params, set }) => {
        await folderService.delete(params.id);
        set.status = 204;
      },
      {
        detail: {
          description: "Soft delete a folder.",
          tags: ["Folders"],
        },
        params: t.Object({
          id: t.String({ format: "uuid" }),
        }),
      },
    )
    .onError(({ error, set }) => {
      if (error instanceof FolderNotFoundError) {
        set.status = 404;

        return {
          code: error.name,
          message: error.message,
        };
      }

      if (error instanceof InvalidFolderMoveError) {
        set.status = 409;

        return {
          code: error.name,
          message: error.message,
        };
      }

      if (error instanceof UploadTooLargeError || error instanceof ChunkUploadIncompleteError) {
        set.status = 409;

        return {
          code: error.name,
          message: error.message,
        };
      }

      if (error instanceof ChunkUploadNotFoundError) {
        set.status = 404;

        return {
          code: error.name,
          message: error.message,
        };
      }

      throw error;
    });
};
