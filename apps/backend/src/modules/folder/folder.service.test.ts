import { describe, expect, test } from "bun:test";

import type { File, Folder, NewFile, NewFolder } from "../../db/types";
import { FileRepositoryPort } from "../file/file.interface";
import { FolderRepositoryPort } from "./folder.interface";
import { FolderService } from "./folder.service";

class InMemoryFolderRepository extends FolderRepositoryPort {
  constructor(private readonly folders: Folder[]) {
    super();
  }

  override async getAll(): Promise<Folder[]> {
    return this.folders;
  }

  override async getById(id: string): Promise<Folder | null> {
    return this.folders.find((folder) => folder.id === id) ?? null;
  }

  override async getRoots(): Promise<Folder[]> {
    return this.folders.filter((folder) => folder.parentId === null);
  }

  override async getChildren(parentId: string): Promise<Folder[]> {
    return this.folders.filter((folder) => folder.parentId === parentId);
  }

  override async searchByName(query: string, limit: number): Promise<Folder[]> {
    const normalizedQuery = query.toLowerCase();

    return this.folders
      .filter((folder) => folder.name.toLowerCase().includes(normalizedQuery))
      .slice(0, limit);
  }

  override async create(data: NewFolder): Promise<Folder> {
    return {
      createdAt: new Date(),
      deletedAt: null,
      id: crypto.randomUUID(),
      name: data.name,
      parentId: data.parentId ?? null,
      updatedAt: new Date(),
    };
  }

  override async update(): Promise<Folder | null> {
    return null;
  }

  override async hasDescendant(folderId: string, descendantId: string): Promise<boolean> {
    let parentId = this.folders.find((folder) => folder.id === descendantId)?.parentId ?? null;

    while (parentId) {
      if (parentId === folderId) {
        return true;
      }

      parentId = this.folders.find((folder) => folder.id === parentId)?.parentId ?? null;
    }

    return false;
  }

  override async softDelete(id: string): Promise<void> {
    const folder = this.folders.find((item) => item.id === id);

    if (folder) {
      folder.deletedAt = new Date();
    }
  }
}

class InMemoryFileRepository extends FileRepositoryPort {
  constructor(private readonly files: File[]) {
    super();
  }

  override async getById(id: string): Promise<File | null> {
    return this.files.find((file) => file.id === id) ?? null;
  }

  override async getByFolderId(folderId: string): Promise<File[]> {
    return this.files.filter((file) => file.folderId === folderId);
  }

  override async create(data: NewFile): Promise<File> {
    return {
      createdAt: new Date(),
      deletedAt: null,
      folderId: data.folderId,
      id: crypto.randomUUID(),
      mimeType: data.mimeType ?? null,
      name: data.name,
      size: data.size ?? 0,
      storageKey: data.storageKey ?? null,
      updatedAt: new Date(),
    };
  }

  override async update(): Promise<File | null> {
    return null;
  }

  override async softDelete(id: string): Promise<void> {
    const file = this.files.find((item) => item.id === id);

    if (file) {
      file.deletedAt = new Date();
    }
  }
}

const now = new Date("2026-01-01T00:00:00.000Z");
const folders: Folder[] = [
  { createdAt: now, deletedAt: null, id: "root", name: "Root", parentId: null, updatedAt: now },
  { createdAt: now, deletedAt: null, id: "child", name: "Child", parentId: "root", updatedAt: now },
  { createdAt: now, deletedAt: null, id: "grandchild", name: "Grandchild", parentId: "child", updatedAt: now },
];

describe("FolderService", () => {
  test("builds an unlimited-depth folder tree from flat rows", async () => {
    const service = new FolderService(
      new InMemoryFolderRepository(folders),
      new InMemoryFileRepository([]),
    );

    const response = await service.getTree();

    expect(response.total).toBe(3);
    expect(response.folders[0]?.children[0]?.children[0]?.name).toBe("Grandchild");
  });

  test("returns only direct subfolders and files for a folder", async () => {
    const service = new FolderService(
      new InMemoryFolderRepository(folders),
      new InMemoryFileRepository([
        {
          createdAt: now,
          deletedAt: null,
          folderId: "root",
          id: "file",
          mimeType: "text/plain",
          name: "readme.txt",
          size: 24,
          storageKey: null,
          updatedAt: now,
        },
      ]),
    );

    const response = await service.getChildren("root");

    expect(response.folders).toHaveLength(1);
    expect(response.folders[0]?.id).toBe("child");
    expect(response.files[0]?.name).toBe("readme.txt");
  });

  test("soft deletes descendant folders and descendant files when deleting a parent", async () => {
    const mutableFolders: Folder[] = folders.map((folder) => ({ ...folder }));
    const mutableFiles: File[] = [
      {
        createdAt: now,
        deletedAt: null,
        folderId: "child",
        id: "file-child",
        mimeType: "text/plain",
        name: "child.txt",
        size: 10,
        storageKey: null,
        updatedAt: now,
      },
      {
        createdAt: now,
        deletedAt: null,
        folderId: "grandchild",
        id: "file-grandchild",
        mimeType: "text/plain",
        name: "grandchild.txt",
        size: 10,
        storageKey: null,
        updatedAt: now,
      },
    ];

    const service = new FolderService(
      new InMemoryFolderRepository(mutableFolders),
      new InMemoryFileRepository(mutableFiles),
    );

    await service.delete("root");

    expect(mutableFolders.every((folder) => folder.deletedAt instanceof Date)).toBe(true);
    expect(mutableFiles.every((file) => file.deletedAt instanceof Date)).toBe(true);
  });
});
