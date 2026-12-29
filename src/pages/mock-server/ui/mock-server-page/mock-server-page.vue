<script lang="ts" setup>
import { useTitle } from '@vueuse/core'
import { storeToRefs } from 'pinia'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { PageFrame, SetupGuide, SetupHelpButton } from '@/widgets/ui'
import {
  emptyDraft,
  groupHeaderAt,
  MockApiError,
  MockImportForm,
  MockRequestDetail,
  MockRequestRow,
  MockRuleForm,
  MockRuleRow,
  storedGroupSizes,
  toInput,
  useMockRules,
  useMockTraffic,
  validateRule,
  type MockCondition,
  type MockOpenAPIErrors,
  type MockOpenAPIImport,
  type MockOpenAPIResult,
  type MockRequestEvent,
  type MockRule,
  type MockRuleErrors,
  type MockRuleInput
} from '@/entities/mock-server'
import { REST_API_URL } from '@/shared/lib/io'
import { useEvents } from '@/shared/lib/use-events'
import { useReturnFocus } from '@/shared/lib/use-return-focus'
import { useEventsStore } from '@/shared/stores'
import { AppButton, IconSvg, PageSide, SegmentedControl, SkeletonLoader, StatusPanel, SwitchField, useCopyCode } from '@/shared/ui'
import { FilterBar } from '@/shared/ui/fields/filter-bar'
import { useRequestFilter } from '../../lib/use-request-filter'

useTitle('Mock server | Buggregator')

const rulesState = useMockRules()
const { rules, configRules, ownRules } = rulesState
const traffic = useMockTraffic()
const { requests, pending, freshIds, noMatchCount, hitsByRule } = traffic
const { events } = useEvents()
const { availableProjects, lockedIds } = storeToRefs(useEventsStore())

const baseUrl = `${REST_API_URL}/mock/`
const projects = computed(() => availableProjects.value.map((p) => p.key))

// ---- what the right pane shows -------------------------------------------
type View =
  | { kind: 'traffic' }
  | { kind: 'detail'; uuid: string }
  | { kind: 'edit'; ruleId: string | null; from?: string; offers?: MockCondition[]; back?: View }
  | { kind: 'import' }

const view = ref<View>({ kind: 'traffic' })
const PANE_LABELS: Record<View['kind'], string> = {
  traffic: 'Requests',
  detail: 'Request details',
  edit: 'Rule editor',
  import: 'Import OpenAPI'
}
// narrow screens show one pane at a time
const mobilePane = ref<'rules' | 'right'>('right')
const PANE_OPTIONS = computed(() => [
  { value: 'rules' as const, label: 'Rules', count: rules.value.length },
  { value: 'right' as const, label: 'Requests', count: requests.value.length }
])

const ruleNumber = (id: string | null) => rules.value.findIndex((r) => r.id === id) + 1
const ruleLabel = (id: string | null) => {
  const r = rules.value.find((x) => x.id === id)
  return r ? `#${ruleNumber(id)} ${r.name || `${r.method} ${r.path}`}` : undefined
}

const {
  ruleId: filterRuleId,
  setRule,
  visible: visibleRequests,
  filters: requestFilters,
  apply: applyFilters
} = useRequestFilter({
  rules: () => rules.value,
  requests: () => requests.value,
  noMatchCount: () => noMatchCount.value,
  ruleLabel,
  hits: (id) => hitsByRule.value.get(id)
})

const current = computed<MockRequestEvent | undefined>(() =>
  view.value.kind === 'detail'
    ? requests.value.find((e) => e.uuid === (view.value as { uuid: string }).uuid)
    : undefined
)
const currentIndex = computed(() =>
  visibleRequests.value.findIndex((e) => e.uuid === current.value?.uuid)
)

const editing = computed(() =>
  view.value.kind === 'edit' && view.value.ruleId
    ? rules.value.find((r) => r.id === (view.value as { ruleId: string }).ruleId)
    : undefined
)
const readOnly = computed(() => !!editing.value?.read_only)

