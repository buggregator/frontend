<script lang="ts" setup>
import { storeToRefs } from 'pinia'
import { computed, defineAsyncComponent, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  ChannelPanel,
  EventFeed,
  FeedControls,
  PageFrame,
  dumpSourceOptions,
  useEmptyHome
} from '@/widgets/ui'
import { HttpSectionTabs } from '@/entities/http-dump'
import { PluginSectionTabs } from '@/entities/plugin'
import { SmtpSectionTabs, useSmtpFeedStatus } from '@/entities/smtp'
import { ALL_EVENT_TYPES, PAGES_SETTINGS, typePageLink } from '@/shared/constants'
import { useNavVariant } from '@/shared/lib/shell'
import { useEvents } from '@/shared/lib/use-events'
import { useEventsStore, useSettingsStore } from '@/shared/stores'
import {
  EventTypes,
  RouteName,
  type EventType,
  type PageEventTypes,
  type ServerEvent
} from '@/shared/types'
import type { BarFilter, FilterState } from '@/shared/ui/fields/filter-bar'
import { useQueryFilters } from '@/shared/ui/fields/filter-bar/use-query-filters'

// Its own chunk: the first load does not grow with it.
const FeedBar = defineAsyncComponent(() => import('@/widgets/ui/feed-bar').then((m) => m.FeedBar))

const route = useRoute()

const isFavorites = computed(() => route.name === RouteName.Favorites)

const paramsType = computed(() => (route.params?.type || undefined) as PageEventTypes | undefined)

const title = computed(() => {
  if (isFavorites.value) return 'Favorites'
  return paramsType?.value ? PAGES_SETTINGS[paramsType.value]?.title : ''
})

const type = computed(() => (paramsType.value as EventTypes) || ALL_EVENT_TYPES)

// SMTP (#531, design A): Inbox | Rules tabs and All · Accepted · Rejected.
const isSmtp = computed(() => type.value === EventTypes.Smtp && !isFavorites.value)
// HTTP dumps: Requests | Proxy rules tabs, on a server that has the rules.
const isHttpDump = computed(() => type.value === EventTypes.HttpDump && !isFavorites.value)
const { events, getItemsCount } = useEvents()
const eventsStore = useEventsStore()
const httpDumps = computed(() => getItemsCount.value(EventTypes.HttpDump))
const smtpStatus = useSmtpFeedStatus(computed(() => eventsStore.eventsOf(EventTypes.Smtp)))
const smtpStatusValue = smtpStatus.status

// The page's own filters, in the address: ?type=sentry&type=monolog on All
// events, ?status=rejected on SMTP.
const { values, setValues } = useQueryFilters(['type', 'status'])
const isAll = computed(() => !paramsType.value && !isFavorites.value)
watch(
  () => (isSmtp.value ? values.value.status[0] : undefined),
  (s) => (smtpStatusValue.value = s === 'accepted' || s === 'rejected' ? s : 'all'),
  { immediate: true }
)
const typeTitle = (t: string) => PAGES_SETTINGS[t as EventTypes]?.title ?? t
// Dumps: Ray · VarDumper, each its own page (menu variant B, #9246).
const router = useRouter()
const { availableEvents } = storeToRefs(useSettingsStore())
const navVariant = useNavVariant()
const dumpSource = computed<BarFilter[]>(() => {
  const isDumps = navVariant.value === 'b' && !isFavorites.value
  const options = isDumps
    ? dumpSourceOptions(type.value, availableEvents.value, (t) => getItemsCount.value(t))
    : []
  if (!options.length) return []
  return [
    {
      id: 'dump',
      label: 'Source',
      kind: 'source',
      required: true,
      value: [type.value],
      options,
      testPrefix: 'dump-source-'
    }
  ]
})
const ownFilters = computed<BarFilter[]>(() => {
  if (isSmtp.value) {
    return [
      {
        id: 'status',
        label: 'Mails',
        kind: 'source',
        value: smtpStatusValue.value === 'all' ? [] : [smtpStatusValue.value],
        allCount: smtpStatus.options.value[0].count,
        options: smtpStatus.options.value.filter((o) => o.value !== 'all'),
        testPrefix: 'smtp-status-'
      }
    ]
  }
  if (!isAll.value) return dumpSource.value
  // No counts: the server does not count the types.
  const present = [...new Set(events.items.value.map((e) => e.type))].sort()
  return [
    {
      id: 'type',
      label: 'Type',
      kind: 'multi',
      value: values.value.type,
      options: present.map((value) => ({ value, label: typeTitle(value) }))
    }
  ]
})
const setOwn = (
  changed: Record<string, FilterState>,
  written: (done: Promise<unknown>) => void = () => {}
) => {
  if (changed.dump) return written(router.push(typePageLink(changed.dump.value[0] as EventType)))
  written(setValues(Object.fromEntries(Object.entries(changed).map(([id, s]) => [id, s.value]))))
}

