import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import type { FileDTO, FolderDTO, FolderTreeDTO } from 'shared-types'

import { folderApi } from '../api/folder.api'
import { getErrorMessage } from '../api/http-client'

export type ExplorerDragItem =
  | {
      id: string
      kind: 'file'
    }
  | {
      id: string
      kind: 'folder'
    }

export const useExplorerStore = defineStore('explorer', () => {
  const largeFileThresholdBytes = 100 * 1024 * 1024
  const chunkSizeBytes = 10 * 1024 * 1024
  const folders = ref<FolderTreeDTO[]>([])
  const directSubfolders = ref<FolderDTO[]>([])
  const files = ref<FileDTO[]>([])
  const searchResults = ref<FolderDTO[]>([])
  const expandedFolderIds = ref<Set<string>>(new Set())
  const selectedFolderId = ref<string | null>(null)
  const totalFolders = ref(0)
  const isLoadingTree = ref(false)
  const isLoadingChildren = ref(false)
  const isSearching = ref(false)
  const treeError = ref<string | null>(null)
  const childrenError = ref<string | null>(null)
  const searchError = ref<string | null>(null)
  const mutationError = ref<string | null>(null)
  const uploadProgress = ref<string | null>(null)
  let activeChildrenRequestId = 0

  const folderIndex = computed(() => {
    const index = new Map<string, FolderTreeDTO>()
    const stack = [...folders.value]

    while (stack.length > 0) {
      const current = stack.pop()

      if (current) {
        index.set(current.id, current)
        stack.push(...current.children)
      }
    }

    return index
  })

  const selectedFolder = computed(() => {
    if (!selectedFolderId.value) {
      return null
    }

    return folderIndex.value.get(selectedFolderId.value) ?? null
  })

  const rootFolders = computed<FolderDTO[]>(() =>
    folders.value.map((folder) => ({
      id: folder.id,
      name: folder.name,
      parentId: folder.parentId,
    })),
  )

  const selectedFolderPath = computed(() => {
    const path: FolderDTO[] = []

    if (!selectedFolderId.value) {
      return path
    }

    let current = folderIndex.value.get(selectedFolderId.value) ?? null

    while (current) {
      path.unshift({
        id: current.id,
        name: current.name,
        parentId: current.parentId,
      })

      current = current.parentId ? folderIndex.value.get(current.parentId) ?? null : null
    }

    return path
  })

  const visibleTree = computed(() => folders.value)

  const loadTree = async (): Promise<void> => {
    isLoadingTree.value = true
    treeError.value = null

    try {
      const response = await folderApi.getTree()

      folders.value = response.folders
      totalFolders.value = response.total

      if (!selectedFolderId.value) {
        selectRoot()
      }
    } catch (error) {
      treeError.value = getErrorMessage(error)
    } finally {
      isLoadingTree.value = false
    }
  }

  const refreshSelectedFolder = async (): Promise<void> => {
    if (selectedFolderId.value) {
      await selectFolder(selectedFolderId.value)
    } else {
      selectRoot()
    }
  }

  const selectRoot = (): void => {
    activeChildrenRequestId += 1
    selectedFolderId.value = null
    isLoadingChildren.value = false
    childrenError.value = null
    directSubfolders.value = rootFolders.value
    files.value = []
  }

  const toggleFolder = (folderId: string): void => {
    const nextExpandedFolderIds = new Set(expandedFolderIds.value)

    if (nextExpandedFolderIds.has(folderId)) {
      nextExpandedFolderIds.delete(folderId)
    } else {
      nextExpandedFolderIds.add(folderId)
    }

    expandedFolderIds.value = nextExpandedFolderIds
  }

  const expandAncestors = (folderId: string): void => {
    const nextExpandedFolderIds = new Set(expandedFolderIds.value)
    let current = folderIndex.value.get(folderId)

    while (current?.parentId) {
      nextExpandedFolderIds.add(current.parentId)
      current = folderIndex.value.get(current.parentId)
    }

    expandedFolderIds.value = nextExpandedFolderIds
  }

  const selectFolder = async (folderId: string): Promise<void> => {
    const requestId = activeChildrenRequestId + 1
    activeChildrenRequestId = requestId
    selectedFolderId.value = folderId
    expandAncestors(folderId)
    isLoadingChildren.value = true
    childrenError.value = null
    directSubfolders.value = []
    files.value = []

    try {
      const response = await folderApi.getChildren(folderId)

      if (requestId !== activeChildrenRequestId || selectedFolderId.value !== folderId) {
        return
      }

      directSubfolders.value = response.folders
      files.value = response.files
    } catch (error) {
      if (requestId !== activeChildrenRequestId || selectedFolderId.value !== folderId) {
        return
      }

      childrenError.value = getErrorMessage(error)
    } finally {
      if (requestId === activeChildrenRequestId && selectedFolderId.value === folderId) {
        isLoadingChildren.value = false
      }
    }
  }

  const search = async (query: string): Promise<void> => {
    const trimmedQuery = query.trim()

    if (!trimmedQuery) {
      searchResults.value = []
      searchError.value = null

      return
    }

    isSearching.value = true
    searchError.value = null

    try {
      const response = await folderApi.search(trimmedQuery)

      searchResults.value = response.folders
    } catch (error) {
      searchError.value = getErrorMessage(error)
    } finally {
      isSearching.value = false
    }
  }

  const createFolder = async (name: string): Promise<void> => {
    mutationError.value = null

    try {
      await folderApi.createFolder({
        name,
        parentId: selectedFolderId.value,
      })
      await loadTree()
      await refreshSelectedFolder()
    } catch (error) {
      mutationError.value = getErrorMessage(error)
    }
  }

  const renameFolder = async (folderId: string, name: string): Promise<void> => {
    mutationError.value = null

    try {
      await folderApi.renameFolder(folderId, { name })
      await loadTree()
      await refreshSelectedFolder()
    } catch (error) {
      mutationError.value = getErrorMessage(error)
    }
  }

  const deleteFolder = async (folderId: string): Promise<void> => {
    mutationError.value = null

    try {
      await folderApi.deleteFolder(folderId)
      await loadTree()

      if (selectedFolderId.value === folderId) {
        selectRoot()
      } else {
        await refreshSelectedFolder()
      }
    } catch (error) {
      mutationError.value = getErrorMessage(error)
    }
  }

  const renameFile = async (fileId: string, name: string): Promise<void> => {
    mutationError.value = null

    try {
      await folderApi.renameFile(fileId, { name })
      await refreshSelectedFolder()
    } catch (error) {
      mutationError.value = getErrorMessage(error)
    }
  }

  const deleteFile = async (fileId: string): Promise<void> => {
    mutationError.value = null

    try {
      await folderApi.deleteFile(fileId)
      await refreshSelectedFolder()
    } catch (error) {
      mutationError.value = getErrorMessage(error)
    }
  }

  const uploadFiles = async (fileList: FileList | File[]): Promise<void> => {
    if (!selectedFolderId.value) {
      mutationError.value = 'Select a folder before uploading files.'

      return
    }

    mutationError.value = null

    try {
      for (const file of Array.from(fileList)) {
        if (file.size > largeFileThresholdBytes) {
          await uploadLargeFile(selectedFolderId.value, file)
        } else {
          uploadProgress.value = `Uploading ${file.name}`
          await folderApi.uploadFile(selectedFolderId.value, file)
        }
      }

      uploadProgress.value = null
      await refreshSelectedFolder()
    } catch (error) {
      mutationError.value = getErrorMessage(error)
      uploadProgress.value = 'Upload paused. Drop the same file again to resume missing chunks.'
    }
  }

  const uploadFolderTree = async (fileList: FileList | File[]): Promise<void> => {
    mutationError.value = null

    try {
      const siblingKeyToId = new Map<string, string>()
      const registerFolder = (folder: FolderTreeDTO): void => {
        siblingKeyToId.set(buildSiblingKey(folder.parentId, folder.name), folder.id)

        for (const child of folder.children) {
          registerFolder(child)
        }
      }

      for (const folder of folders.value) {
        registerFolder(folder)
      }

      const fileEntries = Array.from(fileList)

      for (const file of fileEntries) {
        const relativePath = getRelativePath(file)
        const pathSegments = relativePath.split('/').filter(Boolean)

        if (pathSegments.length <= 1) {
          if (selectedFolderId.value) {
            await uploadOneFile(selectedFolderId.value, file)
          }

          continue
        }

        const directorySegments = pathSegments.slice(0, -1)
        let parentId = selectedFolderId.value

        for (const segment of directorySegments) {
          const siblingKey = buildSiblingKey(parentId, segment)
          const existingFolderId = siblingKeyToId.get(siblingKey)

          if (existingFolderId) {
            parentId = existingFolderId
            continue
          }

          uploadProgress.value = `Creating folder ${segment}`
          const response = await folderApi.createFolder({
            name: segment,
            parentId,
          })

          siblingKeyToId.set(siblingKey, response.folder.id)
          parentId = response.folder.id
        }

        if (parentId) {
          await uploadOneFile(parentId, file)
        }
      }

      uploadProgress.value = null
      await loadTree()
      await refreshSelectedFolder()
    } catch (error) {
      mutationError.value = getErrorMessage(error)
      uploadProgress.value = null
    }
  }

  const uploadLargeFile = async (folderId: string, file: File): Promise<void> => {
    const uploadKey = buildUploadKey(folderId, file)
    let uploadId = localStorage.getItem(uploadKey)
    const totalChunks = Math.ceil(file.size / chunkSizeBytes)

    if (!uploadId) {
      const session = await folderApi.createChunkUpload(folderId, {
        chunkSize: chunkSizeBytes,
        mimeType: file.type || null,
        name: file.name,
        size: file.size,
        totalChunks,
      })
      uploadId = session.uploadId
      localStorage.setItem(uploadKey, uploadId)
    }

    let uploadedChunks = await getUploadedChunkSet(folderId, uploadId, uploadKey)

    for (let chunkIndex = 0; chunkIndex < totalChunks; chunkIndex += 1) {
      if (uploadedChunks.has(chunkIndex)) {
        continue
      }

      const start = chunkIndex * chunkSizeBytes
      const end = Math.min(start + chunkSizeBytes, file.size)
      const chunk = file.slice(start, end)

      uploadProgress.value = `Uploading ${file.name} chunk ${chunkIndex + 1}/${totalChunks}`
      const response = await folderApi.uploadChunk(folderId, uploadId, chunkIndex, chunk)
      uploadedChunks = new Set(response.uploadedChunks)
    }

    await folderApi.completeChunkUpload(folderId, uploadId)
    localStorage.removeItem(uploadKey)
  }

  const getUploadedChunkSet = async (
    folderId: string,
    uploadId: string,
    uploadKey: string,
  ): Promise<Set<number>> => {
    try {
      const status = await folderApi.getChunkUploadStatus(folderId, uploadId)

      return new Set(status.uploadedChunks)
    } catch {
      localStorage.removeItem(uploadKey)

      return new Set()
    }
  }

  const buildUploadKey = (folderId: string, file: File): string =>
    `infokes-upload:${folderId}:${file.name}:${file.size}:${file.lastModified}`

  const moveItemToFolder = async (item: ExplorerDragItem, targetFolderId: string): Promise<void> => {
    mutationError.value = null

    try {
      if (item.kind === 'folder') {
        await folderApi.moveFolder(item.id, { parentId: targetFolderId })
        expandedFolderIds.value = new Set([...expandedFolderIds.value, targetFolderId])
        await loadTree()
      } else {
        await folderApi.moveFile(item.id, { folderId: targetFolderId })
      }

      await refreshSelectedFolder()
    } catch (error) {
      mutationError.value = getErrorMessage(error)
    }
  }

  const uploadOneFile = async (folderId: string, file: File): Promise<void> => {
    if (file.size > largeFileThresholdBytes) {
      await uploadLargeFile(folderId, file)
      return
    }

    uploadProgress.value = `Uploading ${file.name}`
    await folderApi.uploadFile(folderId, file)
  }

  const buildSiblingKey = (parentId: string | null, name: string): string =>
    `${parentId ?? 'root'}:${name.trim().toLocaleLowerCase()}`

  const getRelativePath = (file: File): string => {
    const fileWithRelativePath = file as File & {
      relativePath?: string
      webkitRelativePath?: string
    }

    if (fileWithRelativePath.relativePath && fileWithRelativePath.relativePath.length > 0) {
      return fileWithRelativePath.relativePath
    }

    if (fileWithRelativePath.webkitRelativePath && fileWithRelativePath.webkitRelativePath.length > 0) {
      return fileWithRelativePath.webkitRelativePath
    }

    return file.name
  }

  return {
    childrenError,
    directSubfolders,
    expandedFolderIds,
    files,
    folders,
    isLoadingChildren,
    isLoadingTree,
    isSearching,
    loadTree,
    createFolder,
    deleteFile,
    deleteFolder,
    search,
    searchError,
    searchResults,
    moveItemToFolder,
    mutationError,
    renameFile,
    renameFolder,
    selectFolder,
    selectedFolder,
    selectedFolderPath,
    selectedFolderId,
    selectRoot,
    toggleFolder,
    totalFolders,
    treeError,
    uploadFiles,
    uploadFolderTree,
    uploadProgress,
    visibleTree,
  }
})
