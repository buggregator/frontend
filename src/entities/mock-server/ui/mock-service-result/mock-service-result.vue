<script lang="ts" setup>
import { computed, watch } from 'vue'
import { countOf } from '@/shared/lib/formats/count-text'
import { AppButton, CodeSnippet, IconSvg } from '@/shared/ui'
import { delayText } from '../../lib/mock-format'
import { missingTokenRule, sampleRule, serviceSnippet } from '../../lib/mock-services'
import { useMockTry } from '../../lib/use-mock-try'
import type { MockOpenAPISkip, MockRule, MockRuleInput, MockService } from '../../types'
import MockBadge from '../mock-badge/mock-badge.vue'
import MockPath from '../mock-path/mock-path.vue'

// A service that answers now: where to point the app, and a request to try.
type Props = {
  name: string
  group: string
  // the stored rules of the group
  rules: MockRule[]
  service?: MockService
  // what the import put in front of the paths of the spec
  basePath?: string
  skipped?: MockOpenAPISkip[]
  // this server's address, without a slash at the end
  origin: string
  // the project on screen: a test request goes there
  project: string
}
const props = withDefaults(defineProps<Props>(), { service: undefined, basePath: '', skipped: () => [] })
const emit = defineEmits<{ methods: [event: Event]; close: []; 'create-rule': [rule: MockRuleInput] }>()

const snippet = computed(() => serviceSnippet(props.origin, props.basePath, props.service))
const sample = computed(() => sampleRule(props.rules, props.service))
const tokenRule = computed(() => missingTokenRule(props.rules, props.service))
const isRandom = computed(() => props.rules.some((r) => r.template))

const { answer, error, busy, send, reset } = useMockTry()
watch(() => props.group, reset)
const trySample = () => sample.value && send(sample.value, sample.value.project || props.project)
</script>

<template>
  <div class="mock-service-result">
    <div class="mock-service-result__done">
      <IconSvg
        name="check"
        size="sm"
      />
      <div>
        <h2 tabindex="-1">
          {{ name }} answers here now
        </h2>
        <p>
          {{ countOf(rules.length, 'rule') }} in group <code>{{ group }}</code>.
          <template v-if="isRandom">
            Answers have the form {{ name }} uses, with new random values each time. Open a rule to
            set your own.
          </template>
          <template v-else>
            Answers are the examples {{ name }} gives in its own description.
          </template>
        </p>
      </div>
    </div>

    <details
      v-if="skipped.length"
      class="mock-service-result__skipped"
    >
      <summary>{{ countOf(skipped.length, 'method') }} could not become a rule</summary>
      <ul>
        <li
          v-for="s in skipped"
          :key="`${s.method} ${s.path}`"
        >
          <code>{{ s.method }} {{ s.path }}</code> {{ s.reason }}
        </li>
      </ul>
    </details>

    <section>
      <h3>Point your app here</h3>
      <CodeSnippet
        :title="snippet.title"
        :language="snippet.language"
        :code="snippet.code"
      />
      <p
        v-if="tokenRule"
        class="mock-service-result__hint"
      >
        PayPal's own libraries first ask <code>POST {{ tokenRule.path }}</code> for a token, and
        PayPal does not describe that call.
        <button
          type="button"
          class="mock-service-result__link"
          @click="emit('create-rule', tokenRule)"
        >
          Add a rule for it
        </button>
      </p>
    </section>

    <section v-if="sample">
      <h3>Or try it at once</h3>
      <div class="mock-service-result__row">
        <AppButton
          icon="play"
          :variant="answer ? 'plain' : 'primary'"
          :busy="busy"
          @click="trySample"
        >
          {{ answer ? 'Send again' : 'Send a test request' }}
        </AppButton>
        <span class="mock-service-result__sample">
          <MockBadge :method="sample.method" />
          <MockPath :path="sample.path" />
        </span>
      </div>
      <p
        v-if="error"
        class="mock-service-result__error"
        role="alert"
      >
        {{ error }}
      </p>
      <div
        v-if="answer"
        aria-live="polite"
      >
        <p class="mock-service-result__answer">
          <MockBadge :status="answer.status" /> {{ delayText(answer.ms) }}
        </p>
        <CodeSnippet
          v-if="answer.body"
          language="json"
          :code="answer.body"
          :copyable="false"
        />
        <p class="mock-service-result__hint">
          <template v-if="answer.more">
            {{ countOf(answer.more, 'more line') }}.
          </template>
          <template v-if="!answer.body">
            No body: this is what the service answers.
          </template>
          The request is in the list of requests too.
        </p>
      </div>
    </section>

    <div class="mock-service-result__row">
      <AppButton
        icon="view-list"
        @click="emit('methods', $event)"
      >
        Choose methods
      </AppButton>
      <AppButton
        variant="quiet"
        @click="emit('close')"
      >
        Close
      </AppButton>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.mock-service-result {
  display: flex;
  flex-direction: column;
  gap: 16px;
  max-width: 760px;
  color: var(--text);
  font-size: 13px;

  section {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  h3 {
    font-size: 15px;
    font-weight: 600;
  }

  code {
    @apply font-mono;

    font-size: 12px;
  }
}

.mock-service-result__done {
  display: flex;
  gap: 10px;
  padding: 11px 12px;
  border-radius: var(--card-r);
  background: var(--field);
  line-height: 1.45;

  > .icon-svg {
    flex: none;
    margin-top: 1px;
    color: var(--ok);
  }

  > div {
    min-width: 0;
    overflow-wrap: anywhere;
  }

  h2 {
    font-weight: 600;
    outline: none;
  }
}

.mock-service-result__row,
.mock-service-result__sample {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 8px;
  min-width: 0;
}

.mock-service-result__hint {
  color: var(--text-3);
  font-size: 12.5px;
  line-height: 1.45;
}

.mock-service-result__link {
  color: var(--link);
  font-weight: 500;

  &:hover {
    text-decoration: underline;
  }

  &:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: 2px;
  }
}

.mock-service-result__answer {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
  color: var(--text-2);
  font-size: 12.5px;
}

.mock-service-result__answer ~ .mock-service-result__hint {
  margin-top: 6px;
}

.mock-service-result__error {
  color: var(--err);
}

.mock-service-result__skipped {
  color: var(--text-2);
  font-size: 12.5px;

  summary {
    cursor: pointer;
  }

  ul {
    display: flex;
    flex-direction: column;
    gap: 6px;
    margin-top: 8px;
  }

  li {
    overflow-wrap: anywhere;
  }
}
</style>
