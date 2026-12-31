<script lang="ts" setup>
import { computed, ref, useTemplateRef, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { ConnectAgent, useSetupValues } from '@/widgets/ui'
import { PluginKeepNote, PluginPublishNote, pluginMark, type PluginListing } from '@/entities/plugin'
import { pluginLink } from '@/shared/lib/plugin-words'
import { AppButton, CodeSnippet, IconSvg, SectionCard, SegmentedControl } from '@/shared/ui'
import { originOf, waysToSend } from '../../lib'

// No runs yet: turn on the plugin that reads reports, then one command.
type Props = {
  listing: PluginListing
  // Plugins with an older text, which keeps no history.
  old: string[]
  // The plugin that is being turned on or renewed.
  busy: string
  error: string
}
const props = defineProps<Props>()
const emit = defineEmits<{ on: [name: string]; renew: [name: string] }>()

const REPORTS = 'reports'
const DEFAULT_PORT = 4010

const pluginOf = (name: string) => props.listing.plugins.find((p) => p.name === name)
type Step = 'on' | 'off' | 'broken' | 'old'
const stepOf = (name: string): Step => {
  const plugin = pluginOf(name)
  if (!plugin || plugin.state === 'off') return 'off'
  // Its port may be taken: over HTTP it takes nothing then either.
  if (plugin.state !== 'ok') return 'broken'
  return props.old.includes(name) ? 'old' : 'on'
}
const reports = computed(() => stepOf(REPORTS))
const listen = computed(() => pluginOf(REPORTS)?.listen)

const { host, pageHttp, values } = useSetupValues()
const ways = computed(() =>
  waysToSend({
    host: host.value,
    origin: originOf(host.value, String(values.value.http_port), !!pageHttp.value?.https),
    reportsPort: listen.value?.port ?? DEFAULT_PORT,
    isContainer: !!props.listing.container
  })
)
const how = ref('agent')
const way = computed(() => ways.value.find((w) => w.id === how.value) ?? ways.value[0])
const options = computed(() => ways.value.map(({ id, label }) => ({ value: id, label })))
// ESLint has a plugin of its own.
const other = computed(() => (way.value.plugin === REPORTS ? null : { name: way.value.plugin, step: stepOf(way.value.plugin) }))
const isWaiting = computed(() => reports.value === 'on' || other.value?.step === 'on')

// The button that was pressed is gone: the focus goes on to the next step.
const waysBox = useTemplateRef('waysBox')
watch(
  [reports, () => other.value?.step],
  () => {
    if (document.activeElement === document.body) waysBox.value?.querySelector<HTMLElement>('[aria-pressed="true"], [aria-checked="true"]')?.focus()
  },
  { flush: 'post' }
)
</script>

<template>
  <div
    class="checks-start"
    data-test="checks-start"
  >
    <h2>No runs yet</h2>
    <p>
      Buggregator can keep the results of your tests and linters. Each run comes as a card, and this
      page shows what is red, what changed since the last run and how long it took.
    </p>

    <SectionCard title="1. Turn on reports">
      <div class="checks-start__step">
        <p
          v-if="reports === 'on'"
          class="checks-start__on"
          data-test="reports-on"
        >
          <IconSvg
            name="check"
            size="xs"
          />
          {{ listen?.open ? `On, port ${listen.port} is open` : 'On' }}
        </p>
        <template v-else-if="reports === 'broken'">
          <p>The plugin reports is on, but: {{ pluginMark(pluginOf(REPORTS)!).text }}.</p>
          <div>
            <AppButton
              icon="plug"
              :to="pluginLink(REPORTS)"
            >
              See what is wrong
            </AppButton>
          </div>
        </template>
        <template v-else-if="reports === 'old'">
          <p>
            The plugin reports is on, with a text from an earlier version: it makes cards and keeps no
            history. This server has a newer one.
          </p>
          <div>
            <AppButton
              variant="primary"
              icon="refresh"
              :busy="busy === REPORTS"
              data-test="reports-renew"
              @click="emit('renew', REPORTS)"
            >
              Refresh the plugin
            </AppButton>
          </div>
        </template>
        <template v-else>
          <p>A ready plugin reads the reports of PHPUnit, PHPStan, PHP_CodeSniffer and many other tools.</p>
          <div>
            <AppButton
              variant="primary"
              icon="plug"
              :busy="busy === REPORTS"
              data-test="reports-turn-on"
              @click="emit('on', REPORTS)"
            >
              Turn on
            </AppButton>
          </div>
        </template>
        <p
          v-if="reports === 'on' && pluginOf(REPORTS)?.taken"
          class="checks-start__hint"
          data-test="reports-no-series"
        >
          Cards come from it, and this page stays empty? Then its text was changed here and names no
          series. <RouterLink :to="pluginLink(REPORTS)">
            Look at the plugin
          </RouterLink>
        </p>
        <p
          v-if="error"
          class="checks-start__error"
          role="alert"
        >
          {{ error }}
        </p>
      </div>
    </SectionCard>

    <SectionCard title="2. Send the first run">
      <div class="checks-start__step">
        <div
          ref="waysBox"
          class="checks-start__ways"
        >
          <SegmentedControl
            v-model="how"
            :options="options"
            label="How"
            test-prefix="way-"
          />
        </div>
        <div
          v-if="other && other.step !== 'on'"
          class="checks-start__other"
        >
          <p>{{ way.label }} has a ready plugin of its own.</p>
          <AppButton
            icon="plug"
            :busy="busy === other.name"
            :data-test="`${other.name}-turn-on`"
            @click="other.step === 'old' ? emit('renew', other.name) : emit('on', other.name)"
          >
            {{ other.step === 'old' ? 'Refresh it' : `Turn on ${way.label}` }}
          </AppButton>
        </div>
        <CodeSnippet
          :title="way.title"
          :code="way.code"
          :language="way.isText ? 'plaintext' : 'bash'"
          :wrap="way.isText"
        />
        <p class="checks-start__hint">
          {{ way.hint }}
        </p>
        <ConnectAgent
          v-if="way.id === 'agent'"
        />
      </div>
    </SectionCard>

    <PluginPublishNote
      v-if="listing.container && listen && way.isPort"
      :port="listen.port"
    />
    <p
      v-if="isWaiting"
      role="status"
      class="checks-start__waiting"
    >
      <span
        class="checks-start__spin"
        aria-hidden="true"
      />
      Waiting for the first run. It shows up here by itself.
    </p>
    <PluginKeepNote :listing="listing" />
  </div>
</template>

<style lang="scss" scoped>
.checks-start {
  display: flex;
  flex-direction: column;
  gap: 14px;
  max-width: 760px;
  margin: 0 auto;
  padding: 24px 16px;
  line-height: 1.5;

  > * {
    flex: none;
    max-width: 100%;
  }

  h2 {
    font-size: 19px;
    font-weight: 600;
  }
}

.checks-start__step {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
}

.checks-start__ways {
  max-width: 100%;
  overflow-x: auto;
}

.checks-start__other {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
}

.checks-start__on {
  display: flex;
  align-items: center;
  gap: 4px;
  color: var(--ok);
  font-weight: 600;
}

.checks-start__hint {
  color: var(--text-3);
  font-size: 12.5px;
  overflow-wrap: anywhere;

  a {
    color: var(--link);
    font-weight: 500;
  }
}

.checks-start__error {
  color: var(--err);
}

.checks-start__waiting {
  display: flex;
  align-items: center;
  gap: 8px;
}

.checks-start__spin {
  flex: none;
  width: 12px;
  height: 12px;
  border: 2px solid var(--line);
  border-top-color: var(--info);
  border-radius: 50%;
  animation: checks-spin 1s linear infinite;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
}

@keyframes checks-spin {
  to {
    transform: rotate(1turn);
  }
}
</style>
