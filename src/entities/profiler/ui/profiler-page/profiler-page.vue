<script lang="ts" setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { formatDate } from '@/shared/lib/formats/date-time'
import { RouteName, type NormalizedEvent } from '@/shared/types'
import { AppButton, EventNote, EventTag, EventView, FactLine } from '@/shared/ui'
import { profileFacts, profileTitle } from '../../lib/profile-facts'
import { profileNote, profileTraits, provideProfileTraits } from '../../lib/profile-traits'
import { useProfilerCompare } from '../../lib/use-profiler-compare'
import type { Profiler } from '../../types'
import { useProfilerSections } from './use-profiler-sections'

type Props = {
  event: NormalizedEvent<Profiler>
}

const props = defineProps<Props>()

const payload = computed(() => props.event.payload)
// #421: what the profile measures and where it came from; its views show
// only what was measured.
const traits = computed(() => profileTraits(payload.value))
provideProfileTraits(traits)
const note = computed(() => profileNote(traits.value, payload.value))
const traceId = computed(() => payload.value.trace_id)
const sections = useProfilerSections(() => props.event)

const tags = computed(() => props.event.labels.map((label) => (typeof label === 'string' ? label : 'text' in label ? label.text : label.value)))
const time = computed(() => (props.event.date ? formatDate(props.event.date) : ''))

const router = useRouter()
const { compareBase, compareTarget, pickOther } = useProfilerCompare()
// The other one is picked in the list; picked already on a card, this is it.
const compare = () => {
  if (compareBase.value && compareBase.value !== props.event.id && !compareTarget.value) {
    compareTarget.value = props.event.id
    router.push({ name: RouteName.ProfilerCompare })
    return
  }
  pickOther(props.event.id)
  router.push({ name: RouteName.EventList, params: { type: props.event.type } })
}
</script>

<template>
  <EventView
    :type="event.type"
    :title="profileTitle(payload)"
    :sections="sections"
  >
    <template
      v-if="note || traceId"
      #note
    >
      <EventNote
        class="profiler-page__note"
        data-test="profile-note"
      >
        <template v-if="note">
          <b>{{ note.lead }}</b><template
            v-for="detail in note.details"
            :key="detail"
          >
            · {{ detail }}
          </template>
        </template>
        <RouterLink
          v-if="traceId"
          :to="{ name: RouteName.SentryTraceDetail, params: { traceId } }"
          class="profiler-page__trace"
        >
          Open trace
        </RouterLink>
      </EventNote>
    </template>

    <template #facts>
      <EventTag
        v-for="tag in tags"
        :key="tag"
      >
        {{ tag }}
      </EventTag>
      <FactLine
        class="profiler-page__facts"
        :facts="profileFacts(payload)"
      />
      <time
        v-if="time"
        class="profiler-page__time"
      >{{ time }}</time>
    </template>

    <template #actions>
      <AppButton
        icon="layers"
        data-test="profiler-page-compare"
        @click="compare"
      >
        Compare with another
      </AppButton>
    </template>
  </EventView>
</template>

<style lang="scss" scoped>
.profiler-page__note {
  margin-bottom: 16px;
}

.profiler-page__trace {
  margin-left: 8px;
  color: var(--link);
  font-weight: 500;

  &:hover {
    text-decoration: underline;
  }
}

.profiler-page__facts {
  margin: 0 8px;
}

.profiler-page__time {
  color: var(--text-3);
  font-size: 12.5px;
  font-variant-numeric: tabular-nums;
}
</style>
