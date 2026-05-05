import type { File, NewFile } from "../../db/types";
import { FileRepositoryPort } from "./file.interface";

const now = new Date("2026-01-01T00:00:00.000Z");

export class InMemoryFileRepository extends FileRepositoryPort {
  private readonly files: File[] = [
    {
      createdAt: now,
      deletedAt: null,
      folderId: "00000000-0000-4000-8000-000000000001",
      id: "10000000-0000-4000-8000-000000000001",
      mimeType: "text/plain",
      name: "readme.txt",
      size: 24,
      storageKey: null,
      updatedAt: now,
    },
    {
      createdAt: now,
      deletedAt: null,
      folderId: "00000000-0000-4000-8000-000000000032",
      id: "10000000-0000-4000-8000-000000000002",
      mimeType: "application/sql",
      name: "schema.sql",
      size: 128,
      storageKey: null,
      updatedAt: now,
    },
  ];

  override async getById(id: string): Promise<File | null> {
    return this.files.find((file) => file.id === id && file.deletedAt === null) ?? null;
  }

  override async getByFolderId(folderId: string): Promise<File[]> {
    return this.files
      .filter((file) => file.folderId === folderId && file.deletedAt === null)
      .sort((left, right) => left.name.localeCompare(right.name));
  }

  override async create(data: NewFile): Promise<File> {
    const file: File = {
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

    this.files.push(file);

    return file;
  }

  override async update(id: string, data: Partial<NewFile>): Promise<File | null> {
    const file = this.files.find((item) => item.id === id && item.deletedAt === null);

    if (!file) {
      return null;
    }

    file.folderId = data.folderId ?? file.folderId;
    file.mimeType = data.mimeType ?? file.mimeType;
    file.name = data.name ?? file.name;
    file.size = data.size ?? file.size;
    file.storageKey = data.storageKey ?? file.storageKey;
    file.updatedAt = new Date();

    return file;
  }

  override async softDelete(id: string): Promise<void> {
    const file = this.files.find((item) => item.id === id && item.deletedAt === null);

    if (file) {
      file.deletedAt = new Date();
    }
  }
}
