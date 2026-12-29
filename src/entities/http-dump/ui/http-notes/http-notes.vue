<script lang="ts" setup>
import { computed } from 'vue'
import { formatDuration } from '@/shared/lib/formats/format-duration'
import { asSentence, askToFix, plainError, pluginLink } from '@/shared/lib/plugin-words'
import { AppButton, CopyButton, EventNote } from '@/shared/ui'
import { PROXY_RULES_PATH } from '../../lib'
import type { HttpDump, HttpDumpProxyRule } from '../../types'

// Who really answered: a proxy rule, the mock server, nobody. A rule may be
// gone by now: the rules page says so.
const props = defineProps<{ payload: HttpDump; eventId?: string }>()

const DID: Record<HttpDumpProxyRule['action'], string> = {
  respond: 'answered',
  pass: 'let the request through to the real API',
  reset: 'dropped the connection',
  timeout: 'held the request and never answered'
}

const rule = computed(() => props.payload.proxy_rule)
const mock = computed(() => props.payload.mock)
const did = computed(() => rule.value && (DID[rule.value.action] ?? rule.value.action))
const pluginWhy = computed(() => {
  const message = props.payload.plugin_error?.message ?? ''
  return plainError(message) || asSentence(message)
})
const delayOf = (ms?: number) =>
  ms ? `, after a delay of ${formatDuration(ms, { unit: 'ms', style: 'compact' })}` : ''
</script>

<template>
  <div class="grid gap-2">
    <EventNote
      v-if="payload.error"
      icon="alert"
      tone="err"
      data-test="http-error"
    >
      <b>No answer from the API.</b> {{ payload.error }}
    </EventNote>

    <EventNote
      v-if="rule"
      icon="filter"
      data-test="http-rule-note"
    >
      <b v-if="rule.action !== 'pass'">The real API was not asked.</b>
      The proxy rule
      <RouterLink :to="{ path: PROXY_RULES_PATH, query: { rule: rule.rule_id } }">
        {{
          rule.rule_name || 'without a name'
        }}
      </RouterLink>
      {{ did }}{{ delayOf(rule.delay_ms) }}.
      <p
        v-if="rule.template_error"
        class="http-notes__failed"
      >
        The rule's template failed, so the app got a 500: {{ rule.template_error }}
      </p>
    </EventNote>

    <EventNote
      v-if="mock"
      :icon="mock.forwarded?.error ? 'alert' : 'http-dump'"
      :tone="mock.forwarded?.error ? 'err' : undefined"
      data-test="http-mock-note"
    >
      <template v-if="mock.forwarded?.error">
        <b>No answer from the API.</b>
        The <RouterLink to="/mock-server">mock server</RouterLink> was to pass the request on{{
          mock.forwarded.url ? ` to ${mock.forwarded.url}` : ''
        }}: {{ mock.forwarded.error }}
      </template>
      <template v-else-if="mock.forwarded">
        The <RouterLink to="/mock-server">mock server</RouterLink> passed it on{{
          mock.forwarded.url ? ` to ${mock.forwarded.url}` : ''
        }}.
      </template>
      <template v-else-if="mock.matched === false">
        No rule of the <RouterLink to="/mock-server">mock server</RouterLink> fits this request.
      </template>
      <template v-else>
        Answered by the <RouterLink to="/mock-server">mock server</RouterLink>{{ mock.rule_name ? `, rule ${mock.rule_name}` : '' }}{{ delayOf(mock.delay_ms) }}.
      </template>
      <p
        v-if="mock.template_error"
        class="http-notes__failed"
      >
        The rule's template failed, so the app got a 500: {{ mock.template_error }}
      </p>
    </EventNote>

    <EventNote
      v-if="payload.plugin_error"
      tone="warn"
      data-test="http-plugin-error"
    >
      <b>This request did not become a card.</b> The plugin «{{ payload.plugin_error.plugin }}»
      failed on it, so you see it as it came. {{ pluginWhy }}
      <div class="http-notes__actions">
        <CopyButton
          primary
          icon="agent"
          label="Copy for your AI agent"
          :text="askToFix({ ...payload.plugin_error, eventId })"
        />
        <AppButton
          icon="plug"
          :to="pluginLink(payload.plugin_error.plugin)"
          data-test="http-open-plugin"
        >
          Open the plugin
        </AppButton>
      </div>
      <details class="http-notes__more">
        <summary>Details</summary>
        <p class="http-notes__failed">
          {{ payload.plugin_error.message }}
        </p>
      </details>
    </EventNote>
  </div>
</template>

<style lang="scss" scoped>
.http-notes__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 8px;
}

.http-notes__more {
  margin-top: 8px;

  summary {
    width: fit-content;
    color: var(--text-2);
    font-size: 12.5px;
    cursor: pointer;
  }
}

.http-notes__failed {
  @apply font-mono;

  color: var(--err);
  font-size: 12px;
}
</style>
