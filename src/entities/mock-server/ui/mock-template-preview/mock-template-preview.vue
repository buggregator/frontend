<script lang="ts" setup>
import { useMediaQuery } from '@vueuse/core'
import { computed, toRef } from 'vue'
import { bodyCode } from '@/shared/lib/highlight'
import { CodeSnippet, IconSvg, SelectField, TextArea, TextField } from '@/shared/ui'
import { matchPath } from '../../lib/mock-rule'
import { useMockPreview } from '../../lib/use-mock-template'
import { MOCK_METHODS, type MockRuleInput } from '../../types'
import MockBadge from '../mock-badge/mock-badge.vue'

// `prefix` stands before the sample path; a proxy rule has none.
type Props = { rule: MockRuleInput; prefix?: string }
const props = withDefaults(defineProps<Props>(), { prefix: '/mock' })

const { sample, result, problem, problemField, pending, run } = useMockPreview(toRef(props, 'rule'))

// The server names a failed condition even when the method or path differ
// too; name the condition only when it is the one reason.
const routeFits = computed(
  () =>
    (props.rule.method === 'ANY' || props.rule.method === sample.value.method.toUpperCase()) &&
    matchPath(props.rule.path, sample.value.path)
)

const methods = MOCK_METHODS.filter((m) => m !== 'ANY').map((value) => ({ value }))
// Phones: the width goes to the path, not to its prefix.
const isPhone = useMediaQuery('(max-width: 639px)')
const headerList = computed(() => Object.entries(result.value?.headers || {}))
const body = computed(() => {
  const type = headerList.value.find(([name]) => name.toLowerCase() === 'content-type')?.[1]
  return bodyCode(result.value?.body ?? '', type)
})
</script>

<template>
  <section
    class="mock-preview"
    aria-labelledby="mock-preview-title"
  >
    <div class="mock-preview__bar">
      <h4
        id="mock-preview-title"
        class="mock-preview__title"
      >
        Preview
      </h4>
      <span class="mock-preview__hint">Not saved · fake data changes on every run unless a seed is set</span>
    </div>

    <div class="mock-preview__request">
      <div class="mock-preview__line">
        <div class="mock-preview__method">
          <SelectField
            v-model="sample.method"
            label="Sample request method"
            hide-label
            size="md"
            mono
            :options="methods"
          />
        </div>
        <div class="mock-preview__path">
          <TextField
            v-model="sample.path"
            label="Sample request path with query"
            hide-label
            mono
            :prefix="isPhone ? '' : prefix"
            :invalid="problemField === 'path'"
            :aria-describedby="problemField === 'path' ? 'mock-preview-problem' : undefined"
            placeholder="/users/42?page=2"
            spellcheck="false"
            autocomplete="off"
          />
        </div>
        <button
          type="button"
          class="mock-preview__run"
          :disabled="pending"
          @click="run"
        >
          {{ pending ? 'Running…' : result || problem ? 'Run again' : 'Run preview' }}
        </button>
      </div>
      <details class="mock-preview__more">
        <summary>Request headers and body</summary>
        <div class="mock-preview__more-body">
          <TextArea
            id="mock-preview-headers"
            v-model="sample.headers"
            label="Headers"
            label-note="one per line, Name: value"
            mono
            rows="2"
            spellcheck="false"
            placeholder="X-Request-Id: abc"
          />
          <TextArea
            id="mock-preview-body"
            v-model="sample.body"
            label="Body"
            mono
            rows="3"
            spellcheck="false"
            placeholder="{&quot;user&quot;: {&quot;email&quot;: &quot;jane@example.com&quot;}}"
          />
        </div>
      </details>
    </div>

    <div
      class="mock-preview__out"
      aria-live="polite"
      :aria-busy="pending"
    >
      <p
        v-if="problem"
        id="mock-preview-problem"
        class="mock-preview__error"
      >
        <IconSvg
          name="alert"
          size="sm"
        /> {{ problem }}
      </p>
      <template v-else-if="result">
        <div class="mock-preview__status">
          <MockBadge :status="result.status" />
          <span
            v-if="!result.matched"
            class="mock-preview__warn"
          >
            <template v-if="result.failed_condition && routeFits">This request would not hit the rule: the condition
              <code>{{ result.failed_condition }}</code> fails</template>
            <template v-else>This request would not hit the rule (method or path differ)</template>
          </span>
        </div>
        <p
          v-if="result.error"
          class="mock-preview__error"
        >
          <IconSvg
            name="alert"
            size="sm"
          /> {{ result.error }}
        </p>
        <dl
          v-if="headerList.length"
          class="mock-preview__headers"
        >
          <template
            v-for="[k, v] in headerList"
            :key="k"
          >
            <dt>{{ k }}</dt>
            <dd>{{ v }}</dd>
          </template>
        </dl>
        <CodeSnippet
          v-if="body.code"
          class="mock-preview__body"
          :code="body.code"
          :language="body.language"
          max-height="18rem"
          wrap
        />
        <p
          v-else-if="!result.error"
          class="mock-preview__hint"
        >
          Empty body
        </p>
      </template>
      <p
        v-else
        class="mock-preview__hint"
      >
        Run the preview to see what this rule answers. It updates as you edit.
      </p>
    </div>
  </section>
</template>

<style lang="scss" scoped>
.mock-preview {
  @apply flex flex-col gap-2 p-3 rounded border border-gray-300 dark:border-gray-600 min-w-0;
}

.mock-preview__bar {
  @apply flex flex-wrap items-baseline gap-x-3 gap-y-1;
}

.mock-preview__title {
  @apply text-xs font-semibold uppercase tracking-wide text-gray-600 dark:text-gray-300;
}

.mock-preview__hint {
  @apply text-2xs text-gray-500 dark:text-gray-400;
}

.mock-preview__line {
  @apply flex flex-wrap gap-2;
}

.mock-preview__method {
  @apply flex w-[7.5rem];
}

.mock-preview__path {
  @apply flex flex-1 min-w-0 sm:min-w-[12rem];
}

.mock-preview__run {
  @apply h-9 px-3 rounded text-xs font-medium bg-blue-600 text-white hover:bg-blue-700;
  @apply disabled:opacity-60 disabled:cursor-wait;
  @apply focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 dark:focus-visible:outline-blue-400;

  // phones: method and path share a row, Run goes under them full width
  @media (max-width: 639px) {
    @apply h-11 basis-full;
  }
}

.mock-preview__more summary {
  @apply cursor-pointer text-xs text-gray-600 dark:text-gray-300;
}

.mock-preview__more-body {
  @apply flex flex-col gap-2 mt-2;
}

.mock-preview__out {
  @apply flex flex-col gap-2 min-w-0;
}

.mock-preview__status {
  @apply flex flex-wrap items-center gap-2;
}

.mock-preview__warn {
  @apply text-xs text-amber-700 dark:text-amber-400;
}

.mock-preview__error {
  @apply text-xs text-red-700 dark:text-red-400 [overflow-wrap:anywhere];
}

.mock-preview__headers {
  @apply grid gap-x-3 gap-y-0.5 font-mono text-2xs;
  grid-template-columns: auto minmax(0, 1fr);

  dt {
    @apply text-gray-500 dark:text-gray-400;
  }

  dd {
    @apply text-gray-800 dark:text-gray-100 [overflow-wrap:anywhere];
  }
}
</style>
