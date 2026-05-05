<script setup lang="ts">
import type { FileDTO, FolderDTO } from 'shared-types'

defineProps<{
  breadcrumb: FolderDTO[]
  error: string | null
  files: FileDTO[]
  folderName: string
  isLoading: boolean
  isRootView: boolean
  mutationError: string | null
  subfolders: FolderDTO[]
  uploadProgress: string | null
}>()

const emit = defineEmits<{
  openFile: [fileId: string]
  openFolder: [folderId: string]
  openRoot: []
  createFolder: []
  deleteFile: [fileId: string]
  deleteFolder: [folderId: string]
  dragItem: [event: DragEvent, kind: 'file' | 'folder', id: string]
  dropFiles: [event: DragEvent]
  renameFile: [fileId: string, currentName: string]
  renameFolder: [folderId: string, currentName: string]
  requestUploadFiles: []
  requestUploadFolder: []
}>()
</script>

<template>
  <section
    aria-label="Direct folder contents"
    @dragover.prevent
    @drop.prevent="emit('dropFiles', $event)"
  >
    <div class="breadcrumb-bar">
      <button
        class="breadcrumb-button"
        type="button"
        @click="emit('openRoot')"
      >
        Home
      </button>
      <button
        v-for="folder in breadcrumb"
        :key="folder.id"
        class="breadcrumb-button"
        type="button"
        @click="emit('openFolder', folder.id)"
      >
        {{ folder.name }}
      </button>
      <span v-if="isRootView" class="breadcrumb-placeholder">Top level</span>
    </div>

    <div class="pane-header">
      <h2>{{ folderName }}</h2>
      <div class="pane-actions">
        <span>{{ subfolders.length }} folders · {{ files.length }} files</span>
        <button class="small-button" type="button" @click="emit('requestUploadFiles')">Upload files</button>
        <button class="small-button" type="button" @click="emit('requestUploadFolder')">Upload folder</button>
        <button class="small-button" type="button" @click="emit('createFolder')">New folder</button>
      </div>
    </div>

    <p v-if="isLoading" class="state-text">Loading contents...</p>
    <p v-else-if="error" class="state-text error-text">{{ error }}</p>
    <p v-else-if="mutationError" class="state-text error-text">{{ mutationError }}</p>
    <p v-else-if="uploadProgress" class="state-text">{{ uploadProgress }}</p>
    <div v-else-if="subfolders.length === 0 && files.length === 0" class="empty-state">
      This folder is empty.
      <span class="text-xs text-gray-400">
        support drag & drop file / folders uploads
      </span>
    </div>
    <div v-else class="content-grid">
      <article
        v-for="folder in subfolders"
        :key="folder.id"
        class="explorer-item"
        draggable="true"
        @dragstart="emit('dragItem', $event, 'folder', folder.id)"
        @dblclick="emit('openFolder', folder.id)"
      >
        <span class="large-folder-icon" aria-hidden="true" />
        <button class="item-main-button" type="button" @click="emit('openFolder', folder.id)">
          <h3 class="item-title">{{ folder.name }}</h3>
          <p class="item-meta">Folder</p>
        </button>
        <div class="item-actions">
          <button type="button" @click="emit('renameFolder', folder.id, folder.name)">Rename</button>
          <button type="button" @click="emit('deleteFolder', folder.id)">Delete</button>
        </div>
      </article>

      <article
        v-for="file in files"
        :key="file.id"
        class="explorer-item"
        draggable="true"
        @dragstart="emit('dragItem', $event, 'file', file.id)"
        @dblclick="emit('openFile', file.id)"
      >
        <span class="file-icon" aria-hidden="true" />
        <button class="item-main-button" type="button" @click="emit('openFile', file.id)">
          <h3 class="item-title">{{ file.name }}</h3>
          <p class="item-meta">{{ file.mimeType ?? 'File' }} · {{ file.size }} bytes</p>
        </button>
        <div class="item-actions">
          <button type="button" @click="emit('renameFile', file.id, file.name)">Rename</button>
          <button type="button" @click="emit('deleteFile', file.id)">Delete</button>
        </div>
      </article>
    </div>
  </section>
</template>
