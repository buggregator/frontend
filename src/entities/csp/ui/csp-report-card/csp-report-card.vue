<script lang="ts" setup>
import { computed, ref, watch } from 'vue'
import { CodeLines, CodeSnippet, EventTag, KeyValues, SectionCard } from '@/shared/ui'
import { allowLine } from '../../lib/csp-allow'
import { isCspViolation, reportState, reportTitle, ruleFamily, sourceText } from '../../lib/csp-report'
import type { CspReport } from '../../types'

// One report of a browser: what was blocked, where, and how to allow it.
const props = defineProps<{ report: CspReport }>()

const state = computed(() => reportState(props.report))
const rows = computed(() => {
  const { report: r } = props
  const isViolation = isCspViolation(r)
  return [
    { label: 'Page', value: r.url },
    { label: isViolation ? 'Rule that blocked it' : 'Rule', value: r.directive },
    { label: 'Blocked', value: r.blocked === 'inline' ? 'inline code' : r.blocked },
    { label: 'Source', value: sourceText(r) },
    { label: 'Browser says', value: r.message },
    { label: 'Browser', value: r.user_agent }
  ]
})
const isWebUrl = (value: unknown) => /^https?:\/\//i.test(String(value))

const sample = computed(() => {
  const { sample: text, line } = props.report
  return text ? text.split('\n').map((one, i) => ({ number: (line || 1) + i, text: one })) : []
})
const isStyle = computed(() => ruleFamily(props.report.directive) === 'style-src')

const allow = ref('')
watch(
  () => props.report,
  async (report) => {
    allow.value = ''
    const line = await allowLine(report).catch(() => '')
    if (report === props.report) allow.value = line
  },
  { immediate: true }
)
</script>

<template>
  <SectionCard
    :title="reportTitle(report)"
    flush
    data-test="csp-report"
  >
    <template #tags>
      <EventTag
        :tone="state.tone"
        class="csp-report__state"
      >
        {{ state.text }}
      </EventTag>
    </template>

    <CodeLines
      v-if="sample.length"
      class="csp-report__sample"
      :lines="sample"
      :active="report.line || undefined"
      :language="isStyle ? 'css' : 'javascript'"
    />

    <KeyValues :rows="rows">
      <template #value="{ row }">
        <a
          v-if="row.label === 'Page' && isWebUrl(row.value)"
          :href="String(row.value)"
          target="_blank"
          rel="noopener noreferrer"
          class="csp-report__link"
        >{{ row.value }}</a>
        <template v-else>
          {{ row.value }}
        </template>
      </template>
    </KeyValues>

    <div
      v-if="allow"
      class="csp-report__allow"
      data-test="csp-allow"
    >
      <p>To allow this one {{ isStyle ? 'style' : 'script' }} and nothing else, add its hash to <code>{{ allow.split(' ')[0] }}</code>:</p>
      <div class="csp-report__hash">
        <CodeSnippet
          :code="allow"
          wrap
        />
      </div>
      <p class="csp-report__condition">
        It is right only when there is no space or line break between the tags and the code: Chromium does not report them.
        If the {{ isStyle ? 'style' : 'script' }} is still blocked, the console of the browser names the right hash.
      </p>
    </div>

    <details
      v-if="report.policy"
      class="csp-report__more"
    >
      <summary>The whole policy</summary>
      <CodeSnippet
        :code="report.policy.replace(/;\s*/g, ';\n').trim()"
        wrap
      />
    </details>
    <details class="csp-report__more">
      <summary>The report as sent</summary>
      <CodeSnippet
        :code="(report.body ?? report) as Record<string, unknown>"
        language="json"
      />
    </details>
  </SectionCard>
</template>

<style lang="scss" scoped>
.csp-report__state {
  margin-right: 6px;
  margin-left: auto;
}

.csp-report__sample {
  border-bottom: 1px solid var(--edge);
}

.csp-report__link {
  color: var(--link);

  &:hover {
    text-decoration: underline;
  }
}

.csp-report__allow {
  display: grid;
  gap: 8px;
  padding: 12px 14px;
  border-top: 1px solid var(--edge);
  color: var(--text-2);
  font-size: 13px;

  code {
    @apply font-mono;

    font-size: 12px;
  }
}

// A flush card takes the frame off its code; this one is a value to copy.
.csp-report__hash {
  overflow: hidden;
  border: 1px solid var(--edge);
  border-radius: 4px;
}

.csp-report__condition {
  font-size: 12.5px;
}

.csp-report__more {
  border-top: 1px solid var(--edge);

  summary {
    padding: 8px 14px;
    color: var(--text-2);
    font-size: 12.5px;
    font-weight: 500;
    cursor: pointer;

    &:hover {
      background: var(--field);
      color: var(--text);
    }

    &:focus-visible {
      outline: 2px solid var(--focus);
      outline-offset: -2px;
    }
  }

  &[open] summary {
    border-bottom: 1px solid var(--edge);
  }
}
</style>
