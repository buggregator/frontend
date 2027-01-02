<script lang="ts" setup>
import { useTitle } from '@vueuse/core'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { PageFrame } from '@/widgets/ui'
import {
  caughtGroups,
  PluginKeepNote,
  PluginPortDialog,
  PluginRow,
  PluginSectionTabs,
  ReadyPlugins,
  usePlugins,
  useReadyPlugins,
  withoutPlugin,
  type PluginFile,
  type PluginPayload
} from '@/entities/plugin'
import { useKindList } from '@/shared/lib/use-events'
import { useEventsStore } from '@/shared/stores'
import { EventTypes } from '@/shared/types'
import { AppButton, PageSide, SegmentedControl, SkeletonLoader, StatusPanel } from '@/shared/ui'
import PluginDetail from '../plugin-detail/plugin-detail.vue'
import PluginsStart from '../plugins-start/plugins-start.vue'

// The files behind the cards (design A of #14283): the plugins on the left, the
// one that is picked on the right, as on the pages of rules.
useTitle('Plugins | Buggregator')

const route = useRoute()
const router = useRouter()

const { listing, plugins, state, load, refresh, turn, addReady, remove } = usePlugins()
onMounted(load)
const { ready } = useReadyPlugins(
  plugins,
  () => state.value === 'ready' && !!listing.value?.enabled
)

const { items: cards } = useKindList(() => EventTypes.Plugin)
const store = useEventsStore()
const caught = computed(() => caughtGroups(store.eventsOf(EventTypes.HttpDump)))

// ---- the picked one, in the address ----------------------------------------
const asked = computed(() => (typeof route.query.plugin === 'string' ? route.query.plugin : ''))
// Nothing asked for: the first one, and it stays when a new file comes before it.
const first = ref('')
watch(
  plugins,
  (list) => {
    if (!list.some((p) => p.name === first.value)) first.value = list[0]?.name ?? ''
  },
  { flush: 'sync' }
)
const current = computed(() => plugins.value.find((p) => p.name === (asked.value || first.value)))
const ownCards = computed(() =>
  cards.value.filter((e) => (e.payload as PluginPayload)?.plugin === current.value?.name)
)
// < 1024 px: one pane at a time
const pane = ref<'rules' | 'right'>(asked.value ? 'right' : 'rules')
watch(asked, (name) => name && (pane.value = 'right'))
const PANES = computed(() => [
  { value: 'rules' as const, label: 'Plugins', count: plugins.value.length },
  { value: 'right' as const, label: current.value?.name ?? 'Plugin' }
])
const open = (name: string) => {
  pane.value = 'right'
  if (name !== asked.value) return router.replace({ query: { ...route.query, plugin: name } })
}

// «Make it work» of a message sends here: its plugin opens in «Edit» on it, once.
const tryOn = computed(() => (typeof route.query.try === 'string' ? route.query.try : ''))
const dropTry = () => router.replace({ query: { ...route.query, try: undefined } })

// ---- a new one with a port -------------------------------------------------
// Servers before plugin ports do not say whether they run in a container.
const hasPorts = computed(() => listing.value?.container !== undefined)
const portDialog = ref<{ open: (event?: Event) => void } | null>(null)
const isPortWanted = ref(false)
const newPort = () => {
  if (isPortWanted.value) portDialog.value?.open()
  isPortWanted.value = true
}

// ---- actions ---------------------------------------------------------------
const actionError = ref('')
const act = async (what: () => Promise<unknown>) => {
  actionError.value = ''
  try {
    await what()
  } catch (e) {
    actionError.value = e instanceof Error ? e.message : 'Request failed'
    refresh()
  }
}
// Turned on, it opens on the right with what to do next; the focus goes there too.
const detail = ref<{ focus: () => void } | null>(null)
const adding = ref('')
let isLeft = false
onBeforeUnmount(() => (isLeft = true))
const add = async (name: string) => {
  adding.value = name
  await act(async () => {
    const added = await addReady(name)
    if (isLeft) return
    await open(added.name)
    await nextTick()
    detail.value?.focus()
  })
  adding.value = ''
}
const removeCurrent = (plugin: PluginFile) => {
  const { name } = plugin
  if (!window.confirm(`Delete the plugin ${name}? ${withoutPlugin(plugin)}`)) return
  return act(async () => {
    await remove(name)
    pane.value = 'rules'
    await router.replace({ query: { ...route.query, plugin: undefined } })
  })
}
</script>

