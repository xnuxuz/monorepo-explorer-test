import { db, sql } from "./client";
import { files, folders } from "./schema";
import type { NewFile, NewFolder } from "./types";

const rootFolders: NewFolder[] = [
  {
    id: "00000000-0000-4000-8000-000000000001",
    name: "Documents",
    parentId: null,
  },
  {
    id: "00000000-0000-4000-8000-000000000002",
    name: "Pictures",
    parentId: null,
  },
  {
    id: "00000000-0000-4000-8000-000000000003",
    name: "Projects",
    parentId: null,
  },
];

const nestedFolders: NewFolder[] = [
  {
    id: "00000000-0000-4000-8000-000000000031",
    name: "Explorer App",
    parentId: "00000000-0000-4000-8000-000000000003",
  },
];

const seedFiles: NewFile[] = [
  {
    folderId: "00000000-0000-4000-8000-000000000001",
    id: "10000000-0000-4000-8000-000000000001",
    mimeType: "text/plain",
    name: "readme.txt",
    size: 24,
    storageKey: null,
  },
];

await db.insert(folders).values(rootFolders).onConflictDoNothing();
await db.insert(folders).values(nestedFolders).onConflictDoNothing();
await db.insert(files).values(seedFiles).onConflictDoNothing();
await sql.end();

console.log("Database seed completed.");