const answeredRuleId = computed(() =>
  current.value?.payload.mock.matched ? current.value.payload.mock.rule_id : null
)
const nearRuleIds = computed(
  () => new Set((current.value?.payload.mock.near || []).map((n) => n.rule_id))
)
const selectedRuleId = computed(() =>
  view.value.kind === 'edit' ? view.value.ruleId : filterRuleId.value
)

const rightPane = ref<HTMLElement | null>(null)
const focusRight = async () => {
  mobilePane.value = 'right'
  await nextTick()
  rightPane.value?.querySelector<HTMLElement>('h2[tabindex]')?.focus()
}

const showTraffic = () => {
  view.value = { kind: 'traffic' }
}

const openRequest = (e: MockRequestEvent) => {
  view.value = { kind: 'detail', uuid: e.uuid }
  focusRight()
}

const step = (delta: -1 | 1) => {
  const next = visibleRequests.value[currentIndex.value + delta]
  if (next) view.value = { kind: 'detail', uuid: next.uuid }
}

const selectRule = (rule: MockRule) => {
  setRule(filterRuleId.value === rule.id ? null : rule.id)
  view.value = { kind: 'traffic' }
  mobilePane.value = 'right'
}

// ---- editor ----------------------------------------------------------------
const draft = ref<MockRuleInput>(emptyDraft())
const formKey = ref(0)
const errors = ref<MockRuleErrors>({})
const formError = ref('')
const saving = ref(false)

const openEditor = (ruleId: string | null, input: MockRuleInput, from?: string, offers?: MockCondition[]) => {
  const back = view.value.kind === 'edit' ? view.value.back : view.value
  draft.value = input
  errors.value = {}
  formError.value = ''
  formKey.value++
  view.value = { kind: 'edit', ruleId, from, offers, back }
  focusRight()
}

const newRule = () => openEditor(null, emptyDraft())
const editRule = (rule: MockRule) => openEditor(rule.id, toInput(rule))
const createFromRequest = (input: MockRuleInput, from: string, offers: MockCondition[]) =>
  openEditor(null, input, from, offers)
const duplicate = (rule: MockRule) =>
  openEditor(null, { ...toInput(rule), name: rule.name ? `${rule.name} (copy)` : '' })

useReturnFocus(() => {
  if (view.value.kind === 'import') return 'import'
  return view.value.kind === 'edit' ? formKey.value : null
})
const closeEditor = () => {
  view.value = (view.value.kind === 'edit' && view.value.back) || { kind: 'traffic' }
}

// re-validate a field once it was shown as wrong, so the message goes away
watch(draft, (value) => {
  if (Object.keys(errors.value).length) errors.value = validateRule(value)
})

const focusWrongField = async () => {
  await nextTick()
  rightPane.value?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
}

const save = async () => {
  if (view.value.kind !== 'edit' || readOnly.value) return
  errors.value = validateRule(draft.value)
  formError.value = ''
  if (Object.keys(errors.value).length) {
    await focusWrongField()
    return
  }

  saving.value = true
  try {
    const rule = await rulesState.save(view.value.ruleId, draft.value)
    setRule(rule.id)
    view.value = { kind: 'traffic' }
  } catch (e) {
    if (e instanceof MockApiError && e.status === 422) {
      errors.value = e.fields
      formError.value =
        'The server rejected the rule. Fix the marked fields and save again — your changes are kept.'
      await focusWrongField()
    } else {
      formError.value = `${e instanceof Error ? e.message : 'Request failed'}. Your changes are kept; try again.`
    }
  } finally {
    saving.value = false
  }
}

const removeRule = async () => {
  const rule = editing.value
  if (!rule || rule.read_only) return
  if (
    !window.confirm(
      `Delete rule #${ruleNumber(rule.id)} ${rule.method} ${rule.path}? This cannot be undone.`
    )
  )
    return
  try {
    await rulesState.remove(rule.id)
    if (filterRuleId.value === rule.id) setRule(null)
    view.value = { kind: 'traffic' }
  } catch (e) {
    formError.value = e instanceof Error ? e.message : 'Delete failed'
  }
}

