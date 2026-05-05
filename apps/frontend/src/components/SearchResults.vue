<script setup lang="ts">
import type { FolderDTO } from 'shared-types'

defineProps<{
  error: string | null
  folders: FolderDTO[]
  isLoading: boolean
}>()

const emit = defineEmits<{
  selectFolder: [folderId: string]
}>()
</script>

<template>
  <section class="search-results" aria-label="Folder search results">
    <div class="pane-header compact">
      <h2>Search</h2>
      <span>{{ folders.length }}</span>
    </div>

    <p v-if="isLoading" class="state-text">Searching...</p>
    <p v-else-if="error" class="state-text error-text">{{ error }}</p>
    <p v-else-if="folders.length === 0" class="state-text">No folders found.</p>
    <ul v-else class="search-result-list">
      <li v-for="folder in folders" :key="folder.id">
        <button type="button" @click="emit('selectFolder', folder.id)">
          <span class="folder-icon" aria-hidden="true" />
          <span>{{ folder.name }}</span>
        </button>
      </li>
    </ul>
  </section>
</template>
