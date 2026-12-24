<script lang="ts" setup>
import { computed, ref, useId } from 'vue'
import { useIdeLink } from '@/shared/lib/helpers/use-ide-link'
import { languageOfFile } from '@/shared/lib/highlight'
import { CodeLines, EditorLink, IconSvg } from '@/shared/ui'
import { rayFrameTitle } from '../../lib/ray-frames'
import type { RayFrame } from '../../types'

type Props = {
  file: RayFrame
  isOpen?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  isOpen: true
})

const opened = ref(props.isOpen)
const { buildLink } = useIdeLink()

const ideLink = computed(() => buildLink(props.file.file_name, props.file.line_number))
const place = computed(() =>
  props.file.line_number ? `${props.file.file_name}:${props.file.line_number}` : props.file.file_name
)
const title = computed(() => rayFrameTitle(props.file))

const lines = computed(() =>
  (props.file.snippet ?? []).map((line) => ({ number: line.line_number, text: line.text }))
)
const hasSnippet = computed(() => lines.value.length > 0)
const bodyId = useId()

const toggle = () => {
  if (hasSnippet.value) opened.value = !opened.value
}
</script>

<template>
  <div class="ray-file">
    <!-- The whole line opens the code for the pointer; the button for the keys. -->
    <div
      class="ray-file__head"
      :class="{ 'ray-file__head--closed': !hasSnippet }"
      @click="toggle"
    >
      <div class="ray-file__title">
        <EditorLink
          v-if="ideLink"
          :href="ideLink"
          class="ray-file__path ray-file__path--link"
        >{{ place }}</EditorLink>
        <span
          v-else
          class="ray-file__path"
        >{{ place }}</span>
        <span
          v-if="title !== place"
          class="ray-file__fn"
        >{{ title }}</span>
      </div>

      <button
        v-if="hasSnippet"
        type="button"
        class="ray-file__toggle"
        :aria-expanded="opened"
        :aria-controls="bodyId"
        :aria-label="`${opened ? 'Hide' : 'Show'} code of ${place}`"
        @click.stop="toggle"
      >
        <IconSvg
          class="ray-file__chevron"
          :class="{ 'ray-file__chevron--open': opened }"
          name="chevron-down"
        />
      </button>
    </div>

    <CodeLines
      v-if="hasSnippet && opened"
      :id="bodyId"
      class="ray-file__code"
      :lines="lines"
      :language="languageOfFile(file.file_name)"
      :active="file.line_number"
    />
  </div>
</template>

<style lang="scss" scoped>
.ray-file + .ray-file {
  border-top: 1px solid var(--edge);
}

.ray-file__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 6px 14px;
  cursor: pointer;

  &:hover {
    background: var(--field);
  }
}

.ray-file__head--closed {
  cursor: default;
}

.ray-file__title {
  @apply font-mono;

  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0 10px;
  min-width: 0;
  font-size: 12.5px;
  line-height: 1.6;
  overflow-wrap: anywhere;
}

.ray-file__path {
  min-width: 0;
  color: var(--text-2);
  font-weight: 500;
}

.ray-file__path--link {
  color: var(--link);

  &:hover {
    text-decoration: underline;
  }
}

.ray-file__fn {
  min-width: 0;
  color: var(--text-3);
  font-size: 12px;
}

.ray-file__toggle {
  display: grid;
  flex: none;
  place-items: center;
  width: 28px;
  height: 28px;
  margin: -2px -6px -2px 0;
  border-radius: 6px;
  color: var(--text-3);

  &:focus-visible {
    outline: 2px solid var(--focus);
  }
}

.ray-file__chevron {
  width: 14px;
  height: 14px;
  transition: transform 0.12s;
}

.ray-file__chevron--open {
  transform: rotate(180deg);
}

.ray-file__code {
  border-top: 1px solid var(--edge);
}
</style>
