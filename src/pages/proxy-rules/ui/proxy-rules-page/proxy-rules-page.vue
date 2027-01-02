<script lang="ts" setup>
import { useTitle } from '@vueuse/core'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { PageFrame, SetupGuide, SetupHelpButton } from '@/widgets/ui'
import {
  HttpSectionTabs,
  proxyRuleHits,
  ruleSeed,
  type HttpDump,
  type ProxyRule,
  type ProxyRuleInput
} from '@/entities/http-dump'
import { formConditions, type MockCondition } from '@/entities/mock-server'
import { useEventsRequests } from '@/shared/lib/io'
import { useEvents, useKindList } from '@/shared/lib/use-events'
import { useReturnFocus } from '@/shared/lib/use-return-focus'
import { EventTypes } from '@/shared/types'
import {
  AppButton,
  IconSvg,
  PageSide,
  SegmentedControl,
  SkeletonLoader,
  StatusPanel
} from '@/shared/ui'
import { emptyProxyRule, PROXY_RULE_TEMPLATES, toInput, useProxyRules } from '../../lib'
import { ProxyRuleEditor } from '../proxy-rule-editor'
import { ProxyRuleRow } from '../proxy-rule-row'
import { ProxySetup } from '../proxy-setup'
import ProxyRecent from './proxy-recent.vue'

// The Proxy rules tab of HTTP dumps: the rules on the left, the editor or the
// requests they acted on at the right, as on the SMTP rules page.
useTitle('Proxy rules | Buggregator')

const route = useRoute()
const router = useRouter()

const list = useProxyRules()
const { rules, configRules, ownRules, state } = list
const { items: dumps, load: dumpsLoad, answer } = useKindList(() => EventTypes.HttpDump)
const { events } = useEvents()
const hits = computed(() => proxyRuleHits(dumps.value))

// ---- right pane ---------------------------------------------------------
type Editing = { ruleId: string | null; initial: ProxyRuleInput; key: number }

const editor = ref<Editing | null>(null)
let editKey = 0
// < 1024 px: one pane at a time
const mobilePane = ref<'rules' | 'right'>('rules')

const editing = computed(() => rules.value.find((r) => r.id === editor.value?.ruleId))
const ruleNumber = (rule: ProxyRule) => rules.value.indexOf(rule) + 1
const editorTitle = computed(() => {
  if (!editing.value) return 'New rule'
  const n = ruleNumber(editing.value)
  return editing.value.read_only ? `Rule #${n} · read-only` : `Edit rule #${n}`
})

// Nothing captured and no rules: the right pane says how to use the proxy.
const isSetupShown = computed(
  () =>
    state.value === 'ready' &&
    answer.value === 'ready' &&
    !dumps.value.length &&
    !rules.value.length
)
const rightLabel = computed(() =>
  editor.value ? 'Editor' : isSetupShown.value ? 'Setup' : 'Requests'
)

const paneOptions = computed(() => [
  { value: 'rules' as const, label: 'Rules', count: rules.value.length },
  { value: 'right' as const, label: rightLabel.value }
])

// The fields of the captured form, for the rule made from it. A request that is
// gone gives none: the rule is made without them.
const { getSingle } = useEventsRequests()
const offers = ref<MockCondition[]>([])
const loadOffers = async (id: unknown) => {
  const key = editor.value?.key
  if (typeof id !== 'string' || !id) return
  const dump = await getSingle(id).catch(() => null)
  const request = (dump?.payload as HttpDump | undefined)?.request
  if (request && editor.value?.key === key) offers.value = formConditions(request)
}

const openEditor = (ruleId: string | null, initial: ProxyRuleInput) => {
  editor.value = { ruleId, initial, key: ++editKey }
  offers.value = []
  mobilePane.value = 'right'
}
const newRule = (input = emptyProxyRule()) => openEditor(null, input)
const editRule = (rule: ProxyRule) => openEditor(rule.id, toInput(rule))
const duplicate = () => {
  const rule = editing.value
  if (rule) openEditor(null, { ...toInput(rule), name: rule.name ? `${rule.name} (copy)` : '' })
}

