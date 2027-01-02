<script lang="ts" setup>
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { wordOf } from '@/shared/lib/formats/count-text'
import { formatDate, fromNow } from '@/shared/lib/formats/date-time'
import { RouteName } from '@/shared/types'
import { EventTag, type TagTone } from '@/shared/ui'
import { errorText, errorTitle } from '../../lib/error-title'
import { useOpenedErrors } from '../../lib/use-opened-errors'
import type { SentryErrorGroup } from '../../types'

// One error of the grouped list (design #12459): how often, what, how bad,
// when last. A row of a table; the orange bar marks one nobody opened yet.
type Props = { group: SentryErrorGroup }

const props = defineProps<Props>()

const TONES: Record<string, TagTone> = { fatal: 'err', error: 'err', warning: 'warn', info: 'info' }
const tone = computed(() => TONES[props.group.level])

const name = computed(() => {
  const title = errorTitle(props.group, props.group.exception_value || 'Unknown error')
  return props.group.exception_type ? (title.split(/\\+/).pop() ?? title) : title
})
const text = computed(() => {
  if (props.group.exception_type) return errorText(props.group)
  return props.group.message ? 'a message, not an exception' : 'an error without a type'
})
// The column is four characters wide: «950», «1.2K», «123K».
const count = computed(() =>
  new Intl.NumberFormat('en', { notation: 'compact' }).format(props.group.count)
)

const { isOpened } = useOpenedErrors()
// An event sent without an id cannot be opened: a plain row, not a link.
const target = computed(() =>
  props.group.sample_event_id
    ? { name: RouteName.SentryExceptionDetail, params: { id: props.group.sample_event_id } }
    : null
)
const isNew = computed(() => !!target.value && !isOpened(props.group.sample_event_id))

const time = (ts: string) => (ts ? formatDate(ts) : '')
const when = computed(() => (props.group.last_seen ? fromNow(props.group.last_seen) : ''))
const hint = computed(
  () =>
    `First ${time(props.group.first_seen)}, last ${time(props.group.last_seen)}, group ${props.group.fingerprint}`
)
</script>

<template>
  <component
    :is="target ? RouterLink : 'div'"
    :to="target ?? undefined"
    class="exc-group"
    :class="{ 'exc-group--new': isNew }"
    data-test="exception-group"
  >
    <span
      class="exc-group__count"
      :title="String(group.count)"
    >{{ count }}<span class="sr-only">{{ ` ${wordOf(group.count, 'time')}` }}</span></span>
    <span class="exc-group__what">
      <span
        class="exc-group__name"
        :title="group.exception_type || undefined"
      >{{ name }}</span>
      <span class="exc-group__text">{{ text }}</span>
    </span>
    <span class="exc-group__tags">
      <EventTag :tone="tone">{{ group.level }}</EventTag>
      <EventTag v-if="group.handled === false">not caught</EventTag>
      <span
        v-if="isNew"
        class="sr-only"
      >not opened yet</span>
    </span>
    <time
      class="exc-group__time"
      :datetime="group.last_seen"
      :title="hint"
    >{{ when }}</time>
  </component>
</template>

<style lang="scss" scoped>
// The width is the pane's: the list around is the container.
.exc-group {
  position: relative;
  display: grid;
  grid-template-columns: 40px minmax(0, 1fr) auto 104px;
  gap: 12px;
  align-items: center;
  padding: 9px 14px 9px 26px;
  color: var(--text);
  font-size: 13px;
  line-height: 1.5;

  &:is(a):hover {
    background: var(--field);
  }

  &:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: -2px;
  }
}

.exc-group--new::before {
  content: '';
  position: absolute;
  top: 9px;
  bottom: 9px;
  left: 8px;
  width: 6px;
  max-height: 34px;
  border-radius: 3px;
  background: var(--accent);
}

.exc-group__count {
  @apply font-mono;

  font-size: 15px;
  font-weight: 600;
  text-align: right;
}

.exc-group__what {
  display: grid;
  min-width: 0;
}

.exc-group__name,
.exc-group__text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.exc-group__name {
  font-weight: 600;
}

.exc-group__text {
  color: var(--text-2);
  font-size: 12.5px;
}

.exc-group__tags {
  display: flex;
  gap: 5px;
}

.exc-group__time {
  color: var(--text-3);
  font-size: 12.5px;
  text-align: right;
  white-space: nowrap;
}

@container (max-width: 700px) {
  .exc-group {
    grid-template-columns: 40px minmax(0, 1fr) auto;
    gap: 4px 10px;
    align-items: start;
    padding: 10px 10px 10px 22px;
  }

  .exc-group__tags {
    grid-column: 2;
  }

  .exc-group__time {
    grid-column: 3;
    grid-row: 2;
  }

  .exc-group__what {
    grid-column: 2 / -1;
  }

  .exc-group__text {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    white-space: normal;
    overflow-wrap: anywhere;
  }
}
</style>
