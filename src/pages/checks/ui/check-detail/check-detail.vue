<script lang="ts" setup>
import { computed, ref, toRef } from 'vue'
import { RouterLink } from 'vue-router'
import { eventLink } from '@/shared/lib/event-link'
import { countOf } from '@/shared/lib/formats/count-text'
import { fromNow } from '@/shared/lib/formats/date-time'
import { EventTypes } from '@/shared/types'
import { AppButton, AppDialog, CopyButton, EventTag, IconSvg, SectionCard, SegmentedControl, StatusPanel, type IconName } from '@/shared/ui'
import {
  askToMakeGreen,
  capital,
  changeLine,
  chartNames,
  chartTitle,
  checkName,
  failuresCount,
  failuresOf,
  greenLine,
  longResult,
  MOST_RUNS,
  numberOf,
  runFacts,
  runTone,
  useCheckRuns,
  useRunCard,
  whenText
} from '../../lib'
import type { Check, RunTone } from '../../types'
import RunChart from '../run-chart/run-chart.vue'
import RunState from '../run-state/run-state.vue'
import RunTable from '../run-table/run-table.vue'

// One check: is it green now, what changed, what failed; then its history.
type Props = {
  check: Check
  // Of the list: a new answer asks for the older runs again.
  version: number
  now: Date
  remove: () => Promise<void>
}
const props = defineProps<Props>()

const SPANS = [{ value: 30, label: 'Last 30' }, { value: 100, label: 'Last 100' }]
const span = ref(30)
const isAllShown = ref(false)
const wanted = computed(() => (isAllShown.value ? MOST_RUNS : span.value))
const { runs, error, retry } = useCheckRuns(toRef(props, 'check'), wanted, toRef(props, 'version'))

const last = computed(() => runs.value[0])
const name = computed(() => checkName(props.check))
const fullName = computed(() => [name.value.group, name.value.name].filter(Boolean).join(': '))
const tone = computed(() => runTone(last.value))
const ICONS: Record<RunTone, IconName> = { bad: 'error', warn: 'alert', ok: 'check', none: 'dot' }
const facts = computed(() => runFacts(last.value, runs.value[1]))
const story = computed(() =>
  [changeLine(runs.value), greenLine(runs.value, runs.value.length >= props.check.runs, props.now)].filter(Boolean).join(' ')
)
const cardOf = (event: string) => eventLink({ type: EventTypes.Plugin, uuid: event })

// ---- what failed: only while its card is there -----------------------------
const SHOWN = 10
const isWrong = computed(() => tone.value === 'bad' || tone.value === 'warn')
const { card } = useRunCard(computed(() => (isWrong.value ? last.value : undefined)))
const failures = computed(() => (card.value ? failuresOf(card.value) : []))
const failuresTotal = computed(() => failuresCount(last.value, failures.value))
const failuresTitle = computed(() => (numberOf(last.value, 'failed') === undefined ? 'What it found' : 'What failed'))
const prompt = computed(() =>
  askToMakeGreen({
    name: fullName.value,
    result: longResult(last.value),
    failures: failures.value,
    total: failuresTotal.value,
    event: last.value.stored ? last.value.event : undefined
  })
)

// ---- the history -----------------------------------------------------------
const charted = computed(() => runs.value.slice(0, span.value).reverse())
const charts = computed(() => chartNames(last.value).map((key) => ({ key, title: chartTitle(key, last.value) })))
const pickedEvent = ref('')
const picked = computed(() => charted.value.find((run) => run.event === pickedEvent.value))

// ---- delete ----------------------------------------------------------------
const dialog = ref<InstanceType<typeof AppDialog> | null>(null)
const isRemoving = ref(false)
const removeError = ref('')
const askRemove = (e: Event) => {
  removeError.value = ''
  dialog.value?.open(e)
}
const removeNow = async () => {
  isRemoving.value = true
  try {
    await props.remove()
    dialog.value?.close()
  } catch (e) {
    removeError.value = e instanceof Error ? e.message : 'Request failed'
  }
  isRemoving.value = false
}
</script>

