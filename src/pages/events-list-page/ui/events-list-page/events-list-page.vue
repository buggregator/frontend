<script lang="ts" setup>
import { computed } from 'vue'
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
import { EventTypes, RouteName, type PageEventTypes } from '@/shared/types'
import { SegmentedControl } from '@/shared/ui'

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
const smtpFilter = computed(() => (isSmtp.value ? smtpStatus.filter.value : undefined))
const smtpFilterEmpty = computed(() =>
  smtpFilter.value
    ? {
        title: smtpStatusValue.value === 'rejected' ? 'No rejected mails' : 'No accepted mails',
        text: 'Mails an SMTP rule answered are marked in the feed.',
        action: 'Show all mails'
      }
    : undefined
)

// Home of a project with no events: the channel panel, no header (#6012).
const isHome = computed(() => route.name === RouteName.Home)
const { show: showChannels, openList } = useEmptyHome(isHome)
</script>

<template>
  <LayoutBase
    class="events-list-page"
    :heading="showChannels ? '' : title || 'All events'"
  >
    <template #sidebar>
      <LayoutSidebar />
    </template>

    <template
      v-if="!showChannels"
      #header
    >
      <PageHeader
        :type="type"
        :title="title"
        :favorites-only="isFavorites"
      >
        <template
          v-if="isSmtp"
          #tabs
        >
          <SmtpSectionTabs
            current="inbox"
            :mails="smtpStatus.options.value[0].count"
          />
        </template>
        <template
          v-else-if="isHttpDump"
          #tabs
        >
          <HttpSectionTabs
            current="requests"
            :requests="httpDumps"
          />
        </template>
        <template #toolbar-lead>
          <SegmentedControl
            v-if="isSmtp"
            v-model="smtpStatusValue"
            :options="smtpStatus.options.value"
            label="Mails"
            size="sm"
            test-prefix="smtp-status-"
          />
          <!-- Dumps: Ray · VarDumper, menu variant B (#9246). -->
          <DumpSourceSwitch
            v-else-if="!isFavorites"
            :type="type"
          />
        </template>
      </PageHeader>
    </template>

    <ChannelPanel
      v-if="showChannels"
      @open-list="openList"
    />
    <!-- Errors · Traces · Logs on Home, menu variant A (#9245). -->
    <KindCountsRow v-if="isHome && !showChannels" />
    <!-- A card per data kind on Home, menu variant B (#9246). -->
    <KindCards v-if="isHome && !showChannels" />
    <LayoutPreviewEvents
      v-if="!showChannels"
      :type="type"
      :title="title"
      :favorites-only="isFavorites"
      :filter="smtpFilter"
      :filter-empty="smtpFilterEmpty"
      @clear-filter="smtpStatusValue = 'all'"
    />
  </LayoutBase>
</template>

<style lang="scss" scoped>
.events-list-page {
  display: block;
}
</style>
