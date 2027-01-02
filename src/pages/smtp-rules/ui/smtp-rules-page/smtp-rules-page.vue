<script lang="ts" setup>
import { useTitle } from '@vueuse/core'
import { storeToRefs } from 'pinia'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { PageFrame } from '@/widgets/ui'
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
import { browserUnixClock } from '@/shared/lib/formats/browser-time'
import { useEvents, useKindList } from '@/shared/lib/use-events'
import { useReturnFocus } from '@/shared/lib/use-return-focus'
import { useEventsStore } from '@/shared/stores'
import { EventTypes, type ServerEvent } from '@/shared/types'
import {
  AppButton,
  IconSvg,
  PageSide,
  SegmentedControl,
  SkeletonLoader,
  StatusPanel
} from '@/shared/ui'
import { SmtpRuleEditor } from '../smtp-rule-editor'
import { SmtpRuleRow } from '../smtp-rule-row'

// The Rules tab of the SMTP section (#531, design A): the rules on the left,
// the editor or the latest replies on the right.
useTitle('Mail rules | Buggregator')

const route = useRoute()
const router = useRouter()

const rulesState = useSmtpRules()
const { rules, configRules, ownRules, state } = rulesState
const { items: mails, load: mailsLoad, answer: mailsAnswer } = useKindList(() => EventTypes.Smtp)
const { events } = useEvents()
const { availableProjects } = storeToRefs(useEventsStore())
const projects = computed(() => availableProjects.value.map((p) => p.key))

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
  view.value.kind === 'edit' && view.value.ruleId
    ? rules.value.find((r) => r.id === (view.value as { ruleId: string }).ruleId)
    : undefined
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

useReturnFocus(() => (view.value.kind === 'edit' ? view.value.key : null))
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
  if (
    !window.confirm(
      `Delete rule #${ruleNumber(rule.id)} ${rule.name || ''}? This cannot be undone.`
    )
  )
    return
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
    time: browserUnixClock(e.timestamp)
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

const crumbs = [{ label: 'Mail', to: '/smtp' }]
</script>

<template>
  <PageFrame
    title="Rules"
    heading="Mail rules"
    :crumbs="crumbs"
  >
    <template #tabs>
      <SmtpSectionTabs
        current="rules"
        :mails="mails.length"
      />
    </template>
    <template #controls>
      <AppButton
        v-if="state === 'ready'"
        variant="primary"
        size="form"
        icon="plus"
        aria-label="New rule"
        data-test="smtp-new-rule"
        @click="newRule()"
      >
        <span class="header-word">New rule</span>
      </AppButton>
    </template>

    <div class="rules-page">
      <div
        v-if="actionError"
        class="rule-callout rules-page__banner"
        role="alert"
      >
        {{ actionError }}
      </div>

      <StatusPanel
        v-if="state === 'unsupported'"
        title="This server has no mail rules"
        text="SMTP mock rules came with a newer Buggregator server. Update the server to use them."
        data-test="smtp-rules-unsupported"
      />

      <StatusPanel
        v-else-if="state === 'error'"
        tone="error"
        title="Could not load the mail rules"
        text="Is the server reachable? Your rules are safe on the server."
        action-label="Try again"
        data-test="smtp-rules-error"
        @action="rulesState.load()"
      />

      <template v-else>
        <div class="rules-page__seg">
          <SegmentedControl
            v-model="mobilePane"
            :options="PANE_OPTIONS"
            label="Pane"
            block
          />
        </div>

        <div
          class="rules-page__panes"
          :data-show="mobilePane"
        >
          <!-- Rules ------------------------------------------------------ -->
          <PageSide>
            <section
              class="rules-page__left"
              aria-labelledby="smtp-rules-title"
              :aria-busy="state === 'loading'"
            >
              <div class="rules-page__ph">
                <h2 id="smtp-rules-title">
                  Rules <span class="rules-page__count">{{ rules.length }}</span>
                </h2>
                <span class="rules-page__muted">first match wins at each stage <IconSvg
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

                <!-- No rules: the server accepts every mail; ready templates. -->
                <StatusPanel
                  v-else-if="state === 'ready' && !rules.length"
                  title="No mail rules yet"
                  compact
                  text="The SMTP server accepts every mail now. Add a rule to answer with an error, a delay or a dropped connection, and test how your app handles it."
                  action-label="New rule"
                  action-icon="plus"
                  data-test="smtp-rules-empty"
                  @action="newRule()"
                >
                  <div class="rules-page__templates">
                    <button
                      v-for="t in RULE_TEMPLATES"
                      :key="t.id"
                      type="button"
                      class="rules-page__template"
                      :data-test="`smtp-template-${t.id}`"
                      @click="newRule(t.input())"
                    >
                      <code>{{ t.title }}</code>
                      <span>{{ t.note }}</span>
                    </button>
                  </div>
                  <p class="rules-page__muted">
                    Or create rules from tests: <code>POST /api/smtp/rules</code>, or MCP
                    <code>smtp_rule_create</code>.
                  </p>
                </StatusPanel>

                <template v-else-if="state === 'ready'">
                  <template v-if="configRules.length">
                    <div class="rules-page__grp">
                      buggregator.yaml <span class="rules-page__yaml">read only</span>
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
                      class="rules-page__grp"
                    >
                      Your rules
                      <span class="rules-page__muted rules-page__keys">Alt+↑/↓ to reorder</span>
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

          <!-- Right pane ------------------------------------------------- -->
          <section
            class="rules-page__right"
            :aria-label="view.kind === 'edit' ? 'Rule editor' : 'What the rules did'"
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
              :events-answer="mailsAnswer"
              :save="saveDraft"
              @close="closeEditor"
              @saved="closeEditor"
              @remove="removeRule"
              @duplicate="duplicate"
            />

            <div
              v-else
              class="rules-page__stage"
            >
              <div class="rules-page__card">
                <div class="rules-page__ph">
                  <h2>
                    What the rules did
                    <span
                      v-if="replies.length || mailsAnswer === 'ready'"
                      class="rules-page__count"
                    >{{ replies.length }}</span>
                  </h2>
                </div>
                <div class="rules-page__scroll">
                  <ul
                    v-if="replies.length"
                    class="rules-page__recent"
                    data-test="smtp-recent-replies"
                  >
                    <li
                      v-for="row in replyRows"
                      :key="row.uuid"
                    >
                      <RouterLink
                        :to="`/smtp/${row.uuid}`"
                        class="rules-page__recent-link"
                      >
                        <SmtpRejectLabel
                          v-if="row.info"
                          :kind="row.info.kind"
                          :label="row.info.label"
                        />
                        <span class="rules-page__recent-what">{{ row.what }}</span>
                        <span class="rules-page__muted">rule {{ row.info?.ruleName || 'no name' }} · {{ row.time }}</span>
                      </RouterLink>
                    </li>
                  </ul>
                  <SkeletonLoader
                    v-else-if="mailsAnswer === 'loading'"
                    variant="card"
                    :rows="6"
                    aria-label="Loading replies"
                  />
                  <StatusPanel
                    v-else-if="mailsAnswer === 'error'"
                    tone="error"
                    compact
                    title="Could not load the mails"
                    :text="mailsLoad.error"
                    action-label="Try again"
                    @action="events.getAll()"
                  />
                  <StatusPanel
                    v-else
                    compact
                    title="No replies yet"
                    text="Mails a rule answered show up here and in the Inbox, marked."
                  />
                </div>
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
</style>
