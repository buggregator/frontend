<script lang="ts" setup>
import { computed } from 'vue'
import { nPlusOneText } from '../../lib/request-timeline'
import type { SentryNPlusOne } from '../../types'
import { TraceHint } from '../trace-hint'

// N+1 (#6714/#6715): the same query run many times in one request.
// The place in the code shows only when the SDK sent it (slow queries only
// by default in sentry-laravel).

type Props = { nPlusOne: SentryNPlusOne }

const props = defineProps<Props>()
const emit = defineEmits<{ select: [spanId: string] }>()

const text = computed(() => nPlusOneText(props.nPlusOne))
</script>

<template>
  <TraceHint
    action-label="Show the queries"
    data-test="trace-n-plus-one"
    @action="emit('select', props.nPlusOne.span_ids[0])"
  >
    {{ text.count }}, {{ text.took }}.
    <template #detail>
      <code>{{ props.nPlusOne.query }}</code><template v-if="text.origin">
        from <code>{{ text.origin }}</code>
      </template>.
      Load them in one query (eager loading).
    </template>
  </TraceHint>
</template>