// ---- OpenAPI import ------------------------------------------------------------
const groupSizes = computed(() => storedGroupSizes(rules.value))
const importKey = ref(0)
const importErrors = ref<MockOpenAPIErrors>({})
const importError = ref('')
const importResult = ref<MockOpenAPIResult | null>(null)
const importing = ref(false)

const openImport = () => {
  importErrors.value = {}
  importError.value = ''
  importResult.value = null
  importKey.value++
  view.value = { kind: 'import' }
  focusRight()
}

const runImport = async (input: MockOpenAPIImport) => {
  importing.value = true
  importErrors.value = {}
  importError.value = ''
  try {
    importResult.value = await rulesState.importOpenAPI(input)
    setRule(null)
    await focusRight()
  } catch (e) {
    if (e instanceof MockApiError && e.status === 422 && Object.keys(e.fields).length) {
      importErrors.value = e.fields
      await focusWrongField()
    } else {
      importError.value = e instanceof Error ? e.message : 'Request failed'
    }
  } finally {
    importing.value = false
  }
}

// Deletes the stored rules of a group; yaml rules of it stay.
const removeGroup = async (group: string) => {
  const n = groupSizes.value.get(group) || 0
  if (!n) return
  if (
    !window.confirm(
      `Delete ${n} ${n === 1 ? 'rule' : 'rules'} of group ${group}? This cannot be undone.`
    )
  )
    return
  await runAction(async () => {
    await rulesState.removeGroup(group)
    if (filterRuleId.value && !rules.value.some((r) => r.id === filterRuleId.value)) {
      setRule(null)
    }
    if (view.value.kind === 'edit' && view.value.ruleId && !editing.value) showTraffic()
  })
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

// Like the main Clear: events in favorites stay.
const clearRequests = () => {
  const favorites = new Set(lockedIds.value)
  const uuids = requests.value.map((e) => e.uuid).filter((id) => !favorites.has(id))
  if (!uuids.length) return
  const kept = requests.value.length - uuids.length
  const giveBack = traffic.forget(uuids)
  events.removeList(uuids, {
    message: `${uuids.length} mock ${uuids.length === 1 ? 'request' : 'requests'} deleted${kept ? ', favorites stay' : ''}`,
    onBack: giveBack
  })
  showTraffic()
}

// ---- header ------------------------------------------------------------------
const COPY_LABELS = { idle: 'Copy base URL', copied: 'Copied', failed: 'Copy failed' }
const { state: urlCopy, copy: copyBaseUrl } = useCopyCode(ref(baseUrl))

// One polite announcement at most every 5 s, never per row.
const announcement = ref('')
let announced = 0
let announceTimer: ReturnType<typeof setTimeout> | null = null
let unannounced = 0
watch(
  () => requests.value.length + pending.value.length,
  (now, before) => {
    if (now <= before) return
    unannounced += now - before
    if (announceTimer) return
    const wait = Math.max(0, announced + 5000 - Date.now())
    announceTimer = setTimeout(() => {
      announcement.value = `${unannounced} new ${unannounced === 1 ? 'request' : 'requests'}`
      unannounced = 0
      announced = Date.now()
      announceTimer = null
    }, wait)
  }
)

const loading = computed(
  () => rulesState.state.value === 'loading' || traffic.state.value === 'loading'
)
// Requests alone failed (they load again on a project switch): an open rule
// form stays, with what was typed in it.
const loadFailed = computed(
  () =>
    rulesState.state.value === 'error' ||
    (traffic.state.value === 'error' && view.value.kind !== 'edit' && view.value.kind !== 'import')
)
const isEmpty = computed(
  () =>
    rulesState.state.value === 'ready' &&
    traffic.state.value === 'ready' &&
    !rules.value.length &&
    !requests.value.length &&
    view.value.kind === 'traffic'
)

const loadAll = () => Promise.all([rulesState.load(), traffic.load()])

const onKey = (e: KeyboardEvent) => {
  if (e.key === 'Escape' && view.value.kind !== 'traffic') {
    if (view.value.kind === 'edit') closeEditor()
    else if (view.value.kind === 'import' && importing.value) return
    else showTraffic()
  }
}

onMounted(() => {
  loadAll()
  window.addEventListener('keydown', onKey)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey)
  if (announceTimer) clearTimeout(announceTimer)
})
</script>

