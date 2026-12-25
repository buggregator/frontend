<script lang="ts" setup>
import { computed } from 'vue'
import { IconSvg } from '@/shared/ui'
import { menuEntry, type MenuEntryId, type useMenu } from '../menu'
import { calmName } from './calm-layout'

// One entry of the menu. `short`: the narrow column of the event types.
const props = defineProps<{
  id: MenuEntryId
  menu: ReturnType<typeof useMenu>
  short?: boolean
  // The grey number of everything that arrived (Settings › Event counts).
  counted?: boolean
  dot?: string
}>()

const entry = computed(() => menuEntry(props.id))
const name = computed(() => calmName(props.id))
const total = computed(() => props.menu.total(props.id))
const fresh = computed(() => props.menu.fresh(props.id))
const active = computed(() => props.menu.isActive(props.id))
const cap = (n: number) => (n > 999 ? '999+' : String(n))

// Orange: an error nobody has looked at yet.
const isHot = computed(() => props.id === 'errors' && fresh.value > 0)
const badge = computed(() => (props.counted && total.value ? cap(total.value) : ''))
// Beside the total, never instead of it: «131» that turns into «1» reads as
// 130 events lost. Where only one has room the total stays, in blue.
const news = computed(() => {
  if (!props.short || !fresh.value) return ''
  return `+${Math.min(fresh.value, 99)}`
})
const label = computed(() =>
  [
    name.value.name,
    fresh.value ? `${fresh.value} new` : '',
    total.value ? `${total.value} in all` : '',
    props.short && total.value === 0 ? 'nothing yet' : '',
    props.dot
  ]
    .filter(Boolean)
    .join(', ')
)
</script>

<template>
  <RouterLink
    :to="entry.to"
    class="calm-item"
    :class="{
      'calm-item--on': active,
      'calm-item--none': short && total === 0,
      'calm-item--hot': isHot
    }"
    :title="label"
    :aria-label="label"
    :aria-current="active ? 'page' : undefined"
    :data-test="`calm-${id}`"
  >
    <span class="calm-item__icon">
      <IconSvg :name="entry.icon" />
      <span
        v-if="dot"
        class="calm-item__dot"
      />
    </span>
    <span class="calm-item__word">{{ short ? name.short : name.name }}</span>
    <!-- One line: the news that have no room beside the total drop out of it. -->
    <span
      v-if="badge || news"
      class="calm-item__counts"
      :class="{ 'calm-item__counts--new': news }"
    >
      <span
        v-if="badge"
        class="calm-item__count"
      >{{ badge }}</span>
      <span
        v-if="news"
        class="calm-item__count"
      >{{ news }}</span>
    </span>
  </RouterLink>
</template>