<template>
  <div class="check-detail">
    <div class="check-detail__head">
      <h2 class="check-detail__name">
        {{ name.name }}
      </h2>
      <EventTag
        v-if="name.group"
        wrap
      >
        {{ name.group }}
      </EventTag>
      <span
        :key="+now"
        class="check-detail__when"
      >{{ fromNow(last.at) }}</span>
      <div class="check-detail__actions">
        <CopyButton
          v-if="tone === 'bad'"
          icon="agent"
          label="Copy for your AI agent"
          hint="What failed, in words, for your agent to fix"
          :text="prompt"
        />
        <AppButton
          v-if="last.stored"
          icon="plug"
          :to="cardOf(last.event)"
          data-test="check-card"
        >
          Open the card
        </AppButton>
        <AppButton
          icon="trash-bin"
          icon-only
          variant="danger"
          label="Delete the history"
          data-test="check-delete"
          @click="askRemove"
        />
      </div>
    </div>

    <div
      class="check-detail__verdict"
      :class="`check-detail__verdict--${tone}`"
    >
      <IconSvg
        :name="ICONS[tone]"
        class="check-detail__icon"
      />
      <div>
        <h3
          class="check-detail__result"
          data-test="check-result"
        >
          {{ longResult(last) }}
        </h3>
        <p v-if="story">
          {{ story }}
        </p>
      </div>
    </div>

    <dl
      v-if="facts.length"
      class="check-detail__facts"
    >
      <div
        v-for="fact in facts"
        :key="fact.name"
        class="check-detail__fact"
      >
        <dt>{{ fact.label }}</dt>
        <dd class="check-detail__value">
          {{ fact.value }}
        </dd>
        <dd class="check-detail__change">
          {{ fact.change }}
        </dd>
      </div>
    </dl>

    <SectionCard
      v-if="failures.length"
      :title="failuresTitle"
      :count="failuresTotal"
      flush
      data-test="check-failures"
    >
      <ul>
        <li
          v-for="(failure, i) in failures.slice(0, SHOWN)"
          :key="i"
          class="check-detail__failure"
        >
          <b>{{ failure.name }}</b>
          <p v-if="failure.text">
            {{ failure.text }}
          </p>
        </li>
      </ul>
      <p
        v-if="failuresTotal > SHOWN"
        class="check-detail__failure"
      >
        <RouterLink
          class="check-detail__link"
          :to="cardOf(last.event)"
        >
          {{ failuresTotal > failures.length ? `The card has ${failures.length} of them` : `${failures.length - SHOWN} more on the card` }}
        </RouterLink>
      </p>
    </SectionCard>
    <p
      v-else-if="isWrong && !last.stored"
      class="check-detail__hint"
      data-test="check-card-gone"
    >
      The card of this run was cleared, and what failed was only on it. The numbers stay here.
    </p>

    <SectionCard
      v-if="runs.length < 2"
      title="History"
    >
      <p class="check-detail__hint">
        One run so far. The charts start with the second one.
      </p>
    </SectionCard>
    <template v-else>
      <div class="check-detail__head">
        <h3 class="check-detail__title">
          History
        </h3>
        <SegmentedControl
          v-if="check.runs > SPANS[0].value"
          v-model="span"
          class="check-detail__span"
          :options="SPANS"
          label="How many runs"
          test-prefix="span-"
        />
      </div>
      <StatusPanel
        v-if="error"
        compact
        tone="error"
        title="Could not load the earlier runs"
        :text="error"
        action-label="Try again"
        @action="retry"
      />
      <div
        v-if="charts.length"
        class="check-detail__charts"
      >
        <SectionCard
          v-for="chart in charts"
          :key="chart.key"
          :title="chart.title"
        >
          <RunChart
            :runs="charted"
            :name="chart.key"
            :title="chart.title"
            :picked="picked?.event ?? last.event"
            :now="now"
            @pick="pickedEvent = $event"
          />
        </SectionCard>
      </div>
      <div
        role="status"
        class="check-detail__status"
      >
        <div
          v-if="picked"
          class="check-detail__picked"
          data-test="check-picked"
        >
          <b>{{ capital(whenText(picked.at, now)) }}</b>
          <RunState :run="picked" />
          <span>{{ longResult(picked) }}</span>
          <RouterLink
            v-if="picked.stored"
            class="check-detail__link"
            :to="cardOf(picked.event)"
          >
            Open the card
          </RouterLink>
          <span
            v-else
            class="check-detail__hint"
          >Card cleared. Its numbers stay in the history.</span>
          <button
            type="button"
            class="check-detail__link"
            data-test="check-unpick"
            @click="pickedEvent = ''"
          >
            Back to the last run
          </button>
        </div>
      </div>
    </template>

    <RunTable
      v-model:open="isAllShown"
      :runs="isAllShown ? runs : charted.slice().reverse()"
      :total="check.runs"
      :picked="picked?.event ?? ''"
      :now="now"
    />

    <AppDialog
      ref="dialog"
      :title="`Delete the history of ${fullName}?`"
      width="sm"
    >
      <p>The numbers of {{ countOf(check.runs, 'run') }} go for good. The cards that are still kept stay.</p>
      <p
        v-if="removeError"
        role="alert"
        class="check-detail__error"
      >
        {{ removeError }}
      </p>
      <template #footer>
        <AppButton
          size="form"
          @click="dialog?.close()"
        >
          Keep it
        </AppButton>
        <AppButton
          size="form"
          variant="danger-fill"
          icon="trash-bin"
          :busy="isRemoving"
          data-test="check-delete-yes"
          @click="removeNow"
        >
          Delete
        </AppButton>
      </template>
    </AppDialog>
  </div>
