import type {
  CreateFolderDTO,
  FolderChildrenResponseDTO,
  FolderDTO,
  FolderMutationResponseDTO,
  FolderSearchResponseDTO,
  FolderTreeDTO,
  FolderTreeResponseDTO,
  MoveFolderDTO,
  RenameFolderDTO,
} from "shared-types";

import type { Folder } from "../../db/types";
import { toFileDTO } from "../file/file.mapper";
import type { FileRepositoryPort } from "../file/file.interface";
import type { FolderRepositoryPort } from "./folder.interface";
import { toFolderDTO } from "./folder.mapper";

export class FolderNotFoundError extends Error {
  constructor(folderId: string) {
    super(`Folder ${folderId} was not found.`);
    this.name = "FolderNotFoundError";
  }
}

export class InvalidFolderMoveError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidFolderMoveError";
  }
}

export class FolderService {
  constructor(
    private readonly folderRepository: FolderRepositoryPort,
    private readonly fileRepository: FileRepositoryPort,
  ) {}

  async getTree(): Promise<FolderTreeResponseDTO> {
    const folders = await this.folderRepository.getAll();

    return {
      folders: this.buildTree(folders),
      total: folders.length,
    };
  }

  async getChildren(folderId: string): Promise<FolderChildrenResponseDTO> {
    const folder = await this.folderRepository.getById(folderId);

    if (!folder) {
      throw new FolderNotFoundError(folderId);
    }

    const [childFolders, files] = await Promise.all([
      this.folderRepository.getChildren(folderId),
      this.fileRepository.getByFolderId(folderId),
    ]);

    return {
      files: files.map(toFileDTO),
      folder: toFolderDTO(folder),
      folders: childFolders.map(toFolderDTO),
    };
  }

  async search(query: string, limit: number): Promise<FolderSearchResponseDTO> {
    const trimmedQuery = query.trim();

    if (!trimmedQuery) {
      return { folders: [] };
    }

    const folders = await this.folderRepository.searchByName(trimmedQuery, limit);

    return {
      folders: folders.map(toFolderDTO),
    };
  }

  async create(data: CreateFolderDTO): Promise<FolderMutationResponseDTO> {
    if (data.parentId) {
      const parent = await this.folderRepository.getById(data.parentId);

      if (!parent) {
        throw new FolderNotFoundError(data.parentId);
      }
    }

    const folder = await this.folderRepository.create({
      name: data.name.trim(),
      parentId: data.parentId,
    });

    return {
      folder: toFolderDTO(folder),
    };
  }

  async rename(folderId: string, data: RenameFolderDTO): Promise<FolderMutationResponseDTO> {
    const folder = await this.folderRepository.update(folderId, {
      name: data.name.trim(),
    });

    if (!folder) {
      throw new FolderNotFoundError(folderId);
    }

    return {
      folder: toFolderDTO(folder),
    };
  }

  async move(folderId: string, data: MoveFolderDTO): Promise<FolderMutationResponseDTO> {
    if (data.parentId === folderId) {
      throw new InvalidFolderMoveError("A folder cannot be moved into itself.");
    }

    const folder = await this.folderRepository.getById(folderId);

    if (!folder) {
      throw new FolderNotFoundError(folderId);
    }

    if (data.parentId) {
      const targetParent = await this.folderRepository.getById(data.parentId);

      if (!targetParent) {
        throw new FolderNotFoundError(data.parentId);
      }

      const isDescendant = await this.folderRepository.hasDescendant(folderId, data.parentId);

      if (isDescendant) {
        throw new InvalidFolderMoveError("A folder cannot be moved into its own descendant.");
      }
    }

    const updated = await this.folderRepository.update(folderId, {
      parentId: data.parentId,
    });

    if (!updated) {
      throw new FolderNotFoundError(folderId);
    }

    return {
      folder: toFolderDTO(updated),
    };
  }

  async delete(folderId: string): Promise<void> {
    const folder = await this.folderRepository.getById(folderId);

    if (!folder) {
      throw new FolderNotFoundError(folderId);
    }

    const folders = await this.folderRepository.getAll();
    const folderIdsToDelete = this.collectDescendantFolderIds(folderId, folders);

    for (const descendantFolderId of folderIdsToDelete) {
      const folderFiles = await this.fileRepository.getByFolderId(descendantFolderId);

      for (const file of folderFiles) {
        await this.fileRepository.softDelete(file.id);
      }
    }

    for (const descendantFolderId of folderIdsToDelete) {
      await this.folderRepository.softDelete(descendantFolderId);
    }
  }

  private buildTree(folders: Folder[]): FolderTreeDTO[] {
    const nodes = new Map<string, FolderTreeDTO>();
    const roots: FolderTreeDTO[] = [];

    for (const folder of folders) {
      nodes.set(folder.id, {
        ...toFolderDTO(folder),
        children: [],
      });
    }

    for (const folder of folders) {
      const node = nodes.get(folder.id);

      if (!node) {
        continue;
      }

      if (!folder.parentId) {
        roots.push(node);
        continue;
      }

      const parent = nodes.get(folder.parentId);

      if (parent) {
        parent.children.push(node);
      } else {
        roots.push(node);
      }
    }

    return roots;
  }

  private collectDescendantFolderIds(folderId: string, folders: Folder[]): string[] {
    const childrenByParentId = new Map<string, string[]>();

    for (const folder of folders) {
      if (!folder.parentId) {
        continue;
      }

      const children = childrenByParentId.get(folder.parentId) ?? [];
      children.push(folder.id);
      childrenByParentId.set(folder.parentId, children);
    }

    const toVisit = [folderId];
    const result: string[] = [];

    while (toVisit.length > 0) {
      const currentFolderId = toVisit.pop();

      if (!currentFolderId) {
        continue;
      }

      result.push(currentFolderId);

      const childFolderIds = childrenByParentId.get(currentFolderId) ?? [];

      for (const childFolderId of childFolderIds) {
        toVisit.push(childFolderId);
      }
    }

    return result;
  }
}
