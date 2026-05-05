export type FolderDTO = {
  id: string;
  name: string;
  parentId: string | null;
};

export type FolderTreeDTO = FolderDTO & {
  children: FolderTreeDTO[];
};

export type CreateFolderDTO = {
  name: string;
  parentId: string | null;
};

export type RenameFolderDTO = {
  name: string;
};

export type MoveFolderDTO = {
  parentId: string | null;
};

export type FolderMutationResponseDTO = {
  folder: FolderDTO;
};

export type FolderChildrenResponseDTO = {
  folder: FolderDTO;
  folders: FolderDTO[];
  files: import("./file").FileDTO[];
};

export type FolderTreeResponseDTO = {
  folders: FolderTreeDTO[];
  total: number;
};

export type FolderSearchResponseDTO = {
  folders: FolderDTO[];
};