<template>
  <PageFrame title="Mock server">
    <template #title>
      <!-- Empty: the guide below shows the address with Copy. -->
      <span
        v-if="!isEmpty"
        class="mock-page__url"
        title="Base URL for your client"
      >
        <code>{{ baseUrl }}</code>
        <AppButton
          :icon="urlCopy === 'copied' ? 'check' : 'copy'"
          icon-only
          :label="COPY_LABELS[urlCopy]"
          @click="copyBaseUrl"
        />
      </span>
    </template>
    <template
      v-if="!isEmpty"
      #controls
    >
      <AppButton
        @click="openImport"
      >
        Import <span class="mock-page__hide-xs">OpenAPI</span>
      </AppButton>
      <AppButton
        variant="primary"
        icon="plus"
        aria-label="New rule"
        @click="newRule"
      >
        <span class="header-word">New rule</span>
      </AppButton>
      <SetupHelpButton
        section-id="mock-server"
        section-title="Mock server"
      />
    </template>

    <div class="rules-page">
      <p
        class="sr-only"
        aria-live="polite"
      >
        {{ announcement }}
      </p>

      <div
        v-if="actionError"
        class="mock-page__callout"
        role="alert"
      >
        {{ actionError }}
      </div>

      <!-- A failed load is not an empty server: no «No rules yet» under it. -->
      <StatusPanel
        v-if="loadFailed"
        tone="error"
        title="Could not load the mock server"
        text="Is the server reachable? Your rules are safe on the server."
        action-label="Try again"
        @action="loadAll"
      />

      <div
        v-else-if="isEmpty"
        class="rules-page__scroll"
      >
        <SetupGuide
          section-id="mock-server"
          section-title="Mock server"
        >
          <template #actions>
            <AppButton
              variant="primary"
              icon="plus"
              @click="newRule"
            >
              Create first rule
            </AppButton>
            <AppButton
              @click="openImport"
            >
              Import an OpenAPI spec
            </AppButton>
          </template>
        </SetupGuide>
      </div>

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
          <!-- Rules ------------------------------------------------------- -->
          <PageSide>
            <section
              class="rules-page__left"
              aria-labelledby="mock-rules-title"
              :aria-busy="loading"
            >
              <div class="rules-page__ph">
                <h2 id="mock-rules-title">
                  Rules <span class="rules-page__count">{{ rules.length }}</span>
                </h2>
                <span class="rules-page__muted">first match wins <IconSvg
                  name="arrow-down"
                  size="xs"
                /></span>
              </div>
              <div class="rules-page__scroll">
                <SkeletonLoader
                  v-if="rulesState.state.value === 'loading'"
                  variant="card"
                  :rows="6"
                  aria-label="Loading rules"
                />
                <template v-else>
                  <template v-if="configRules.length">
                    <div class="rules-page__grp">
                      buggregator.yaml <span class="rules-page__yaml">read only</span>
                    </div>
                    <template
                      v-for="(rule, i) in configRules"
                      :key="rule.id"
                    >
                      <div
                        v-if="groupHeaderAt(configRules, i)"
                        class="mock-page__group"
                      >
                        <code :title="rule.group">{{ rule.group }}</code>
                      </div>
                      <MockRuleRow
                        :rule="rule"
                        :order="i + 1"
                        :hits="hitsByRule.get(rule.id)"
                        :selected="selectedRuleId === rule.id"
                        :answered="answeredRuleId === rule.id"
                        :near="nearRuleIds.has(rule.id)"
                        @select="selectRule"
                        @edit="editRule"
                      />
                    </template>
                  </template>
                  <div
                    v-if="configRules.length"
                    class="rules-page__grp"
                  >
                    Your rules
                  </div>
                  <template
                    v-for="(rule, i) in ownRules"
                    :key="rule.id"
                  >
                    <div
                      v-if="groupHeaderAt(ownRules, i)"
                      class="mock-page__group"
                    >
                      <code :title="rule.group">{{ rule.group }}</code>
                      <span class="rules-page__muted">{{ groupSizes.get(rule.group || '') }}</span>
                      <span class="rules-page__spacer" />
                      <AppButton
                        icon="trash-bin"
                        icon-only
                        :label="`Delete group ${rule.group}`"
                        @click="removeGroup(rule.group || '')"
                      />
                    </div>
                    <MockRuleRow
                      :rule="rule"
                      :order="configRules.length + i + 1"
                      :hits="hitsByRule.get(rule.id)"
                      :selected="selectedRuleId === rule.id"
                      :answered="answeredRuleId === rule.id"
                      :near="nearRuleIds.has(rule.id)"
                      :can-move-up="i > 0"
                      :can-move-down="i < ownRules.length - 1"
                      @select="selectRule"
                      @edit="editRule"
                      @toggle="(r) => runAction(() => rulesState.toggle(r))"
                      @move="(r, d) => runAction(() => rulesState.move(r.id, d))"
                    />
                  </template>
                  <p
                    v-if="!rules.length"
                    class="rules-page__muted rules-page__pad"
                  >
                    No rules yet. Every request gets a 404 until one matches.
                  </p>
                  <div class="rules-page__pad mock-page__row">
                    <AppButton
                      icon="plus"
                      @click="newRule"
                    >
                      New rule
                    </AppButton>
                    <AppButton
                      @click="openImport"
                    >
                      Import OpenAPI
                    </AppButton>
                  </div>
                </template>
              </div>
            </section>
          </PageSide>

          <!-- Right pane ------------------------------------------------ -->
          <section
            ref="rightPane"
            class="rules-page__right"
            :aria-label="PANE_LABELS[view.kind]"
          >
            <!-- live requests -->
            <div
              v-if="view.kind === 'traffic'"
              class="rules-page__stage"
            >
              <div class="rules-page__card">
                <div class="rules-page__ph">
                  <h2 tabindex="-1">
                    Requests <span class="rules-page__count">{{ visibleRequests.length }}</span>
                  </h2>
                  <span class="rules-page__spacer" />
                  <AppButton
                    icon="trash-bin"
                    icon-only
                    label="Clear requests"
                    :disabled="!requests.length"
                    @click="clearRequests"
                  />
                </div>
                <FilterBar
                  label="requests"
                  :filters="requestFilters"
                  @apply="applyFilters"
                />
                <div class="rules-page__scroll">
                  <SkeletonLoader
                    v-if="traffic.state.value === 'loading'"
                    variant="card"
                    :rows="6"
                    aria-label="Loading requests"
                  />
                  <template v-else>
                    <MockRequestRow
                      v-for="e in visibleRequests"
                      :key="e.uuid"
                      :event="e"
                      :rule-label="ruleLabel(e.payload.mock.rule_id)"
                      :fresh="freshIds.has(e.uuid)"
                      @open="openRequest"
                    />
                    <p class="rules-page__muted rules-page__pad rules-page__center">
                      <template v-if="!visibleRequests.length && requests.length">
                        No requests for this filter.
                      </template>
                      <template v-else-if="!requests.length">
                        No requests yet. Send one to <code>{{ baseUrl }}</code>.
                      </template>
                      <template v-else>
                        Pick a rule to see only its requests. Every request is also an
                        HTTP dump in Events.
                      </template>
                    </p>
                  </template>
                </div>
              </div>
            </div>

            <!-- request detail -->
            <template v-else-if="view.kind === 'detail'">
              <div class="rules-page__ph">
                <AppButton
                  variant="quiet"
                  icon="arrow-left"
                  @click="showTraffic"
                >
                  All requests
                </AppButton>
                <h2
                  class="sr-only"
                  tabindex="-1"
                >
                  Request details
                </h2>
                <span class="rules-page__spacer" />
                <AppButton
                  icon="arrow-up"
                  icon-only
                  label="Newer request"
                  :disabled="currentIndex <= 0"
                  @click="step(-1)"
                />
                <AppButton
                  icon="arrow-down"
                  icon-only
                  label="Older request"
                  :disabled="currentIndex < 0 || currentIndex >= visibleRequests.length - 1"
                  @click="step(1)"
                />
              </div>
              <div class="rules-page__scroll">
                <MockRequestDetail
                  v-if="current"
                  :event="current"
                  :rules="rules"
                  :origin="REST_API_URL"
                  @edit-rule="editRule"
                  @create-rule="createFromRequest"
                />
                <p
                  v-else
                  class="rules-page__muted rules-page__pad"
                >
                  This request was deleted.
                </p>
              </div>
            </template>

            <!-- OpenAPI import -->
            <template v-else-if="view.kind === 'import'">
              <div class="rules-page__ph">
                <AppButton
                  variant="quiet"
                  icon="arrow-left"
                  @click="showTraffic"
                >
                  Requests
                </AppButton>
                <span class="rules-page__spacer" />
                <h2
                  class="mock-page__edit-title"
                  tabindex="-1"
                >
                  Import OpenAPI
                </h2>
              </div>
              <div class="mock-page__form">
                <div class="rules-page__scroll mock-page__edit">
                  <div
                    v-if="importError"
                    class="mock-page__callout"
                    role="alert"
                  >
                    <span><b>Couldn't import.</b> {{ importError }}</span>
                  </div>
                  <MockImportForm
                    :key="importKey"
                    :projects="projects"
                    :groups="groupSizes"
                    :errors="importErrors"
                    :busy="importing"
                    :result="importResult"
                    @submit="runImport"
                  />
                </div>
                <div class="mock-page__foot">
                  <span class="rules-page__spacer" />
                  <template v-if="importResult">
                    <AppButton
                      @click="openImport"
                    >
                      Import another
                    </AppButton>
                    <AppButton
                      variant="primary"
                      @click="showTraffic"
                    >
                      Done
                    </AppButton>
                  </template>
                  <template v-else>
                    <AppButton
                      @click="showTraffic"
                    >
                      Cancel
                    </AppButton>
                    <AppButton
                      variant="primary"
                      type="submit"
                      form="mock-import-form"
                      :busy="importing"
                    >
                      {{ importing ? 'Importing…' : 'Import' }}
                    </AppButton>
                  </template>
                </div>
              </div>
            </template>

            <!-- rule editor -->
            <template v-else>
              <div class="rules-page__ph">
                <AppButton
                  variant="quiet"
                  icon="arrow-left"
                  @click="closeEditor"
                >
                  {{ view.back?.kind === 'detail' ? 'Back to request' : 'Requests' }}
                </AppButton>
                <h2
                  class="mock-page__edit-title"
                  tabindex="-1"
                >
                  {{
                    view.ruleId
                      ? readOnly
                        ? `Rule #${ruleNumber(view.ruleId)} (yaml)`
                        : `Edit rule #${ruleNumber(view.ruleId)}`
                      : 'New rule'
                  }}
                </h2>
                <span class="rules-page__spacer" />
                <SwitchField
                  label="Enabled"
                  :model-value="draft.enabled"
                  :disabled="readOnly"
                  @update:model-value="draft = { ...draft, enabled: $event }"
                />
              </div>
              <form
                class="mock-page__form"
                novalidate
                @submit.prevent="save"
              >
                <div class="rules-page__scroll mock-page__edit">
                  <div
                    v-if="readOnly"
                    class="mock-page__callout mock-page__callout--yaml"
                  >
                    <span><b>Defined in buggregator.yaml</b> — read-only here. Change it in the file
                      and restart the server, or duplicate it as an editable rule; it will run after
                      the yaml rules.</span>
                  </div>
                  <div
                    v-if="editing?.group && !readOnly"
                    class="mock-page__callout mock-page__callout--note"
                  >
                    <span>Imported into group <code>{{ editing.group }}</code>. A new import into this group replaces the rule and your changes.</span>
                  </div>
                  <div
                    v-if="formError"
                    class="mock-page__callout"
                    role="alert"
                  >
                    <span><b>Couldn't save.</b> {{ formError }}</span>
                  </div>
                  <MockRuleForm
                    :key="formKey"
                    v-model="draft"
                    :errors="errors"
                    :read-only="readOnly"
                    :offers="view.offers"
                    :projects="projects"
                    :base-url="baseUrl"
                  />
                </div>
                <div class="mock-page__foot">
                  <span
                    v-if="view.from"
                    class="rules-page__muted mock-page__foot-note"
                  >Filled from <code>{{ view.from }}</code> — numbers and UUIDs became
                    <code>{id}</code></span>
                  <AppButton
                    v-if="view.ruleId && !readOnly"
                    variant="danger"
                    @click="removeRule"
                  >
                    Delete
                  </AppButton>
                  <span class="rules-page__spacer" />
                  <template v-if="readOnly && editing">
                    <AppButton
                      @click="duplicate(editing)"
                    >
                      Duplicate as editable
                    </AppButton>
                    <AppButton
                      variant="primary"
                      @click="closeEditor"
                    >
                      Close
                    </AppButton>
                  </template>
                  <template v-else>
                    <AppButton
                      @click="closeEditor"
                    >
                      Cancel
                    </AppButton>
                    <AppButton
                      variant="primary"
                      type="submit"
                      :busy="saving"
                    >
                      {{ saving ? 'Saving…' : view.ruleId ? 'Save rule' : 'Create rule' }}
                    </AppButton>
                  </template>
                </div>
              </form>
            </template>
          </section>
        </div>
      </template>
    </div>
  </PageFrame>
