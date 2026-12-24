<script lang="ts" setup>
import { computed } from 'vue'
import { SectionCard } from '@/shared/ui'
import { formatMs } from '../../lib/request-timeline'
import { timeByOperation, timeByService } from '../../lib/trace-graph/trace-graph'
import type { SentrySpan } from '../../types'

// «Where the time went» (#6533 A): own time by service and by operation. An
// operation is a button that opens its span: the keyboard way into the graph.

const props = defineProps<{ spans: SentrySpan[] }>()
const emit = defineEmits<{ 'show-in-waterfall': [spanId: string] }>()

const services = computed(() => timeByService(props.spans))
const operations = computed(() => timeByOperation(props.spans))
// One service is on every row the same.
const hasServices = computed(() => services.value.length > 1)
</script>

<template>
  <SectionCard title="Where the time went">
    <template #tags>
      <span class="trace-time__about">own time, without the calls inside</span>
    </template>
    <div class="trace-time">
      <div class="trace-time__columns">
        <section>
          <h4 class="trace-time__head">
            By service
          </h4>
          <div
            v-for="(row, i) in services"
            :key="row.name"
            class="trace-time__row"
            data-test="time-service"
          >
            <span
              class="trace-time__name"
              :title="`${row.name}, ${row.percent}% of the time`"
            >{{ row.name }}</span>
            <span class="trace-time__track"><span
              class="trace-time__bar"
              :class="{ 'trace-time__bar--most': !i }"
              :style="{ width: `${row.percent}%` }"
            /></span>
            <span class="trace-time__num">{{ formatMs(row.ms) }}</span>
          </div>
        </section>
        <section>
          <h4 class="trace-time__head">
            By operation
          </h4>
          <button
            v-for="(op, i) in operations"
            :key="op.spanId"
            type="button"
            class="trace-time__row trace-time__row--button"
            :title="`${op.name}, ${op.service}: show in waterfall`"
            data-test="time-operation"
            @click="emit('show-in-waterfall', op.spanId)"
          >
            <span class="trace-time__operation">
              <span class="trace-time__name">{{ op.name }}</span>
              <span
                v-if="hasServices"
                class="trace-time__service"
              >{{ op.service }}</span>
            </span>
            <span class="trace-time__track"><span
              class="trace-time__bar"
              :class="{ 'trace-time__bar--most': !i }"
              :style="{ width: `${op.percent}%` }"
            /></span>
            <span class="trace-time__num">{{ formatMs(op.ms) }}</span>
          </button>
        </section>
      </div>
    </div>
  </SectionCard>
</template>

<style lang="scss" scoped>
.trace-time {
  container-type: inline-size;
}

.trace-time__about {
  color: var(--text-3);
  font-size: 12px;
}

.trace-time__columns {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
  gap: 12px 32px;
}

.trace-time__head {
  color: var(--text-3);
  font-size: 12px;
  font-weight: 500;
}

.trace-time__row {
  @apply font-mono;

  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) 64px;
  gap: 0 12px;
  align-items: center;
  width: 100%;
  min-height: 28px;
  font-size: 12px;
  text-align: left;
}

.trace-time__row--button {
  grid-template-columns: minmax(0, 2fr) minmax(0, 1fr) 64px;
  border-radius: 4px;

  &:hover {
    background: var(--field);
  }

  &:focus-visible {
    outline: 2px solid var(--focus);
  }
}

// Whose operation it is stands whole while it can, the name is cut first.
.trace-time__operation {
  display: flex;
  gap: 8px;
  min-width: 0;
}

.trace-time__service {
  flex: none;
  max-width: 45%;
  color: var(--text-3);
}

.trace-time__name,
.trace-time__service {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.trace-time__bar {
  display: block;
  min-width: 2px;
  height: 7px;
  border-radius: 2px;
  background: rgb(var(--blue-500));
}

.trace-time__bar--most {
  background: var(--accent);
}

.trace-time__num {
  text-align: right;
  white-space: nowrap;
}

@container (max-width: 700px) {
  .trace-time__columns {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
