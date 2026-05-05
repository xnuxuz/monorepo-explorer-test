<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

import ExplorerPanel from './components/ExplorerPanel.vue'
import FolderTree from './components/FolderTree.vue'
import SearchResults from './components/SearchResults.vue'
import { type ExplorerDragItem, useExplorerStore } from './stores/explorer.store'

const explorerStore = useExplorerStore()
const explorerLayout = ref<HTMLElement | null>(null)
const fileUploadInput = ref<HTMLInputElement | null>(null)
const folderUploadInput = ref<HTMLInputElement | null>(null)
const treePaneWidth = ref(360)
const searchQuery = ref('')
const minimumTreePaneWidth = 240
const maximumTreePaneWidth = 640

const selectedFolderName = computed(() => explorerStore.selectedFolder?.name ?? 'Home')

onMounted(() => {
  const savedTreePaneWidth = window.localStorage.getItem('infokes-tree-pane-width')

  if (savedTreePaneWidth) {
    const parsedWidth = Number(savedTreePaneWidth)

    if (Number.isFinite(parsedWidth)) {
      treePaneWidth.value = clampTreePaneWidth(parsedWidth)
    }
  }

  void explorerStore.loadTree()
  explorerStore.selectRoot()
})

onBeforeUnmount(() => {
  stopResize()
})

const handleSearch = () => {
  void explorerStore.search(searchQuery.value)
}

const dragMimeType = 'application/x-infokes-explorer-item'

const handleDragItem = (event: DragEvent, kind: ExplorerDragItem['kind'], id: string): void => {
  const payload: ExplorerDragItem = { id, kind }

  event.dataTransfer?.setData(dragMimeType, JSON.stringify(payload))
  event.dataTransfer?.setData('text/plain', id)
}

const parseDragItem = (event: DragEvent): ExplorerDragItem | null => {
  const value = event.dataTransfer?.getData(dragMimeType)

  if (!value) {
    return null
  }

  const parsed: unknown = JSON.parse(value)

  if (
    typeof parsed === 'object' &&
    parsed !== null &&
    'id' in parsed &&
    'kind' in parsed &&
    typeof parsed.id === 'string' &&
    (parsed.kind === 'file' || parsed.kind === 'folder')
  ) {
    return {
      id: parsed.id,
      kind: parsed.kind,
    }
  }

  return null
}

const handleDropToFolder = (folderId: string, event: DragEvent): void => {
  const item = parseDragItem(event)

  if (item) {
    void explorerStore.moveItemToFolder(item, folderId)
  }
}

const handleDropFiles = (event: DragEvent): void => {
  void handleDroppedItems(event)
}

const promptForName = (message: string, defaultValue = ''): string | null => {
  const value = window.prompt(message, defaultValue)
  const trimmedValue = value?.trim() ?? ''

  return trimmedValue.length > 0 ? trimmedValue : null
}

const handleCreateFolder = (): void => {
  const name = promptForName('Folder name')

  if (name) {
    void explorerStore.createFolder(name)
  }
}

const handleRenameFolder = (folderId: string, currentName: string): void => {
  const name = promptForName('Rename folder', currentName)

  if (name) {
    void explorerStore.renameFolder(folderId, name)
  }
}

const handleRenameFile = (fileId: string, currentName: string): void => {
  const name = promptForName('Rename file', currentName)

  if (name) {
    void explorerStore.renameFile(fileId, name)
  }
}

const handleOpenFolder = (folderId: string): void => {
  void explorerStore.selectFolder(folderId)
}

const handleOpenRoot = (): void => {
  explorerStore.selectRoot()
}

const handleOpenFile = (fileId: string): void => {
  const baseUrl = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000/api/v1'
  const normalizedBaseUrl = baseUrl.endsWith('/api/v1') ? baseUrl.slice(0, -7) : baseUrl

  window.open(`${normalizedBaseUrl}/api/v1/files/${fileId}/content`, '_blank', 'noopener')
}

const openFileUploadPicker = (): void => {
  fileUploadInput.value?.click()
}

const openFolderUploadPicker = (): void => {
  folderUploadInput.value?.click()
}

const handleFileInputChange = (event: Event): void => {
  const input = event.target as HTMLInputElement

  if (input.files && input.files.length > 0) {
    void explorerStore.uploadFiles(input.files)
  }

  input.value = ''
}

