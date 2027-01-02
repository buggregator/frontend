<script lang="ts" setup>
import type { CaughtGroup, PluginListing, ReadyPlugin } from '@/entities/plugin'
import { PluginKeepNote, ReadyPlugins } from '@/entities/plugin'
import { plainCountOf } from '@/shared/lib/formats/count-text'
import { fromNow } from '@/shared/lib/formats/date-time'
import { AppButton, IconSvg, SectionCard, StatusPanel } from '@/shared/ui'

// No plugins yet: what one is, and the caught requests to make one from.
type Props = {
  listing: PluginListing
  caught: CaughtGroup[]
  // The server has answered what it caught: none is none.
  caughtKnown: boolean
  // Of the server, not in the folder yet.
  ready: ReadyPlugin[]
  // The ready one that is being turned on.
  adding: string
  ports: boolean
}
defineProps<Props>()
const emit = defineEmits<{ port: []; add: [name: string] }>()

const EXAMPLES = 'https://github.com/buggregator/server/tree/master/examples/plugins'
</script>

<template>
  <div class="plugins-start">
    <StatusPanel
      compact
      title="No plugins yet"
      :text="`A plugin turns what a service or a tool sends into a readable card. ${ready.length ? 'Turn on a ready one, or let' : 'Let'} an AI agent write yours from a request Buggregator has caught.`"
    />

    <ReadyPlugins
      v-if="ready.length"
      :plugins="ready"
      :adding="adding"
      @add="emit('add', $event)"
    />

    <SectionCard
      v-if="caught.length"
      title="Caught JSON without a card"
      :count="caught.length"
      flush
    >
      <ul>
        <li
          v-for="group in caught"
          :key="group.place"
          class="plugins-start__row"
        >
          <code class="plugins-start__place">{{ group.place }}</code>
          <span class="plugins-start__when">{{ plainCountOf(group.count, 'request') }},
            {{ fromNow(group.last.at) }}</span>
          <AppButton
            icon="plug"
            :to="{ path: `/http-dump/${group.last.id}`, query: { make: 'card' } }"
            :aria-label="`Make a card of ${group.place}`"
          >
            Make a card
          </AppButton>
        </li>
      </ul>
    </SectionCard>
    <p
      v-else-if="caughtKnown"
      class="plugins-start__hint"
    >
      No JSON is caught yet. Point a webhook of any service at Buggregator, and its requests show up
      here.
    </p>

    <SectionCard
      v-if="ports"
      title="Not HTTP? A plugin can have a port of its own"
    >
      <div class="plugins-start__port">
        <p>
          A device, a log or a protocol of your own sends to it over TCP. The plugin makes the cards
          and can answer.
        </p>
        <AppButton
          icon="plus"
          data-test="plugin-new-port"
          @click="emit('port')"
        >
          New plugin with a port
        </AppButton>
      </div>
    </SectionCard>

    <p class="plugins-start__hint">
      Plugins are plain files in <code>{{ listing.dir }}</code>.
      <a
        v-if="!ready.length"
        :href="EXAMPLES"
        target="_blank"
        rel="noopener noreferrer"
      >Ready ones for Stripe, Grafana, GitHub Actions, syslog and Redis
        <IconSvg
          name="external"
          size="xs"
        /><span class="sr-only"> (opens in a new tab)</span></a>
    </p>
    <PluginKeepNote :listing="listing" />
  </div>
</template>

<style lang="scss" scoped>
.plugins-start {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 14px;
  width: 100%;
  max-width: 760px;
  margin: 0 auto;
  padding: 24px 16px;
}

.plugins-start__row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 12px;
  padding: 7px 14px;

  & + & {
    border-top: 1px solid var(--edge);
  }
}

.plugins-start__port {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
  font-size: 13px;

  p {
    flex: 1 1 18rem;
  }
}

.plugins-start__place {
  @apply font-mono;

  flex: 1 1 14rem;
  min-width: 0;
  font-size: 12.5px;
  overflow-wrap: anywhere;
}

.plugins-start__when,
.plugins-start__hint {
  color: var(--text-3);
  font-size: 12.5px;
}

.plugins-start__hint {
  overflow-wrap: anywhere;

  code {
    @apply font-mono;
  }

  a {
    color: var(--link);
    font-weight: 500;

    &:hover {
      text-decoration: underline;
    }
  }
}
</style>
