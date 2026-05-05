import type { FileRepositoryPort } from "./file/file.interface";
import { InMemoryFileRepository } from "./file/in-memory-file.repository";
import type { FolderRepositoryPort } from "./folder/folder.interface";
import { InMemoryFolderRepository } from "./folder/in-memory-folder.repository";

export type RepositoryContainer = {
  fileRepository: FileRepositoryPort;
  folderRepository: FolderRepositoryPort;
};

export const createRepositories = async (): Promise<RepositoryContainer> => {
  if (process.env.USE_DATABASE !== "false") {
    const [{ FileRepository }, { FolderRepository }] = await Promise.all([
      import("./file/file.repository"),
      import("./folder/folder.repository"),
    ]);

    return {
      fileRepository: new FileRepository(),
      folderRepository: new FolderRepository(),
    };
  }

  return {
    fileRepository: new InMemoryFileRepository(),
    folderRepository: new InMemoryFolderRepository(),
  };
};