const handleFolderInputChange = (event: Event): void => {
  const input = event.target as HTMLInputElement

  if (input.files && input.files.length > 0) {
    void explorerStore.uploadFolderTree(input.files)
  }

  input.value = ''
}

const handleDroppedItems = async (event: DragEvent): Promise<void> => {
  const dataTransfer = event.dataTransfer

  if (!dataTransfer) {
    return
  }

  const items = Array.from(dataTransfer.items)
  const entries = items
    .map((item) => getAsEntry(item))
    .filter((entry): entry is FileSystemEntry => entry !== null)

  const hasDirectoryEntry = entries.some((entry) => entry.isDirectory)

  if (hasDirectoryEntry) {
    const droppedFiles = await collectDroppedFiles(entries)

    if (droppedFiles.length > 0) {
      void explorerStore.uploadFolderTree(droppedFiles)
    }

    return
  }

  if (dataTransfer.files.length > 0) {
    void explorerStore.uploadFiles(dataTransfer.files)
  }
}

const resizeTreePane = (clientX: number): void => {
  const layoutBounds = explorerLayout.value?.getBoundingClientRect()

  if (!layoutBounds) {
    return
  }

  const nextWidth = clampTreePaneWidth(clientX - layoutBounds.left)

  treePaneWidth.value = nextWidth
  window.localStorage.setItem('infokes-tree-pane-width', String(nextWidth))
}

const handleResizePointerMove = (event: PointerEvent): void => {
  resizeTreePane(event.clientX)
}

const stopResize = (): void => {
  window.removeEventListener('pointermove', handleResizePointerMove)
  window.removeEventListener('pointerup', stopResize)
}

const startResize = (event: PointerEvent): void => {
  if (window.innerWidth <= 760) {
    return
  }

  event.preventDefault()
  window.addEventListener('pointermove', handleResizePointerMove)
  window.addEventListener('pointerup', stopResize)
}

const clampTreePaneWidth = (width: number): number =>
  Math.min(Math.max(width, minimumTreePaneWidth), maximumTreePaneWidth)

type FileWithRelativePath = File & {
  relativePath?: string
}

type FileSystemEntry = {
  fullPath: string
  isDirectory: boolean
  isFile: boolean
  name: string
}

type FileSystemFileEntry = FileSystemEntry & {
  file: (successCallback: (file: File) => void, errorCallback?: (error: DOMException) => void) => void
}

type FileSystemDirectoryEntry = FileSystemEntry & {
  createReader: () => {
    readEntries: (
      successCallback: (entries: FileSystemEntry[]) => void,
      errorCallback?: (error: DOMException) => void,
    ) => void
  }
}

type DataTransferItemWithEntry = DataTransferItem & {
  webkitGetAsEntry?: () => FileSystemEntry | null
}

const getAsEntry = (item: DataTransferItem): FileSystemEntry | null => {
  const itemWithEntry = item as DataTransferItemWithEntry

  return itemWithEntry.webkitGetAsEntry ? itemWithEntry.webkitGetAsEntry() : null
}

const collectDroppedFiles = async (entries: FileSystemEntry[]): Promise<FileWithRelativePath[]> => {
  const result: FileWithRelativePath[] = []

  for (const entry of entries) {
    const files = await walkEntry(entry, '')
    result.push(...files)
  }

  return result
}

const walkEntry = async (entry: FileSystemEntry, parentPath: string): Promise<FileWithRelativePath[]> => {
  if (entry.isFile) {
    const file = await readFileEntry(entry as FileSystemFileEntry)
    const relativePath = parentPath.length > 0 ? `${parentPath}/${entry.name}` : entry.name
    ;(file as FileWithRelativePath).relativePath = relativePath

    return [file as FileWithRelativePath]
  }

  if (!entry.isDirectory) {
    return []
  }

  const directoryEntry = entry as FileSystemDirectoryEntry
  const directoryPath = parentPath.length > 0 ? `${parentPath}/${entry.name}` : entry.name
  const childEntries = await readDirectoryEntries(directoryEntry)
  const nestedFiles: FileWithRelativePath[] = []

  for (const childEntry of childEntries) {
    const childFiles = await walkEntry(childEntry, directoryPath)
    nestedFiles.push(...childFiles)
  }

  return nestedFiles
}

