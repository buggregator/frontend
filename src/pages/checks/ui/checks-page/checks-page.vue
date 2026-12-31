<script lang="ts" setup>
import { useNow, useTitle } from '@vueuse/core'
import { computed, nextTick, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { PageFrame } from '@/widgets/ui'
import { usePlugins } from '@/entities/plugin'
import { eventLink } from '@/shared/lib/event-link'
import { useEventsStore } from '@/shared/stores'
import { EventTypes } from '@/shared/types'
import { AppButton, EventNote, PageSide, SegmentedControl, SkeletonLoader, StatusPanel } from '@/shared/ui'
import { checkGroups, checkId, checkName, isRed, useChecks, useOldPlugins, whenText } from '../../lib'
import CheckDetail from '../check-detail/check-detail.vue'
import CheckRow from '../check-row/check-row.vue'
import ChecksStart from '../checks-start/checks-start.vue'

// The runs of tests and linters (design A of #14329): the checks on the left,
// the one that is picked on the right, as on the pages of rules.
useTitle('Checks | Buggregator')

const route = useRoute()
const router = useRouter()
const store = useEventsStore()
const now = useNow({ interval: 30_000 })

const { checks, state: checksState, version, load: loadChecks, remove } = useChecks()
const { listing, plugins, state: pluginsState, load: loadPlugins, turn, addReady, renew } = usePlugins()
loadPlugins()
const { old } = useOldPlugins(plugins)

const load = () => Promise.all([loadChecks(), loadPlugins()])
// The empty page speaks of the plugins: it waits for them.
const view = computed(() => {
  if (checksState.value !== 'ready') return checksState.value
  if (checks.value.length) return 'list'
  if (pluginsState.value !== 'ready') return pluginsState.value
  return listing.value?.enabled ? 'start' : 'off'
})

const projectName = (key: string) => store.projectChoices.find((p) => p.key === key)?.name ?? key
const groups = computed(() => checkGroups(checks.value, projectName))
const red = computed(() => checks.value.filter((c) => isRed(c.last[0])).length)

// ---- the picked one, in the address ----------------------------------------
const asked = computed(() => (typeof route.query.check === 'string' ? route.query.check : ''))
// Nothing asked for: the first of the list, and it stays when others get newer runs.
const first = ref('')
watch(
  groups,
  (list) => {
    if (!checks.value.some((c) => checkId(c) === first.value)) first.value = list[0] ? checkId(list[0].checks[0]) : ''
  },
  { immediate: true, flush: 'sync' }
)
const current = computed(() => checks.value.find((c) => checkId(c) === (asked.value || first.value)))
// < 1024 px: one pane at a time
const pane = ref<'rules' | 'right'>(asked.value ? 'right' : 'rules')
watch(asked, (id) => id && (pane.value = 'right'))
const PANES = computed(() => [
  { value: 'rules' as const, label: 'All checks', count: checks.value.length },
  { value: 'right' as const, label: current.value ? checkName(current.value).name : 'Check' }
])
const left = ref<HTMLElement | null>(null)
const right = ref<HTMLElement | null>(null)
const open = async (id: string) => {
  const isHidden = right.value?.offsetParent === null
  pane.value = 'right'
  if (id !== asked.value) await router.replace({ query: { ...route.query, check: id } })
  await nextTick()
  // The row that was pressed is gone on a phone: the focus goes along.
  if (isHidden) right.value?.focus()
}
const removeCurrent = async () => {
  if (!current.value) return
  await remove(current.value)
  pane.value = 'rules'
  await router.replace({ query: { ...route.query, check: undefined } })
  await nextTick()
  // The button that was pressed is gone with its check.
  left.value?.querySelector<HTMLElement>('[aria-current]')?.focus()
}

// ---- a report that could not be read is no run -------------------------------
const unread = computed(() => {
  const plugin = plugins.value.find((p) => p.name === current.value?.plugin)
  const error = plugin?.last_error
  // The error is of the plugin, no check is named: any newer run of it will do.
  const newest = Math.max(...checks.value.filter((c) => c.plugin === plugin?.name).map((c) => c.last[0].at))
  if (!error || Date.parse(error.at) < newest) return null
  return {
    when: whenText(Date.parse(error.at), now.value),
    to: error.event ? eventLink({ type: error.via === 'port' ? EventTypes.Plugin : EventTypes.HttpDump, uuid: error.event }) : null
  }
})

// ---- plugins ---------------------------------------------------------------
const busy = ref('')
const actionError = ref('')
const act = async (name: string, what: () => Promise<unknown>) => {
  busy.value = name
  actionError.value = ''
  try {
    await what()
  } catch (e) {
    actionError.value = e instanceof Error ? e.message : 'Request failed'
  }
  busy.value = ''
}
const turnOn = (name: string) =>
  act(name, () => (plugins.value.some((p) => p.name === name) ? turn(name, true) : addReady(name)))
const renewOne = (name: string) => act(name, () => renew(name))
</script>

<template>
  <PageFrame
    title="Checks"
    heading="Checks"
  >
    <div class="rules-page">
      <StatusPanel
        v-if="view === 'unsupported'"
        title="This server keeps no runs"
        text="The history of tests and linters came with a newer Buggregator server. Update the server to use it."
        data-test="checks-unsupported"
      />
      <StatusPanel
        v-else-if="view === 'error'"
        tone="error"
        title="Could not load the runs"
        text="Buggregator did not answer. The history is not lost."
        action-label="Try again"
        data-test="checks-error"
        @action="load"
      />
      <StatusPanel
        v-else-if="view === 'off'"
        title="Plugins are off"
        text="The reports of tests and linters are read by a plugin. Buggregator was started with PLUGINS_ENABLED=false (plugins.enabled in buggregator.yaml): start it without that setting."
        data-test="checks-off"
      />
      <div
        v-else-if="view === 'start' && listing"
        class="rules-page__scroll"
      >
        <ChecksStart
          :listing="listing"
          :old="old"
          :busy="busy"
          :error="actionError"
          @on="turnOn"
          @renew="renewOne"
        />
      </div>

      <template v-else>
        <div class="rules-page__seg">
          <SegmentedControl
            v-model="pane"
            :options="PANES"
            label="Pane"
            block
          />
        </div>
        <div
          class="rules-page__panes"
          :data-show="pane"
        >
          <PageSide>
            <section
              ref="left"
              class="rules-page__left"
              aria-labelledby="checks-title"
              :aria-busy="view === 'loading'"
            >
              <div class="rules-page__ph">
                <h2 id="checks-title">
                  Checks <span class="rules-page__count">{{ checks.length }}</span>
                </h2>
                <span
                  v-if="view === 'list'"
                  class="rules-page__muted"
                >{{ red ? `${red} red, ${checks.length - red} not` : 'none is red' }}</span>
              </div>
              <div class="rules-page__scroll">
                <SkeletonLoader
                  v-if="view === 'loading'"
                  variant="card"
                  :rows="4"
                  aria-label="Loading the runs"
                />
                <template
                  v-for="group in groups"
                  :key="group.id"
                >
                  <h3
                    v-if="group.title"
                    class="checks-page__group"
                  >
                    {{ group.title }}
                  </h3>
                  <CheckRow
                    v-for="check in group.checks"
                    :key="checkId(check)"
                    :check="check"
                    :selected="check === current"
                    :now="now"
                    @open="open(checkId(check))"
                  />
                </template>
              </div>
            </section>
          </PageSide>

          <section
            ref="right"
            class="rules-page__right"
            aria-label="The check"
            tabindex="-1"
          >
            <div class="rules-page__scroll">
              <div class="rules-page__stage">
                <EventNote
                  v-for="name in old"
                  :key="name"
                  tone="warn"
                  data-test="checks-old-plugin"
                >
                  <b>The plugin {{ name }} has a text from an earlier version: its cards make no history.</b>
                  This server has a newer one.
                  <div class="checks-page__note-action">
                    <AppButton
                      icon="refresh"
                      :busy="busy === name"
                      @click="renewOne(name)"
                    >
                      Refresh the plugin
                    </AppButton>
                  </div>
                </EventNote>
                <p
                  v-if="actionError"
                  class="rule-callout"
                  role="alert"
                >
                  {{ actionError }}
                </p>
                <EventNote
                  v-if="unread"
                  tone="warn"
                  data-test="checks-unread"
                >
                  <b>A report could not be read, {{ unread.when }}.</b> It is not in the numbers below.
                  Send it again, or look at what came.
                  <RouterLink
                    v-if="unread.to"
                    :to="unread.to"
                  >
                    Open what came
                  </RouterLink>
                </EventNote>
                <CheckDetail
                  v-if="current"
                  :key="checkId(current)"
                  :check="current"
                  :version="version"
                  :now="now"
                  :remove="removeCurrent"
                />
                <StatusPanel
                  v-else-if="view === 'list'"
                  compact
                  title="This check is not here"
                  text="Its history was deleted, or it belongs to another project. Pick one from the list."
                  data-test="check-gone"
                />
                <SkeletonLoader
                  v-else
                  variant="card"
                  :rows="3"
                />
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

.rules-page__right:focus {
  outline: none;
}

.checks-page__group {
  padding: 10px 14px 4px;
  color: var(--text-3);
  font-size: 12px;
  font-weight: 500;
  overflow-wrap: anywhere;
}

.checks-page__note-action {
  margin-top: 8px;
}
</style>
