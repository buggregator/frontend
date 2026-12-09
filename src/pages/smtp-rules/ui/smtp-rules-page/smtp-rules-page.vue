<script lang="ts" setup>
import { useTitle } from '@vueuse/core'
import { storeToRefs } from 'pinia'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { LayoutBase, LayoutSidebar } from '@/widgets/ui'
import {
  emptyRule,
  recentReplies,
  ruleFromMail,
  ruleHits,
  RULE_TEMPLATES,
  seedFromQuery,
  SmtpRejectLabel,
  smtpRejectInfo,
  SmtpSectionTabs,
  toInput,
  useSmtpRules,
  type SMTP,
  type SmtpRule,
  type SmtpRuleInput
} from '@/entities/smtp'
import { useEvents } from '@/shared/lib/use-events'
import { useEventsStore } from '@/shared/stores'
import { RouteName, type ServerEvent } from '@/shared/types'
import { AppHeader, SegmentedControl, SkeletonLoader } from '@/shared/ui'
import { SmtpRuleEditor } from '../smtp-rule-editor'
import { SmtpRuleRow } from '../smtp-rule-row'

// The Rules tab of the SMTP section (#531, design A): the rules on the left,
// the editor or the latest replies on the right.
useTitle('SMTP rules | Buggregator')

const route = useRoute()
const router = useRouter()

const rulesState = useSmtpRules()
const { rules, configRules, ownRules, state } = rulesState
const { events } = useEvents()
const { availableProjects } = storeToRefs(useEventsStore())
const projects = computed(() => availableProjects.value.map((p) => p.key))

const mails = computed(() => events.items.value.filter((e) => e.type === 'smtp'))
const hits = computed(() => ruleHits(mails.value))
const replies = computed(() => recentReplies(mails.value))

// ---- right pane ---------------------------------------------------------
type View =
  | { kind: 'replies' }
  | { kind: 'edit'; ruleId: string | null; initial: SmtpRuleInput; madeFrom?: string; key: number }

const view = ref<View>({ kind: 'replies' })
let editKey = 0
// < 1024 px: one pane at a time
const mobilePane = ref<'rules' | 'right'>('rules')

const editing = computed(() =>
  view.value.kind === 'edit' && view.value.ruleId ? rules.value.find((r) => r.id === (view.value as { ruleId: string }).ruleId) : undefined
)
const ruleNumber = (id: string | null) => rules.value.findIndex((r) => r.id === id) + 1

const editorTitle = computed(() => {
  if (view.value.kind !== 'edit') return ''
  if (!view.value.ruleId) return view.value.madeFrom ? 'New rule from mail' : 'New rule'
  const n = ruleNumber(view.value.ruleId)
  return editing.value?.read_only ? `Rule #${n} · read-only` : `Edit rule #${n}`
})

const PANE_OPTIONS = computed(() => [
  { value: 'rules' as const, label: 'Rules', count: rules.value.length },
  { value: 'right' as const, label: view.value.kind === 'edit' ? 'Editor' : 'Replies' }
])

const openEditor = (ruleId: string | null, initial: SmtpRuleInput, madeFrom?: string) => {
  view.value = { kind: 'edit', ruleId, initial, madeFrom, key: ++editKey }
  mobilePane.value = 'right'
}

const newRule = (input?: SmtpRuleInput) => openEditor(null, input ?? emptyRule())
const editRule = (rule: SmtpRule) => openEditor(rule.id, toInput(rule))
const duplicate = () => {
  const rule = editing.value
  if (rule) openEditor(null, { ...toInput(rule), name: rule.name ? `${rule.name} (copy)` : '' })
}

const closeEditor = () => {
  view.value = { kind: 'replies' }
  // the address no longer opens the editor on reload
  if (route.query.rule || route.query.from_mail) router.replace({ query: {} })
}

const saveDraft = (input: SmtpRuleInput) => {
  const id = view.value.kind === 'edit' ? view.value.ruleId : null
  return rulesState.save(id, input)
}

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
  if (!window.confirm(`Delete rule #${ruleNumber(rule.id)} ${rule.name || ''}? This cannot be undone.`)) return
  await runAction(async () => {
    await rulesState.remove(rule.id)
    closeEditor()
  })
}