<template>
  <PageFrame
    title="Plugins"
    heading="Plugins"
  >
    <template #tabs>
      <PluginSectionTabs
        current="plugins"
        :cards="cards.length"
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

      <StatusPanel
        v-if="state === 'unsupported'"
        title="This server has no plugins"
        text="Plugins came with a newer Buggregator server. Update the server to use them."
        data-test="plugins-unsupported"
      />
      <StatusPanel
        v-else-if="state === 'error'"
        tone="error"
        title="Could not load the plugins"
        text="Buggregator did not answer. Your plugins go on working."
        action-label="Try again"
        data-test="plugins-error"
        @action="load"
      />
      <StatusPanel
        v-else-if="listing && !listing.enabled"
        title="Plugins are off"
        text="A plugin turns JSON of any service into a readable card. Buggregator was started with PLUGINS_ENABLED=false (plugins.enabled in buggregator.yaml): start it without that setting."
        data-test="plugins-off"
      />
      <StatusPanel
        v-else-if="listing?.error"
        tone="error"
        title="Cannot read the plugins folder"
        :text="`No plugin works now. Check that ${listing.dir} exists and that Buggregator may read it.`"
        action-label="Try again"
        data-test="plugins-folder-error"
        @action="load"
      >
        <code class="plugins-page__reason">{{ listing.error }}</code>
      </StatusPanel>
      <div
        v-else-if="state === 'ready' && listing && !plugins.length"
        class="rules-page__scroll"
        data-test="plugins-empty"
      >
        <PluginsStart
          :listing="listing"
          :caught="caught"
          :caught-known="store.feedAnswer(EventTypes.HttpDump) === 'ready'"
          :ready="ready"
          :adding="adding"
          :ports="hasPorts"
          @add="add"
          @port="newPort"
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
              class="rules-page__left"
              aria-labelledby="plugins-title"
              :aria-busy="state === 'loading'"
            >
              <div class="rules-page__ph">
                <h2 id="plugins-title">
                  Plugins <span class="rules-page__count">{{ plugins.length }}</span>
                </h2>
                <span class="rules-page__muted">the first that takes a request makes the card</span>
                <AppButton
                  v-if="hasPorts"
                  class="plugins-page__new"
                  icon="plus"
                  title="For a program that does not send HTTP"
                  data-test="plugin-new-port"
                  @click="newPort"
                >
                  New with a port
                </AppButton>
              </div>
              <div class="rules-page__scroll">
                <SkeletonLoader
                  v-if="state === 'loading'"
                  variant="card"
                  :rows="4"
                  aria-label="Loading plugins"
                />
                <template v-else>
                  <PluginRow
                    v-for="plugin in plugins"
                    :key="plugin.name"
                    :plugin="plugin"
                    :selected="plugin.name === current?.name"
                    @open="open(plugin.name)"
                    @toggle="act(() => turn(plugin.name, plugin.state === 'off'))"
                  />
                  <ReadyPlugins
                    v-if="ready.length"
                    class="plugins-page__ready"
                    :plugins="ready"
                    :adding="adding"
                    @add="add"
                  />
                </template>
              </div>
            </section>
          </PageSide>

          <section
            class="rules-page__right"
            aria-label="The plugin"
          >
            <div class="rules-page__scroll">
              <div class="rules-page__stage">
                <PluginKeepNote :listing="listing" />
                <PluginDetail
                  v-if="current && listing"
                  :key="current.name"
                  ref="detail"
                  :plugin="current"
                  :dir="listing.dir"
                  :cards="ownCards"
                  :container="!!listing.container"
                  :try-on="tryOn"
                  @tried="dropTry"
                  @toggle="(isOn) => act(() => turn(current!.name, isOn))"
                  @remove="removeCurrent(current)"
                  @changed="refresh"
                />
                <StatusPanel
                  v-else-if="state === 'ready'"
                  compact
                  :title="`There is no plugin «${asked}»`"
                  text="It was deleted or has another name now. Pick one from the list."
                  data-test="plugin-gone"
                />
              </div>
            </div>
          </section>
        </div>
      </template>

      <PluginPortDialog
        v-if="isPortWanted"
        ref="portDialog"
        :present="plugins"
        @saved="refresh"
      />
    </div>
  </PageFrame>
</template>

<style lang="scss" scoped>
@use 'src/shared/ui/rule-kit/rule-kit' as *;
@use 'src/shared/ui/rule-kit/rule-page' as *;

.plugins-page__ready {
  margin: 14px 12px;
}

.plugins-page__new {
  margin-left: auto;
}

.plugins-page__reason {
  @apply font-mono;

  color: var(--err);
  font-size: 12.5px;
  overflow-wrap: anywhere;
}
</style>