// ---- the address: ?rule=<id> opens a rule, ?host=… a new one for a captured
// request, as the dump page links them
const isMissing = ref(false)
const openFromRoute = () => {
  const id = typeof route.query.rule === 'string' ? route.query.rule : ''
  const rule = rules.value.find((r) => r.id === id)
  isMissing.value = !!id && !rule
  if (rule) editRule(rule)
  const seed = ruleSeed(route.query)
  if (seed && !id) {
    newRule({ ...emptyProxyRule(), ...seed })
    loadOffers(route.query.dump)
  }
}
watch(
  () => [route.query.rule, route.query.host, route.query.dump],
  () => {
    if (state.value === 'ready') openFromRoute()
  }
)

useReturnFocus(() => editor.value?.key ?? null)
const closeEditor = () => {
  editor.value = null
  mobilePane.value = 'rules'
  // the address no longer opens the editor on reload
  if (route.query.rule || route.query.host) router.replace({ query: {} })
}

const saveDraft = (input: ProxyRuleInput) => list.save(editor.value?.ruleId ?? null, input)

const actionError = ref('')
const runAction = async (fn: () => Promise<unknown>) => {
  actionError.value = ''
  try {
    await fn()
  } catch (e) {
    actionError.value = e instanceof Error ? e.message : 'Request failed'
  }
}

const removeRule = async () => {
  const rule = editing.value
  if (!rule || rule.read_only) return
  if (!window.confirm(`Delete rule #${ruleNumber(rule)} ${rule.name}? This cannot be undone.`))
    return
  await runAction(async () => {
    await list.remove(rule.id)
    closeEditor()
  })
}

const load = async () => {
  await list.load()
  if (state.value === 'ready') openFromRoute()
}

const onKey = (e: KeyboardEvent) => {
  if (e.key === 'Escape' && editor.value) closeEditor()
}

onMounted(() => {
  window.addEventListener('keydown', onKey)
  load()
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey)
})

const crumbs = [{ label: 'HTTP', to: '/http-dump' }]
</script>