const readFileEntry = (entry: FileSystemFileEntry): Promise<File> =>
  new Promise((resolve, reject) => {
    entry.file(resolve, reject)
  })

const readDirectoryEntries = async (entry: FileSystemDirectoryEntry): Promise<FileSystemEntry[]> => {
  const reader = entry.createReader()
  const result: FileSystemEntry[] = []

  while (true) {
    const chunk = await new Promise<FileSystemEntry[]>((resolve, reject) => {
      reader.readEntries(resolve, reject)
    })

    if (chunk.length === 0) {
      return result
    }

    result.push(...chunk)
  }
}
</script>

<template>
  <main class="app-shell">
    <input
      ref="fileUploadInput"
      class="sr-only"
      type="file"
      multiple
      @change="handleFileInputChange"
    >
    <input
      ref="folderUploadInput"
      class="sr-only"
      type="file"
      multiple
      webkitdirectory
      @change="handleFolderInputChange"
    >

    <header class="app-toolbar">
      <div>
        <p class="eyebrow">Infokes Explorer</p>
        <h1>File Browser</h1>
      </div>

      <form class="search-form" @submit.prevent="handleSearch">
        <label class="sr-only" for="folder-search">Search folders</label>
        <input
          id="folder-search"
          v-model="searchQuery"
          class="search-input"
          placeholder="Search folders"
          type="search"
          @input="handleSearch"
        >
      </form>
    </header>

    <section
      ref="explorerLayout"
      class="explorer-layout"
      aria-label="Folder explorer"
      :style="{ '--tree-pane-width': `${treePaneWidth}px` }"
    >
      <aside class="tree-pane" aria-label="Folder structure">
        <div class="pane-header">
          <h2>Folders</h2>
          <span>{{ explorerStore.totalFolders }}</span>
        </div>

        <div class="tree-root-row">
          <button
            class="tree-root-button"
            :class="{ selected: explorerStore.selectedFolderId === null }"
            type="button"
            @click="handleOpenRoot"
          >
            <span class="folder-icon" aria-hidden="true" />
            <span class="folder-name">Home</span>
          </button>
        </div>

        <p v-if="explorerStore.isLoadingTree" class="state-text">Loading folders...</p>
        <p v-else-if="explorerStore.treeError" class="state-text error-text">
          {{ explorerStore.treeError }}
        </p>
        <FolderTree
          v-else
          :folders="explorerStore.visibleTree"
          :level="0"
          :expanded-folder-ids="explorerStore.expandedFolderIds"
          :selected-folder-id="explorerStore.selectedFolderId"
          @drop-to-folder="handleDropToFolder"
          @select-folder="explorerStore.selectFolder"
          @toggle-folder="explorerStore.toggleFolder"
        />

        <SearchResults
          v-if="searchQuery.trim().length > 0"
          :folders="explorerStore.searchResults"
          :is-loading="explorerStore.isSearching"
          :error="explorerStore.searchError"
          @select-folder="explorerStore.selectFolder"
        />
      </aside>

      <button
        class="pane-resizer"
        type="button"
        aria-label="Resize folder tree panel"
        @pointerdown="startResize"
      />

      <ExplorerPanel
        class="content-pane"
        :folder-name="selectedFolderName"
        :breadcrumb="explorerStore.selectedFolderPath"
        :subfolders="explorerStore.directSubfolders"
        :files="explorerStore.files"
        :is-loading="explorerStore.isLoadingChildren"
        :is-root-view="explorerStore.selectedFolderId === null"
        :error="explorerStore.childrenError"
        :mutation-error="explorerStore.mutationError"
        :upload-progress="explorerStore.uploadProgress"
        @create-folder="handleCreateFolder"
        @delete-file="explorerStore.deleteFile"
        @delete-folder="explorerStore.deleteFolder"
        @drag-item="handleDragItem"
        @drop-files="handleDropFiles"
        @open-file="handleOpenFile"
        @open-folder="handleOpenFolder"
        @open-root="handleOpenRoot"
        @rename-file="handleRenameFile"
        @rename-folder="handleRenameFolder"
        @request-upload-files="openFileUploadPicker"
        @request-upload-folder="openFolderUploadPicker"
      />
    </section>
  </main>
</template>