</template>

<style lang="scss" scoped>
@use 'src/shared/ui/rule-kit/rule-page' as *;

.mock-page__url {
  display: none;
  align-items: center;
  gap: 4px;
  min-width: 0;
  margin-left: 8px;
  padding-left: 9px;
  border-radius: 6px;
  background: var(--field);

  code {
    @apply font-mono truncate;

    color: var(--text-2);
    font-size: 12px;
  }

  @media (min-width: 768px) {
    display: inline-flex;
  }
}

// Hidden on phones but still read out: «New rule», «Import OpenAPI».
.mock-page__hide-xs {
  @apply sr-only sm:not-sr-only;
}

.mock-page__group {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  padding: 4px 14px;
  border-top: 1px solid var(--edge);
  color: var(--text-2);

  code {
    @apply font-mono truncate;

    font-size: 12px;
  }
}

.mock-page__row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.mock-page__callout {
  margin: 12px;
  padding: 9px 12px;
  border-radius: 6px;
  background: var(--err-bg);
  line-height: 1.5;
}

.mock-page__callout--yaml,
.mock-page__callout--note {
  background: var(--info-bg);

  code {
    @apply font-mono;

    font-size: 12px;
  }
}

.mock-page__form {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}

.mock-page__edit {
  padding: 16px;

  .mock-page__callout {
    margin: 0 0 16px;
  }
}

.mock-page__foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 10px 14px;
  border-top: 1px solid var(--edge);

  @media (max-width: 639px) {
    .app-button {
      flex: 1;
    }

    .rules-page__spacer {
      display: none;
    }
  }
}

.mock-page__foot-note {
  width: 100%;
}
</style>
