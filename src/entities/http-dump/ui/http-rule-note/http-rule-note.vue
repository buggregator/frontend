<script lang="ts" setup>
import { computed } from 'vue'
import { formatDuration } from '@/shared/lib/formats/format-duration'
import { PROXY_RULES_PATH } from '../../lib'
import type { HttpDumpProxyRule } from '../../types'

// What a proxy rule did to this request, with a link to the rule. The rule may
// be gone by now: the rules page says so.
const props = defineProps<{ rule: HttpDumpProxyRule }>()

const DID: Record<HttpDumpProxyRule['action'], string> = {
  respond: 'answered instead of the real API',
  pass: 'let the request through to the real API',
  reset: 'dropped the connection',
  timeout: 'held the request and never answered'
}

const did = computed(() => DID[props.rule.action] ?? props.rule.action)
const delay = computed(() =>
  props.rule.delay_ms
    ? `, after a delay of ${formatDuration(props.rule.delay_ms, { unit: 'ms', style: 'compact' })}`
    : ''
)
const link = computed(() => ({ path: PROXY_RULES_PATH, query: { rule: props.rule.rule_id } }))
</script>

<template>
  <div
    class="http-rule-note"
    data-test="http-rule-note"
  >
    <p>
      Proxy rule
      <RouterLink
        :to="link"
        class="http-rule-note__link"
      >
        {{ rule.rule_name || 'without a name' }}
      </RouterLink>
      {{ did }}{{ delay }}.
    </p>
    <p
      v-if="rule.template_error"
      class="http-rule-note__error"
    >
      The rule's template failed, so the app got a 500: {{ rule.template_error }}
    </p>
  </div>
</template>

<style lang="scss" scoped>
.http-rule-note {
  @apply text-xs text-gray-600 dark:text-gray-300;
}

.http-rule-note__link {
  @apply font-semibold text-blue-700 dark:text-blue-300 hover:underline;
}

.http-rule-note__error {
  @apply mt-1 font-mono text-red-700 dark:text-red-300;
}
</style>
