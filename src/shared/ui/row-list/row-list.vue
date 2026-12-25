<script lang="ts" setup>
import { usePane } from '../../lib/shell'
import { EventRow } from '../event-row'
import { EventTag } from '../event-tag'
import type { ListRow } from './types'

// A list beside what is opened from it (look Desk, design #12460): the same
// rows as in the stream, for things that are no feed events.
type Props = {
  rows: ListRow[]
  label: string
}

defineProps<Props>()
const pane = usePane()
</script>

<template>
  <ul
    class="row-list"
    :aria-label="label"
  >
    <li
      v-for="row in rows"
      :key="row.id"
    >
      <EventRow
        :type="row.type"
        :summary="row.summary"
        :to="row.to"
        :time="row.time"
        :time-hint="row.timeHint"
        :hot="row.hot"
        :count="row.count"
        :selected="pane?.openId.value === row.id"
      >
        <template
          v-if="row.tag"
          #tag
        >
          <EventTag
            class="row-list__tag"
            :tone="row.tag.tone"
            :title="row.tag.hint"
          >
            {{ row.tag.text }}
          </EventTag>
        </template>
        <template
          v-if="row.bar"
          #under
        >
          <span
            class="row-list__track"
            aria-hidden="true"
          ><span
            class="row-list__bar"
            :class="{ 'row-list__bar--err': row.bar.tone === 'err' }"
            :style="{ width: `${Math.max(1, row.bar.share)}%` }"
          /></span>
        </template>
      </EventRow>
    </li>
  </ul>
</template>

<style lang="scss" scoped>
.row-list {
  flex: none;
  padding: 0 4px 8px 8px;
}

.row-list__tag {
  flex: none;
  max-width: 45%;
}

.row-list__track {
  display: block;
  height: 4px;
  margin: 5px 0 3px;
  border-radius: 2px;
  background: var(--field);
}

.row-list__bar {
  display: block;
  height: 100%;
  border-radius: 2px;
  background: rgb(var(--blue-500));
}

.row-list__bar--err {
  background: var(--err);
}
</style>