<template>
  <PageFrame
    title="Rules"
    heading="Proxy rules"
    :crumbs="crumbs"
  >
    <template #tabs>
      <HttpSectionTabs
        current="rules"
        :requests="dumps.length"
      />
    </template>
    <template #controls>
      <AppButton
        v-if="state === 'ready'"
        variant="primary"
        size="form"
        icon="plus"
        aria-label="New rule"
        data-test="proxy-new-rule"
        @click="newRule()"
      >
        <span class="header-word">New rule</span>
      </AppButton>
      <SetupHelpButton
        v-if="state === 'ready' && !isSetupShown"
        section-id="http-proxy"
        section-title="HTTP proxy"
      />
    </template>

    <div class="rules-page">
      <div
        v-if="actionError"
        class="rule-callout rules-page__banner"
        role="alert"
      >
        {{ actionError }}
      </div>
      <div
        v-if="isMissing"
        class="rule-callout rule-callout--note rules-page__banner"
        role="status"
        data-test="proxy-rule-missing"
      >
        This rule is not here any more: it was deleted, or taken out of buggregator.yaml.
      </div>

      <StatusPanel
        v-if="state === 'unsupported'"
        title="This server has no proxy rules"
        text="Proxy rules came with a newer Buggregator server. Update the server to use them."
        data-test="proxy-rules-unsupported"
      />

      <StatusPanel
        v-else-if="state === 'error'"
        tone="error"
        title="Could not load the proxy rules"
        text="Is the server reachable? Your rules are safe on the server."
        action-label="Try again"
        data-test="proxy-rules-error"
        @action="load"
      />

      <template v-else>
        <div class="rules-page__seg">
          <SegmentedControl
            v-model="mobilePane"
            :options="paneOptions"
            label="Pane"
            block
          />
        </div>

        <div
          class="rules-page__panes"
          :data-show="mobilePane"
        >
          <PageSide>
            <section
              class="rules-page__left"
              aria-labelledby="proxy-rules-title"
              :aria-busy="state === 'loading'"
            >
              <div class="rules-page__ph">
                <h2 id="proxy-rules-title">
                  Rules <span class="rules-page__count">{{ rules.length }}</span>
                </h2>
                <span class="rules-page__muted">first match wins <IconSvg
                  name="arrow-down"
                  size="xs"
                /></span>
              </div>
              <div class="rules-page__scroll">
                <SkeletonLoader
                  v-if="state === 'loading'"
                  variant="card"
                  :rows="6"
                  aria-label="Loading rules"
                />

                <StatusPanel
                  v-else-if="!rules.length"
                  title="No proxy rules yet"
                  text="Your app's calls go through the proxy to the real API. Add a rule to answer, slow down or break some of them, and see how the app copes."
                  compact
                  data-test="proxy-rules-empty"
                >
                  <div class="rules-page__templates">
                    <button
                      v-for="t in PROXY_RULE_TEMPLATES"
                      :key="t.id"
                      type="button"
                      class="rules-page__template"
                      :data-test="`proxy-template-${t.id}`"
                      @click="newRule(t.input())"
                    >
                      <code>{{ t.title }}</code>
                      <span>{{ t.note }}</span>
                    </button>
                  </div>
                </StatusPanel>

                <template v-else>
                  <template v-if="configRules.length">
                    <div class="rules-page__grp">
                      buggregator.yaml <span class="rules-page__yaml">read only</span>
                    </div>
                    <ProxyRuleRow
                      v-for="(rule, i) in configRules"
                      :key="rule.id"
                      :rule="rule"
                      :order="i + 1"
                      :hits="hits.get(rule.id)"
                      :selected="editing?.id === rule.id"
                      @edit="editRule(rule)"
                    />
                    <div
                      v-if="ownRules.length"
                      class="rules-page__grp"
                    >
                      Your rules
                      <span class="rules-page__muted rules-page__keys">Alt+↑/↓ to reorder</span>
                    </div>
                  </template>
                  <ProxyRuleRow
                    v-for="(rule, i) in ownRules"
                    :key="rule.id"
                    :rule="rule"
                    :order="configRules.length + i + 1"
                    :hits="hits.get(rule.id)"
                    :selected="editing?.id === rule.id"
                    :can-move-up="i > 0"
                    :can-move-down="i < ownRules.length - 1"
                    @edit="editRule(rule)"
                    @toggle="runAction(() => list.toggle(rule))"
                    @move="(delta) => runAction(() => list.move(rule.id, delta))"
                  />
                  <div class="rules-page__pad">
                    <AppButton
                      size="form"
                      icon="plus"
                      @click="newRule()"
                    >
                      New rule
                    </AppButton>
                  </div>
                </template>
              </div>
            </section>
          </PageSide>

          <section
            class="rules-page__right"
            :aria-label="editor ? 'Rule editor' : 'Calls a rule touched'"
          >
            <ProxyRuleEditor
              v-if="editor"
              :key="editor.key"
              :initial="editor.initial"
              :offers="offers"
              :title="editorTitle"
              :existing="!!editor.ruleId"
              :read-only="!!editing?.read_only"
              :save="saveDraft"
              @close="closeEditor"
              @saved="closeEditor"
              @remove="removeRule"
              @duplicate="duplicate"
            />
            <div
              v-else
              class="rules-page__scroll"
            >
              <SetupGuide
                v-if="isSetupShown"
                section-id="http-proxy"
                section-title="HTTP proxy"
              >
                <template #after>
                  <ProxySetup class="proxy-rules__trust" />
                </template>
              </SetupGuide>
              <div
                v-else
                class="rules-page__stage"
              >
                <ProxyRecent
                  :events="dumps"
                  :answer="answer"
                  :error="dumpsLoad.error"
                  @retry="events.getAll()"
                />
                <details
                  v-if="state === 'ready'"
                  class="proxy-rules__setup"
                >
                  <summary>How to send your app through the proxy</summary>
                  <ProxySetup />
                </details>
              </div>
            </div>
          </section>
        </div>
      </template>
    </div>
  </PageFrame>
</template>

<style lang="scss" scoped>
@use 'src/shared/ui/rule-kit/rule-kit' as *;
@use 'src/shared/ui/rule-kit/rule-page' as *;

.proxy-rules__trust {
  @apply mt-6;
}

.proxy-rules__setup {
  max-width: 900px;
  padding: 12px 14px;
  border-radius: var(--card-r);
  background: var(--card);
  box-shadow: inset 0 0 0 1px var(--edge);

  summary {
    font-weight: 600;
    cursor: pointer;

    &:focus-visible {
      outline: 2px solid var(--focus);
      outline-offset: 2px;
    }
  }

  &[open] summary {
    margin-bottom: 12px;
  }
}
</style>
