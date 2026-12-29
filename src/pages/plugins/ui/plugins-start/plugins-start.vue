<script lang="ts" setup>
import type { CaughtGroup, PluginListing, ReadyPlugin } from '@/entities/plugin'
import { PluginKeepNote, ReadyPlugins } from '@/entities/plugin'
import { fromNow } from '@/shared/lib/formats/date-time'
import { AppButton, IconSvg, SectionCard, StatusPanel } from '@/shared/ui'

// No plugins yet: what one is, and the caught requests to make one from.
defineProps<{ listing: PluginListing; caught: CaughtGroup[]; ready: ReadyPlugin[]; adding: string }>()
const emit = defineEmits<{ add: [name: string] }>()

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
          <span class="plugins-start__when">{{ group.count === 1 ? '1 request' : `${group.count} requests` }},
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
      v-else
      class="plugins-start__hint"
    >
      No JSON is caught yet. Point a webhook of any service at Buggregator, and its requests show up here.
    </p>

    <p class="plugins-start__hint">
      Plugins are plain files in <code>{{ listing.dir }}</code>.
      <a
        v-if="!ready.length"
        :href="EXAMPLES"
        target="_blank"
        rel="noopener noreferrer"
      >Ready ones for Stripe, Grafana and GitHub Actions <IconSvg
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