const feedFilter = computed(() => {
  if (isSmtp.value) return smtpStatus.filter.value
  const types = isAll.value ? values.value.type : []
  return types.length ? (e: ServerEvent<unknown>) => types.includes(e.type) : undefined
})
const feedFilterEmpty = computed(() => {
  if (!feedFilter.value) return undefined
  if (!isSmtp.value) {
    return { title: 'No events of these types', action: 'Show every type' }
  }
  return {
    title: smtpStatusValue.value === 'rejected' ? 'No rejected mails' : 'No accepted mails',
    text: 'Mails an SMTP rule answered are marked in the feed.',
    action: 'Show all mails'
  }
})

// The section's own tabs: SMTP and HTTP dumps have rules beside the events.
const sectionTabs = computed(() => {
  if (isSmtp.value) {
    return {
      is: SmtpSectionTabs,
      props: { current: 'inbox' as const, mails: smtpStatus.options.value[0].count }
    }
  }
  if (type.value === EventTypes.Plugin && !isFavorites.value) {
    return {
      is: PluginSectionTabs,
      props: { current: 'cards' as const, cards: getItemsCount.value(EventTypes.Plugin) }
    }
  }
  return isHttpDump.value
    ? { is: HttpSectionTabs, props: { current: 'requests' as const, requests: httpDumps.value } }
    : null
})

// Home of a project with no events: the channel panel, no header (#6012).
const isHome = computed(() => route.name === RouteName.Home)
const { show: showChannels, openList } = useEmptyHome(isHome)

const count = ref({ shown: 0, total: 0 })
</script>

<template>
  <PageFrame
    class="events-list-page"
    :title="title || 'All events'"
    :heading="showChannels ? '' : undefined"
    :headless="showChannels"
    :count="count.total ? count : null"
  >
    <template
      v-if="sectionTabs"
      #tabs
    >
      <component
        :is="sectionTabs.is"
        v-bind="sectionTabs.props"
        class="events-list-page__header-tabs"
      />
    </template>
    <template #controls>
      <FeedControls
        :type="type"
        :title="title"
      />
    </template>

    <ChannelPanel
      v-if="showChannels"
      @open-list="openList"
    />
    <!-- A bar per page: its undo is not for the next one. -->
    <FeedBar
      v-if="!showChannels"
      :key="isFavorites ? 'favorites' : type"
      :own="ownFilters"
      @own="setOwn"
    />
    <!-- Phones: the header has no room left for them beside the search. -->
    <component
      :is="sectionTabs.is"
      v-if="sectionTabs"
      v-bind="sectionTabs.props"
      class="events-list-page__phone-tabs"
    />
    <EventFeed
      v-if="!showChannels"
      class="events-list-page__feed"
      :type="type"
      :title="title"
      :favorites-only="isFavorites"
      :filter="feedFilter"
      :filter-empty="feedFilterEmpty"
      @count="(shown, total) => (count = { shown, total })"
      @clear-filter="setValues({ type: [], status: [] })"
    />
  </PageFrame>
</template>

<style lang="scss" scoped>
.events-list-page {
  display: block;
}

// Only the cards scroll: the feed takes the height the rows above it leave.
.events-list-page__feed {
  min-height: 16rem;
}

.events-list-page__header-tabs {
  @apply max-sm:hidden;
}

.events-list-page__phone-tabs {
  @apply m-3 sm:hidden;
}
</style>
