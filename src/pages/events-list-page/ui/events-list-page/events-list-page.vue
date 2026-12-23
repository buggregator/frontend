<script lang="ts" setup>
import { computed, defineAsyncComponent, watch } from 'vue'
import { useRoute } from 'vue-router'
import {
  ChannelPanel,
  DumpSourceSwitch,
  KindCards,
  KindCountsRow,
  PageHeader,
  LayoutPreviewEvents,
  LayoutBase,
  LayoutSidebar,
  useEmptyHome
} from '@/widgets/ui'
import { HttpSectionTabs } from '@/entities/http-dump'
import { SmtpSectionTabs, useSmtpFeedStatus } from '@/entities/smtp'
import { ALL_EVENT_TYPES, PAGES_SETTINGS } from '@/shared/constants'
import { useEvents } from '@/shared/lib/use-events'
import { EventTypes, RouteName, type PageEventTypes, type ServerEvent } from '@/shared/types'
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
const { events } = useEvents()
const httpDumps = computed(
  () => events.items.value.filter((e) => e.type === EventTypes.HttpDump).length
)
const smtpStatus = useSmtpFeedStatus(events.items)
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
  if (!isAll.value) return []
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
) => written(setValues(Object.fromEntries(Object.entries(changed).map(([id, s]) => [id, s.value]))))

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
  return isHttpDump.value
    ? { is: HttpSectionTabs, props: { current: 'requests' as const, requests: httpDumps.value } }
    : null
})

// Home of a project with no events: the channel panel, no header (#6012).
const isHome = computed(() => route.name === RouteName.Home)
const { show: showChannels, openList } = useEmptyHome(isHome)
</script>

<template>
  <LayoutBase class="events-list-page" :heading="showChannels ? '' : title || 'All events'">
    <template #sidebar>
      <LayoutSidebar />
    </template>

    <template v-if="!showChannels" #header>
      <PageHeader :type="type" :title="title" :favorites-only="isFavorites" has-bar>
        <template v-if="sectionTabs" #tabs>
          <component
            :is="sectionTabs.is"
            v-bind="sectionTabs.props"
            class="events-list-page__header-tabs"
          />
        </template>
      </PageHeader>
    </template>

    <ChannelPanel v-if="showChannels" @open-list="openList" />
    <!-- A bar per page: its undo is not for the next one. -->
    <FeedBar
      v-if="!showChannels"
      :key="isFavorites ? 'favorites' : type"
      :type="type"
      :own="ownFilters"
      @own="setOwn"
    >
      <!-- Dumps: Ray · VarDumper, menu variant B (#9246). -->
      <template #lead>
        <DumpSourceSwitch v-if="!isFavorites && !isSmtp" :type="type" />
      </template>
    </FeedBar>
    <!-- Errors · Traces · Logs on Home, menu variant A (#9245). -->
    <KindCountsRow v-if="isHome && !showChannels" />
    <!-- A card per data kind on Home, menu variant B (#9246). -->
    <KindCards v-if="isHome && !showChannels" />
    <!-- Phones: the header has no room left for them beside the search. -->
    <component
      :is="sectionTabs.is"
      v-if="sectionTabs"
      v-bind="sectionTabs.props"
      class="events-list-page__phone-tabs"
    />
    <LayoutPreviewEvents
      v-if="!showChannels"
      class="events-list-page__feed"
      :type="type"
      :title="title"
      :favorites-only="isFavorites"
      :filter="feedFilter"
      :filter-empty="feedFilterEmpty"
      @clear-filter="setValues({ type: [], status: [] })"
    />
  </LayoutBase>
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
