import type {
  ChunkUploadSessionDTO,
  ChunkUploadStatusDTO,
  CreateFolderDTO,
  CreateChunkUploadDTO,
  FileMutationResponseDTO,
  FolderChildrenResponseDTO,
  FolderMutationResponseDTO,
  FolderSearchResponseDTO,
  FolderTreeResponseDTO,
  MoveFileDTO,
  MoveFolderDTO,
  RenameFileDTO,
  RenameFolderDTO,
  UploadChunkResponseDTO,
} from 'shared-types'

import { httpClient } from './http-client'

export const folderApi = {
  async getTree(): Promise<FolderTreeResponseDTO> {
    const response = await httpClient.get<FolderTreeResponseDTO>('/folders/tree')

    return response.data
  },

  async getChildren(folderId: string): Promise<FolderChildrenResponseDTO> {
    const response = await httpClient.get<FolderChildrenResponseDTO>(`/folders/${folderId}/children`)

    return response.data
  },

  async createFolder(payload: CreateFolderDTO): Promise<FolderMutationResponseDTO> {
    const response = await httpClient.post<FolderMutationResponseDTO>('/folders', payload)

    return response.data
  },

  async renameFolder(folderId: string, payload: RenameFolderDTO): Promise<FolderMutationResponseDTO> {
    const response = await httpClient.patch<FolderMutationResponseDTO>(`/folders/${folderId}`, payload)

    return response.data
  },

  async moveFolder(folderId: string, payload: MoveFolderDTO): Promise<FolderMutationResponseDTO> {
    const response = await httpClient.patch<FolderMutationResponseDTO>(`/folders/${folderId}/move`, payload)

    return response.data
  },

  async deleteFolder(folderId: string): Promise<void> {
    await httpClient.delete(`/folders/${folderId}`)
  },

  async uploadFile(folderId: string, file: File): Promise<FileMutationResponseDTO> {
    const formData = new FormData()
    formData.append('file', file)

    const response = await httpClient.post<FileMutationResponseDTO>(`/folders/${folderId}/files`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    })

    return response.data
  },

  async createChunkUpload(folderId: string, payload: CreateChunkUploadDTO): Promise<ChunkUploadSessionDTO> {
    const response = await httpClient.post<ChunkUploadSessionDTO>(`/folders/${folderId}/files/uploads`, payload)

    return response.data
  },

  async getChunkUploadStatus(folderId: string, uploadId: string): Promise<ChunkUploadStatusDTO> {
    const response = await httpClient.get<ChunkUploadStatusDTO>(`/folders/${folderId}/files/uploads/${uploadId}`)

    return response.data
  },

  async uploadChunk(
    folderId: string,
    uploadId: string,
    chunkIndex: number,
    chunk: Blob,
  ): Promise<UploadChunkResponseDTO> {
    const formData = new FormData()
    formData.append('chunkIndex', String(chunkIndex))
    formData.append('chunk', chunk)

    const response = await httpClient.post<UploadChunkResponseDTO>(
      `/folders/${folderId}/files/uploads/${uploadId}/chunks`,
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      },
    )

    return response.data
  },

  async completeChunkUpload(folderId: string, uploadId: string): Promise<FileMutationResponseDTO> {
    const response = await httpClient.post<FileMutationResponseDTO>(
      `/folders/${folderId}/files/uploads/${uploadId}/complete`,
    )

    return response.data
  },

  async renameFile(fileId: string, payload: RenameFileDTO): Promise<FileMutationResponseDTO> {
    const response = await httpClient.patch<FileMutationResponseDTO>(`/files/${fileId}`, payload)

    return response.data
  },

  async moveFile(fileId: string, payload: MoveFileDTO): Promise<FileMutationResponseDTO> {
    const response = await httpClient.patch<FileMutationResponseDTO>(`/files/${fileId}/move`, payload)

    return response.data
  },

  async deleteFile(fileId: string): Promise<void> {
    await httpClient.delete(`/files/${fileId}`)
  },

  async search(query: string, limit = 20): Promise<FolderSearchResponseDTO> {
    const response = await httpClient.get<FolderSearchResponseDTO>('/folders/search', {
      params: {
        limit,
        q: query,
      },
    })

    return response.data
  },
}