</template>

<style lang="scss" scoped>
.check-detail {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
  line-height: 1.5;

  > * {
    flex: none;
    max-width: 100%;
  }
}

.check-detail__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 10px;
}

.check-detail__name {
  min-width: 0;
  font-size: 16px;
  font-weight: 600;
  overflow-wrap: anywhere;
}

.check-detail__title {
  font-size: 13px;
  font-weight: 600;
}

.check-detail__when,
.check-detail__hint {
  color: var(--text-3);
  font-size: 12.5px;
}

.check-detail__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-left: auto;

  @media (max-width: 639px) {
    width: 100%;
    margin-left: 0;
  }
}

.check-detail__span {
  margin-left: auto;
}

.check-detail__verdict {
  display: flex;
  gap: 10px;
  align-items: flex-start;

  p {
    color: var(--text-2);
  }
}

.check-detail__icon {
  flex: none;
  width: 22px;
  height: 22px;
  margin-top: 3px;
  color: var(--text-2);
}

.check-detail__verdict--bad .check-detail__icon {
  color: var(--err);
}

.check-detail__verdict--warn .check-detail__icon {
  color: var(--warn);
}

.check-detail__verdict--ok .check-detail__icon {
  color: var(--ok);
}

.check-detail__result {
  font-size: 19px;
  font-weight: 600;
  line-height: 1.4;
  overflow-wrap: anywhere;
}

.check-detail__facts {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
  gap: 8px;
}

.check-detail__fact {
  padding: 9px 14px;
  border: 1px solid var(--edge);
  border-radius: var(--card-r);
  background: var(--card);

  dt {
    color: var(--text-3);
    font-size: 12px;
  }
}

.check-detail__value {
  font-size: 17px;
  font-weight: 600;
}

.check-detail__change {
  color: var(--text-2);
  font-size: 12.5px;
}

.check-detail__failure {
  padding: 9px 14px;

  & + & {
    border-top: 1px solid var(--edge);
  }

  b,
  p {
    @apply font-mono;

    display: block;
    font-size: 12.5px;
    line-height: 19px;
    overflow-wrap: anywhere;
  }

  b {
    font-weight: 600;
  }

  p {
    color: var(--text-2);
  }
}

.check-detail__charts {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(320px, 100%), 1fr));
  gap: 12px;
}

.check-detail__status:empty {
  display: none;
}

.check-detail__picked {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 12px;
  padding: 8px 14px;
  border: 1px solid var(--edge);
  border-radius: var(--card-r);
  background: var(--card);
}

.check-detail__link {
  color: var(--link);
  font-weight: 500;

  &:hover {
    text-decoration: underline;
  }

  &:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: 2px;
    border-radius: 2px;
  }

  @media (max-width: 639px) {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
  }
}

.check-detail__error {
  color: var(--err);
}
</style>
