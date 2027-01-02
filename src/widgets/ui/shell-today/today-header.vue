<script lang="ts" setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useNavVariant } from '@/shared/lib/shell'
import { RouteName } from '@/shared/types'
import { AppHeader, HeaderCount } from '@/shared/ui'
import { observabilityTabOf } from '../observability-tabs'
import type { PageFrameProps } from '../page-frame'
import { todayHead } from './today-heads'

// The header of today's look: «Home / … / Title», the section's tabs, the
// actions; row 2 for the page's own tabs.
const props = defineProps<PageFrameProps>()

const route = useRoute()
const navVariant = useNavVariant()

const head = computed(() => {
  // Menu variant C: the page is a tab of the «Observability» screen (#9246).
  const inObservability =
    navVariant.value === 'c' && observabilityTabOf(route.name, route.query) !== null
  const own = todayHead(route.name)
  if (!inObservability) return own
  return own.own
    ? { ...own, group: 'Observability' }
    : { ...own, title: 'Observability', to: undefined, group: undefined }
})
const title = computed(() => head.value.title ?? props.title)
</script>

<template>
  <AppHeader
    class="today-header"
    :class="{
      'today-header--grey': head.tone === 'grey',
      'today-header--bold': head.tone === 'bold',
      'today-header--bright': head.brightSeparator,
      'today-header--long': head.long
    }"
    :keep-title="head.keep"
  >
    <h1
      v-if="head.form === 'heading'"
      class="today-header__h1"
    >
      {{ title }}
    </h1>
    <span
      v-else-if="head.form === 'title'"
      class="today-header__only"
    >{{ title }}</span>
    <template v-else>
      <RouterLink
        :to="{ name: RouteName.Home }"
        class="nav__crumb today-header__home"
      >
        Home
      </RouterLink>
      <template v-if="head.group">
        <span
          class="nav__sep"
          aria-hidden="true"
        >/</span>
        <span class="nav__crumb">{{ head.group }}</span>
      </template>
      <template
        v-for="crumb in head.title ? [] : crumbs"
        :key="crumb.label"
      >
        <span
          class="nav__sep"
          aria-hidden="true"
        >/</span>
        <RouterLink
          v-if="crumb.to"
          :to="crumb.to"
          class="nav__crumb"
        >
          {{ crumb.label }}
        </RouterLink>
        <span
          v-else
          class="nav__crumb"
        >{{ crumb.label }}</span>
      </template>
      <template v-if="head.form !== 'home'">
        <span
          class="nav__sep"
          aria-hidden="true"
        >/</span>
        <RouterLink
          v-if="head.to"
          :to="head.to"
          class="nav__crumb nav__current"
        >
          {{ title }}
        </RouterLink>
        <span
          v-else
          :class="head.form === 'id' ? 'today-header__id' : 'nav__current'"
          class="today-header__title"
          :title="titleHint"
        >{{ title }}</span>
      </template>
    </template>

    <slot name="title" />
    <HeaderCount
      v-if="count && !count.inTabs"
      :shown="count.shown"
      :total="count.total"
    />

    <template
      v-if="$slots.tabs"
      #tabs
    >
      <slot name="tabs" />
    </template>
    <template
      v-if="$slots.controls"
      #controls
    >
      <slot name="controls" />
    </template>
    <template
      v-if="toolbar"
      #toolbar
    />
  </AppHeader>
</template>

<style lang="scss" scoped>
.today-header__h1 {
  @apply text-sm font-semibold text-gray-900 dark:text-white whitespace-nowrap;
}

.today-header__only {
  @apply text-sm font-medium text-gray-800 dark:text-gray-200;
}

.today-header__id {
  @apply text-sm font-mono text-gray-500 dark:text-gray-400;
}

// Two classes: these win over the header's own (.app-header .nav__crumb).
.today-header--grey {
  & .nav__crumb.nav__crumb {
    @apply hidden sm:inline text-sm text-gray-500 dark:text-gray-400;
    @apply hover:text-gray-800 dark:hover:text-gray-200;
  }
  & .nav__sep.nav__sep {
    @apply hidden sm:inline text-gray-300 dark:text-gray-700 mx-1.5 text-sm;
  }
  & .nav__current.nav__current {
    @apply text-sm font-medium text-gray-800 dark:text-gray-200;
  }
}

.today-header--bold {
  & .nav__crumb.nav__crumb {
    @apply text-gray-500 dark:text-gray-400;
  }
  & a.nav__crumb.nav__crumb:hover {
    @apply text-gray-900 dark:text-gray-100;
  }
  & .nav__sep.nav__sep {
    @apply mx-1.5 text-gray-400 dark:text-gray-500;
  }
  & .nav__current.nav__current {
    @apply font-semibold;
  }
}

.today-header--bright .nav__sep.nav__sep.nav__sep {
  @apply text-gray-500 dark:text-gray-400;
}

// Beside the tabs of a section the long title gives way first.
.today-header--long :deep(.app-header__row:has(.app-header__tabs)) {
  .app-header__nav {
    flex: 0 999 auto;
    min-width: 220px;
  }

  // As wide as its tabs: seven of Sentry, three in menu variant C.
  .app-header__tabs {
    flex: 1 1 max-content;
  }

  @media (max-width: 767px) {
    .app-header__nav {
      min-width: 120px;
    }
  }
}

.today-header--long {
  & .today-header__title {
    @apply min-w-0 truncate;
  }

  @media (max-width: 767px) {
    & .today-header__home,
    & .today-header__home + .nav__sep {
      display: none;
    }
  }
}
</style>
