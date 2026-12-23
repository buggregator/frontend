<script lang="ts" setup>
import { ref, computed } from 'vue'
import { useIdeLink } from '@/shared/lib/helpers/use-ide-link'
import { languageOfFile } from '@/shared/lib/highlight'
import { CodeLines, EditorLink, IconSvg } from '@/shared/ui'
import { rayFrameTitle } from '../../lib/ray-frames'
import type { RayFrame } from '../../types'

type Props = {
  file: RayFrame
  isOpen?: boolean
}

// isOpen used to mean the opposite (true collapsed the snippet); a trace and an
// origin pass nothing and stay open as before.
const props = withDefaults(defineProps<Props>(), {
  isOpen: true
})

const collapsed = ref(!props.isOpen)
const { buildLink } = useIdeLink()

const ideLink = computed(() => buildLink(props.file.file_name, props.file.line_number))

const title = computed(() => rayFrameTitle(props.file))

const lines = computed(() =>
  (props.file.snippet ?? []).map((line) => ({ number: line.line_number, text: line.text }))
)
const hasSnippets = computed(() => lines.value.length > 0)
</script>

<template>
  <div
    class="ray-file"
    @click="collapsed = !collapsed"
  >
    <div class="ray-file__header">
      <div
        class="ray-file__title"
        :title="file.file_name"
      >
        <span class="ray-file__fn">{{ title }}</span>
        <span class="ray-file__meta">at line {{ file.line_number }}</span>
        <EditorLink
          v-if="ideLink"
          :href="ideLink"
          class="ray-file__path ray-file__path--link"
        >{{
          file.file_name
        }}</EditorLink>
        <span
          v-else
          class="ray-file__path"
        >{{ file.file_name }}</span>
      </div>

      <IconSvg
        v-if="hasSnippets"
        class="ray-file__chevron"
        name="chevron-down"
        :class="{ 'ray-file__chevron--open': !collapsed }"
      />
    </div>

    <CodeLines
      v-if="hasSnippets && !collapsed"
      :lines="lines"
      :language="languageOfFile(file.file_name)"
      :active="file.line_number"
    />
  </div>
</template>

<style lang="scss" scoped>
.ray-file {
  @apply text-xs cursor-pointer;
  @apply border-b border-gray-200 dark:border-gray-700;

  &:last-child {
    @apply border-b-0;
  }
}

.ray-file__header {
  @apply py-2 px-3 flex justify-between items-start gap-2;
  @apply bg-gray-50 dark:bg-gray-800/50;
  @apply hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors;
}

.ray-file__title {
  @apply flex flex-col gap-0.5;
}

.ray-file__fn {
  @apply font-semibold text-gray-800 dark:text-gray-200 break-all;
}

.ray-file__meta {
  @apply text-gray-500 dark:text-gray-400 text-2xs;
}

.ray-file__path {
  @apply text-gray-500 dark:text-gray-400 text-2xs break-all;
}

.ray-file__path--link {
  @apply text-blue-500 dark:text-blue-400 hover:underline cursor-pointer;
}

.ray-file__chevron {
  @apply w-4 h-4 flex-shrink-0 text-gray-500 dark:text-gray-400;
  transition: transform 0.15s ease;
}

.ray-file__chevron--open {
  transform: rotate(180deg);
}
</style>