// ---- the address: ?rule=<id> opens a rule, ?from_mail=… a rule from a mail
const openFromRoute = () => {
  const seed = seedFromQuery(route.query)
  if (seed) {
    openEditor(null, ruleFromMail(seed), seed.subject || seed.to || seed.from)
    return
  }
  const id = typeof route.query.rule === 'string' ? route.query.rule : ''
  const rule = id && rules.value.find((r) => r.id === id)
  if (rule) editRule(rule)
}

watch(
  () => [route.query.rule, route.query.from_mail],
  () => {
    if (state.value === 'ready') openFromRoute()
  }
)

const replyRows = computed(() =>
  replies.value.map((e: ServerEvent<Partial<SMTP>>) => ({
    uuid: e.uuid,
    info: smtpRejectInfo(e.payload),
    what: e.payload.subject || e.payload.to?.[0]?.email || 'Attempt · no mail body',
    time: e.timestamp ? new Date(e.timestamp * 1000).toLocaleTimeString([], { hour12: false }) : ''
  }))
)

const onKey = (e: KeyboardEvent) => {
  if (e.key === 'Escape' && view.value.kind === 'edit') closeEditor()
}

onMounted(async () => {
  window.addEventListener('keydown', onKey)
  await rulesState.load()
  if (state.value === 'ready') openFromRoute()
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey)
})
</script>

