import type { Folder, NewFolder } from "../../db/types";
import { FolderRepositoryPort } from "./folder.interface";

const now = new Date("2026-01-01T00:00:00.000Z");

export const sampleFolders: Folder[] = [
  {
    createdAt: now,
    deletedAt: null,
    id: "00000000-0000-4000-8000-000000000001",
    name: "Documents",
    parentId: null,
    updatedAt: now,
  },
  {
    createdAt: now,
    deletedAt: null,
    id: "00000000-0000-4000-8000-000000000002",
    name: "Pictures",
    parentId: null,
    updatedAt: now,
  },
  {
    createdAt: now,
    deletedAt: null,
    id: "00000000-0000-4000-8000-000000000003",
    name: "Projects",
    parentId: null,
    updatedAt: now,
  },
  {
    createdAt: now,
    deletedAt: null,
    id: "00000000-0000-4000-8000-000000000011",
    name: "Invoices",
    parentId: "00000000-0000-4000-8000-000000000001",
    updatedAt: now,
  },
  {
    createdAt: now,
    deletedAt: null,
    id: "00000000-0000-4000-8000-000000000012",
    name: "Reports",
    parentId: "00000000-0000-4000-8000-000000000001",
    updatedAt: now,
  },
  {
    createdAt: now,
    deletedAt: null,
    id: "00000000-0000-4000-8000-000000000021",
    name: "Vacations",
    parentId: "00000000-0000-4000-8000-000000000002",
    updatedAt: now,
  },
  {
    createdAt: now,
    deletedAt: null,
    id: "00000000-0000-4000-8000-000000000031",
    name: "Explorer App",
    parentId: "00000000-0000-4000-8000-000000000003",
    updatedAt: now,
  },
  {
    createdAt: now,
    deletedAt: null,
    id: "00000000-0000-4000-8000-000000000032",
    name: "API Service",
    parentId: "00000000-0000-4000-8000-000000000031",
    updatedAt: now,
  },
];

export class InMemoryFolderRepository extends FolderRepositoryPort {
  private readonly folders = [...sampleFolders];

  override async getAll(): Promise<Folder[]> {
    return this.activeFolders().sort(sortByParentAndName);
  }

  override async getById(id: string): Promise<Folder | null> {
    return this.activeFolders().find((folder) => folder.id === id) ?? null;
  }

  override async getRoots(): Promise<Folder[]> {
    return this.activeFolders()
      .filter((folder) => folder.parentId === null)
      .sort(sortByName);
  }

  override async getChildren(parentId: string): Promise<Folder[]> {
    return this.activeFolders()
      .filter((folder) => folder.parentId === parentId)
      .sort(sortByName);
  }

  override async searchByName(query: string, limit: number): Promise<Folder[]> {
    const normalizedQuery = query.toLowerCase();

    return this.activeFolders()
      .filter((folder) => folder.name.toLowerCase().includes(normalizedQuery))
      .sort(sortByName)
      .slice(0, limit);
  }

  override async create(data: NewFolder): Promise<Folder> {
    const folder: Folder = {
      createdAt: new Date(),
      deletedAt: null,
      id: crypto.randomUUID(),
      name: data.name,
      parentId: data.parentId ?? null,
      updatedAt: new Date(),
    };

    this.folders.push(folder);

    return folder;
  }

  override async update(id: string, data: Partial<NewFolder>): Promise<Folder | null> {
    const folder = this.folders.find((item) => item.id === id && item.deletedAt === null);

    if (!folder) {
      return null;
    }

    folder.name = data.name ?? folder.name;
    folder.parentId = data.parentId ?? folder.parentId;
    folder.updatedAt = new Date();

    return folder;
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
    const folder = this.folders.find((item) => item.id === id && item.deletedAt === null);

    if (folder) {
      folder.deletedAt = new Date();
    }
  }

  private activeFolders(): Folder[] {
    return this.folders.filter((folder) => folder.deletedAt === null);
  }
}

const sortByName = (left: Folder, right: Folder): number => left.name.localeCompare(right.name);

const sortByParentAndName = (left: Folder, right: Folder): number => {
  const parentComparison = (left.parentId ?? "").localeCompare(right.parentId ?? "");

  return parentComparison === 0 ? sortByName(left, right) : parentComparison;
};
