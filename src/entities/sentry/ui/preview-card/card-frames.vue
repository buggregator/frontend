<script lang="ts" setup>
import { computed } from 'vue'
import { filePlace } from '@/shared/lib/formats/file-place'
import { useIdeLink } from '@/shared/lib/helpers/use-ide-link'
import { EditorLink } from '@/shared/ui'
import { frameFile } from '../../lib/frames'
import type { SentryFrame } from '../../types'

// The last steps of the app to the error, newest first: file, line, function.
type Props = {
  frames: SentryFrame[]
}

const props = defineProps<Props>()

const { buildLink } = useIdeLink()

const rows = computed(() =>
  props.frames.map((frame) => ({
    place: filePlace(frameFile(frame), frame.lineno) || 'unknown',
    fn: frame.function,
    href: buildLink(frameFile(frame), frame.lineno)
  }))
)
</script>

<template>
  <ol
    class="card-frames"
    aria-label="Last frames of the app, newest first"
  >
    <li
      v-for="(row, i) in rows"
      :key="i"
    >
      <EditorLink
        v-if="row.href"
        :href="row.href"
        class="card-frames__link"
        title="Open in the editor"
      >
        {{ row.place }}
      </EditorLink>
      <template v-else>
        {{ row.place }}
      </template>
      <span
        v-if="row.fn"
        class="card-frames__fn"
      > in {{ row.fn }}</span>
    </li>
  </ol>
</template>

<style lang="scss" scoped>
.card-frames {
  @apply font-mono;

  margin-top: 7px;
  color: var(--text-2);
  font-size: 12px;
  line-height: 20px;
  overflow-wrap: anywhere;
}

.card-frames__link:hover {
  color: var(--link);
}

.card-frames__fn {
  color: var(--text-3);
}
</style>