<template>
  <LayoutBase heading="SMTP rules">
    <template #sidebar>
      <LayoutSidebar />
    </template>

    <template #header>
      <AppHeader>
        <RouterLink
          :to="{ name: RouteName.Home }"
          class="nav__crumb"
        >
          Home
        </RouterLink>
        <span
          class="nav__sep"
          aria-hidden="true"
        >/</span>
        <RouterLink
          to="/smtp"
          class="nav__crumb nav__current"
        >
          SMTP
        </RouterLink>

        <template #tabs>
          <SmtpSectionTabs
            current="rules"
            :mails="mails.length"
          />
        </template>

        <template #controls>
          <button
            v-if="state === 'ready'"
            type="button"
            class="smtp-btn smtp-btn--primary smtp-rules__head-btn"
            data-test="smtp-new-rule"
            @click="newRule()"
          >
            + <span class="smtp-rules__hide-xs">New rule</span>
          </button>
        </template>
      </AppHeader>
    </template>

    <div class="smtp-rules">
      <div
        v-if="state === 'error'"
        class="smtp-callout smtp-rules__banner"
        role="alert"
        data-test="smtp-rules-error"
      >
        <span>Could not load the SMTP rules. Is the server reachable?</span>
        <button
          type="button"
          class="smtp-btn"
          @click="rulesState.load()"
        >
          Retry
        </button>
      </div>
      <div
        v-if="actionError"
        class="smtp-callout smtp-rules__banner"
        role="alert"
      >
        {{ actionError }}
      </div>

      <section
        v-if="state === 'unsupported'"
        class="smtp-rules__empty"
        data-test="smtp-rules-unsupported"
      >
        <h2 class="smtp-rules__empty-title">
          This server has no SMTP rules
        </h2>
        <p>SMTP mock rules came with a newer Buggregator server. Update the server to use them.</p>
      </section>

      <template v-else>
        <div class="smtp-rules__seg">
          <SegmentedControl
            v-model="mobilePane"
            :options="PANE_OPTIONS"
            label="Pane"
            block
          />
        </div>

        <div
          class="smtp-rules__panes"
          :data-show="mobilePane"
        >
          <!-- Rules ------------------------------------------------------ -->
          <section
            class="smtp-rules__left"
            aria-labelledby="smtp-rules-title"
            :aria-busy="state === 'loading'"
          >
            <div class="smtp-rules__ph">
              <h2 id="smtp-rules-title">
                Rules <span class="smtp-rules__count">{{ rules.length }}</span>
              </h2>
              <span class="smtp-rules__muted">first match wins at each stage ↓</span>
            </div>
            <div class="smtp-rules__scroll">
              <SkeletonLoader v-if="state === 'loading'" />

              <!-- No rules: the server accepts every mail; ready templates. -->
              <section
                v-else-if="state === 'ready' && !rules.length"
                class="smtp-rules__empty"
                data-test="smtp-rules-empty"
              >
                <span
                  class="smtp-rules__empty-icon"
                  aria-hidden="true"
                >⇄</span>
                <h3 class="smtp-rules__empty-title">
                  No SMTP rules yet
                </h3>
                <p>
                  The SMTP server accepts every mail now. Add a rule to answer with an error, a delay
                  or a dropped connection, and test how your app handles it.
                </p>
                <div class="smtp-rules__templates">
                  <button
                    v-for="t in RULE_TEMPLATES"
                    :key="t.id"
                    type="button"
                    class="smtp-rules__template"
                    :data-test="`smtp-template-${t.id}`"
                    @click="newRule(t.input())"
                  >
                    <code>{{ t.title }}</code>
                    <span>{{ t.note }}</span>
                  </button>
                </div>
                <button
                  type="button"
                  class="smtp-btn smtp-btn--primary"
                  @click="newRule()"
                >
                  + New rule
                </button>
                <p class="smtp-rules__muted">
                  Or create rules from tests: <code>POST /api/smtp/rules</code>, or MCP
                  <code>smtp_rule_create</code>.
                </p>
              </section>

              <template v-else-if="state === 'ready'">
                <template v-if="configRules.length">
                  <div class="smtp-rules__grp">
                    <span class="smtp-rules__yaml">yaml</span> buggregator.yaml · read-only
                  </div>
                  <SmtpRuleRow
                    v-for="(rule, i) in configRules"
                    :key="rule.id"
                    :rule="rule"
                    :order="i + 1"
                    :hits="hits.get(rule.id)"
                    :selected="editing?.id === rule.id"
                    @edit="editRule"
                  />
                  <div
                    v-if="ownRules.length"
                    class="smtp-rules__grp"
                  >
                    Your rules · Alt+↑/↓ to reorder
                  </div>
                </template>
                <SmtpRuleRow
                  v-for="(rule, i) in ownRules"
                  :key="rule.id"
                  :rule="rule"
                  :order="configRules.length + i + 1"
                  :hits="hits.get(rule.id)"
                  :selected="editing?.id === rule.id"
                  :can-move-up="i > 0"
                  :can-move-down="i < ownRules.length - 1"
                  @edit="editRule"
                  @toggle="(r) => runAction(() => rulesState.toggle(r))"
                  @move="(r, d) => runAction(() => rulesState.move(r.id, d))"
                />
                <div class="smtp-rules__pad">
                  <button
                    type="button"
                    class="smtp-btn"
                    @click="newRule()"
                  >
                    + New rule
                  </button>
                </div>
              </template>
            </div>
          </section>

          <!-- Right pane ------------------------------------------------- -->
          <section
            class="smtp-rules__right"
            :aria-label="view.kind === 'edit' ? 'Rule editor' : 'Recent replies'"
          >
            <SmtpRuleEditor
              v-if="view.kind === 'edit'"
              :key="view.key"
              :initial="view.initial"
              :title="editorTitle"
              :existing="!!view.ruleId"
              :read-only="!!editing?.read_only"
              :made-from="view.madeFrom"
              :projects="projects"
              :events="mails"
              :save="saveDraft"
              @close="closeEditor"
              @saved="closeEditor"
              @remove="removeRule"
              @duplicate="duplicate"
            />

            <template v-else>
              <div class="smtp-rules__ph">
                <h2>
                  Recent replies <span class="smtp-rules__count">{{ replies.length }}</span>
                </h2>
              </div>
              <div class="smtp-rules__scroll">
                <ul
                  v-if="replies.length"
                  class="smtp-rules__replies"
                  data-test="smtp-recent-replies"
                >
                  <li
                    v-for="row in replyRows"
                    :key="row.uuid"
                  >
                    <RouterLink
                      :to="`/smtp/${row.uuid}`"
                      class="smtp-rules__reply"
                    >
                      <SmtpRejectLabel
                        v-if="row.info"
                        :kind="row.info.kind"
                        :label="row.info.label"
                      />
                      <span class="smtp-rules__reply-what">{{ row.what }}</span>
                      <span class="smtp-rules__muted">rule {{ row.info?.ruleName || 'no name' }} ·
                        {{ row.time }}</span>
                    </RouterLink>
                  </li>
                </ul>
                <p
                  v-else
                  class="smtp-rules__muted smtp-rules__pad smtp-rules__center"
                >
                  No replies yet. Mails a rule answered show up here and in the Inbox, marked.
                </p>
              </div>
            </template>
          </section>
        </div>
      </template>
    </div>
  </LayoutBase>
