<script setup lang="ts">
import type { FolderTreeDTO } from 'shared-types'

defineProps<{
  expandedFolderIds: Set<string>
  folders: FolderTreeDTO[]
  level: number
  selectedFolderId: string | null
}>()

const emit = defineEmits<{
  dropToFolder: [folderId: string, event: DragEvent]
  selectFolder: [folderId: string]
  toggleFolder: [folderId: string]
}>()
</script>

<template>
  <ul class="folder-tree" :class="{ 'folder-tree-root': level === 0 }">
    <li v-for="folder in folders" :key="folder.id" class="folder-node">
      <div
        class="folder-row"
        :class="{ selected: folder.id === selectedFolderId }"
        :style="{ paddingLeft: `${level * 18 + 10}px` }"
        @dragover.prevent
        @drop.prevent="emit('dropToFolder', folder.id, $event)"
      >
        <button
          v-if="folder.children.length > 0"
          class="icon-button twisty"
          type="button"
          :aria-label="expandedFolderIds.has(folder.id) ? 'Collapse folder' : 'Expand folder'"
          @click.stop="emit('toggleFolder', folder.id)"
        >
          {{ expandedFolderIds.has(folder.id) ? 'v' : '>' }}
        </button>
        <span v-else class="twisty-spacer" />

        <button class="folder-name-button" type="button" @click="emit('selectFolder', folder.id)">
          <span class="folder-icon" aria-hidden="true" />
          <span class="folder-name">{{ folder.name }}</span>
        </button>
      </div>

      <FolderTree
        v-if="folder.children.length > 0 && expandedFolderIds.has(folder.id)"
        :expanded-folder-ids="expandedFolderIds"
        :folders="folder.children"
        :level="level + 1"
        :selected-folder-id="selectedFolderId"
        @drop-to-folder="(folderId, event) => emit('dropToFolder', folderId, event)"
        @select-folder="emit('selectFolder', $event)"
        @toggle-folder="emit('toggleFolder', $event)"
      />
    </li>
  </ul>
</template>
