import type { FolderDTO } from "shared-types";

import type { Folder } from "../../db/types";

export const toFolderDTO = (folder: Folder): FolderDTO => ({
  id: folder.id,
  name: folder.name,
  parentId: folder.parentId,
});
