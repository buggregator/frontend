<script lang="ts" setup>
import { computed } from 'vue'
import { formatDuration } from '@/shared/lib/formats/format-duration'
import { bodyCode } from '@/shared/lib/highlight'
import { CodeSnippet, EventDetailSection, IconSvg } from '@/shared/ui'
import type { HttpReplayResult } from '../../types'

// What the real API said to a replayed request.
const props = defineProps<{ result: HttpReplayResult }>()
const emit = defineEmits<{ leave: [] }>()

const body = computed(() => {
  const type = Object.entries(props.result.headers ?? {}).find(
    ([name]) => name.toLowerCase() === 'content-type'
  )
  return bodyCode(props.result.body, type?.[1][0])
})
const took = computed(() =>
  formatDuration(props.result.duration_ms, { unit: 'ms', style: 'compact' })
)
</script>

<template>
  <EventDetailSection title="Answer">
    <div
      class="http-replay-answer"
      data-test="http-replay-answer"
    >
      <p>
        <template v-if="result.status_code">
          Answered <b>{{ result.status_code }}</b> in {{ took }}.
        </template>
        <template v-else>
          No answer after {{ took }}.
        </template>
        <RouterLink
          v-if="result.uuid"
          :to="`/http-dump/${result.uuid}`"
          class="rule-link http-replay-answer__link"
          @click="emit('leave')"
        >
          Open the new dump
        </RouterLink>
        <template v-else>
          The exchange could not be stored as a dump.
        </template>
      </p>
      <p
        v-if="result.error"
        class="rule-field__error"
      >
        <span><IconSvg
          name="alert"
          size="sm"
        /> {{ result.error }}</span>
      </p>
      <CodeSnippet
        v-if="result.body"
        :language="body.language"
        :code="body.code"
        max-height="16rem"
      />
    </div>
  </EventDetailSection>
</template>

<style lang="scss" scoped>
@use 'src/shared/ui/rule-kit/rule-kit' as *;

.http-replay-answer {
  @apply flex flex-col gap-2 text-sm;
}

.http-replay-answer__link {
  @apply ml-1 text-sm;
}
</style>
