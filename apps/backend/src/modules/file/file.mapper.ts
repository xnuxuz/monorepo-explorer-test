import type { FileDTO } from "shared-types";

import type { File } from "../../db/types";

export const toFileDTO = (file: File): FileDTO => ({
  folderId: file.folderId,
  id: file.id,
  mimeType: file.mimeType,
  name: file.name,
  size: file.size,
  storageKey: file.storageKey,
});