</template>

<style lang="scss" scoped>
@use '../smtp-rules-kit' as *;

.smtp-rules {
  @apply flex flex-col h-full min-h-0 bg-gray-50 dark:bg-gray-900;
}

.smtp-rules__hide-xs {
  @apply sr-only sm:not-sr-only;
}

.smtp-rules__head-btn {
  // the header bar is 36 px: the button stays inside, the hit area reaches 44
  @media (max-width: 639px) {
    @apply h-9;

    &::before {
      @apply inset-x-0 top-0 -bottom-2;
    }
  }
}

.smtp-rules__banner {
  @apply m-3;
}

.smtp-rules__panes {
  @apply flex flex-1 min-h-0;
}

.smtp-rules__left {
  @apply flex flex-col min-h-0 border-r border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800;
  @apply w-full lg:w-[400px] xl:w-[440px] lg:shrink-0;
}

.smtp-rules__right {
  @apply flex flex-col flex-1 min-h-0 min-w-0 bg-white dark:bg-gray-900;
}

@media (max-width: 1023px) {
  .smtp-rules__panes[data-show='rules'] .smtp-rules__right,
  .smtp-rules__panes[data-show='right'] .smtp-rules__left {
    @apply hidden;
  }
}

.smtp-rules__seg {
  @apply flex lg:hidden m-3;
}

.smtp-rules__ph {
  @apply flex flex-wrap items-center gap-2 px-3 md:px-4 min-h-[44px] py-1.5 border-b border-gray-200 dark:border-gray-700;

  h2 {
    @apply text-sm font-semibold text-gray-900 dark:text-white;
  }
}

.smtp-rules__scroll {
  @apply flex-1 min-h-0 overflow-auto;
}

.smtp-rules__count {
  @apply ml-1 px-1.5 rounded-full text-2xs font-mono bg-gray-100 dark:bg-gray-900 text-gray-600 dark:text-gray-300;
}

.smtp-rules__muted {
  @apply text-xs text-gray-500 dark:text-gray-400;

  code {
    @apply font-mono;
  }
}

.smtp-rules__pad {
  @apply px-4 py-3;
}

.smtp-rules__center {
  @apply text-center;
}

.smtp-rules__grp {
  @apply flex items-center gap-2 px-3 py-1.5 text-2xs font-medium;
  @apply bg-gray-100 dark:bg-gray-900 text-gray-600 dark:text-gray-300;
}

.smtp-rules__yaml {
  @apply px-1 rounded bg-violet-50 text-violet-700 dark:bg-violet-500/10 dark:text-violet-300;
}

.smtp-rules__empty {
  @apply flex flex-col items-center gap-3 max-w-md mx-auto my-8 px-4 text-center text-sm text-gray-700 dark:text-gray-200;
}

.smtp-rules__empty-icon {
  @apply text-2xl text-gray-500 dark:text-gray-400;
}

.smtp-rules__empty-title {
  @apply text-base font-semibold text-gray-900 dark:text-white;
}

.smtp-rules__templates {
  @apply grid grid-cols-2 gap-2 w-full;
}

.smtp-rules__template {
  @apply flex flex-col items-start gap-0.5 p-2 rounded text-left border border-gray-300 dark:border-gray-600;
  @apply hover:bg-gray-100 dark:hover:bg-white/5;
  @apply focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400;

  code {
    @apply font-mono text-xs font-semibold text-gray-900 dark:text-gray-100;
  }

  span {
    @apply text-2xs text-gray-500 dark:text-gray-400;
  }
}

.smtp-rules__replies {
  @apply flex flex-col;
}

.smtp-rules__reply {
  @apply flex flex-wrap items-center gap-2 px-4 py-2 border-b border-gray-200 dark:border-gray-700;
  @apply hover:bg-gray-100 dark:hover:bg-white/5;
  @apply focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400;
}

.smtp-rules__reply-what {
  @apply flex-1 min-w-0 truncate text-sm text-gray-800 dark:text-gray-100;
}
</style>
