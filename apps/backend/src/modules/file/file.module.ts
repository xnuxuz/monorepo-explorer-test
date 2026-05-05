import { Elysia, t } from "elysia";

import { FileContentUnavailableError, FileNotFoundError, FileService } from "./file.service";
import type { FileRepositoryPort } from "./file.interface";
import type { FolderRepositoryPort } from "../folder/folder.interface";
import { FolderNotFoundError } from "../folder/folder.service";

export const createFileModule = (
  fileRepository: FileRepositoryPort,
  folderRepository: FolderRepositoryPort,
) => {
  const fileService = new FileService(fileRepository, folderRepository);

  return new Elysia({ prefix: "/api/v1/files" })
    .get(
      "/:id/content",
      async ({ params, set }) => {
        const content = await fileService.getContent(params.id);

        set.headers["Content-Type"] = content.mimeType;
        set.headers["Content-Disposition"] = `inline; filename="${content.name.replaceAll('"', "")}"`;

        return content.file;
      },
      {
        detail: {
          description: "Open one uploaded file content.",
          tags: ["Files"],
        },
        params: t.Object({
          id: t.String({ format: "uuid" }),
        }),
      },
    )
    .patch(
      "/:id",
      async ({ body, params }) => fileService.rename(params.id, body.name),
      {
        body: t.Object({
          name: t.String({ minLength: 1, maxLength: 255 }),
        }),
        detail: {
          description: "Rename one file.",
          tags: ["Files"],
        },
        params: t.Object({
          id: t.String({ format: "uuid" }),
        }),
      },
    )
    .patch(
      "/:id/move",
      async ({ body, params }) => fileService.move(params.id, body.folderId),
      {
        body: t.Object({
          folderId: t.String({ format: "uuid" }),
        }),
        detail: {
          description: "Move one file to another folder.",
          tags: ["Files"],
        },
        params: t.Object({
          id: t.String({ format: "uuid" }),
        }),
      },
    )
    .delete(
      "/:id",
      async ({ params, set }) => {
        await fileService.delete(params.id);
        set.status = 204;
      },
      {
        detail: {
          description: "Soft delete one file.",
          tags: ["Files"],
        },
        params: t.Object({
          id: t.String({ format: "uuid" }),
        }),
      },
    )
    .onError(({ error, set }) => {
      if (error instanceof FileNotFoundError || error instanceof FolderNotFoundError) {
        set.status = 404;

        return {
          code: error.name,
          message: error.message,
        };
      }

      if (error instanceof FileContentUnavailableError) {
        set.status = 409;

        return {
          code: error.name,
          message: error.message,
        };
      }

      throw error;
    });
};
