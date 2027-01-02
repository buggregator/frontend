<script lang="ts" setup>
import { computed } from 'vue'
import { plainCountOf } from '@/shared/lib/formats/count-text'
import { attachmentIcon, HighlightText, IconSvg } from '@/shared/ui'

// The files of a letter: two by name, the others as a number.
const props = defineProps<{ count: number; names: string[] }>()

const named = computed(() => props.names.slice(0, 2))
const others = computed(() => props.count - named.value.length)
</script>

<template>
  <ul
    class="mail-files"
    aria-label="Attachments"
  >
    <li
      v-for="(name, i) in named"
      :key="i"
      class="mail-files__file"
      :title="name"
    >
      <IconSvg
        class="mail-files__icon"
        :name="attachmentIcon(name)"
      />
      <span class="mail-files__name"><HighlightText :text="name" /></span>
    </li>
    <li
      v-if="others > 0"
      class="mail-files__file"
    >
      {{ named.length ? `+${others} more` : plainCountOf(count, 'file') }}
    </li>
  </ul>
</template>

<style lang="scss" scoped>
.mail-files {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  min-width: 0;
  max-width: 100%;
}

.mail-files__file {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: 100%;
  height: 24px;
  padding: 0 8px;
  border-radius: 6px;
  background: var(--field);
  color: var(--text-2);
  font-size: 12px;
}

.mail-files__icon {
  flex: none;
  width: 14px;
  height: 14px;
  color: var(--text-3);
}

.mail-files__name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
