<script lang="ts" setup>
import { computed } from 'vue'
import { AppButton, CheckField, HighlightText, IconSvg, SearchField, SegmentedControl } from '@/shared/ui'
import type { MethodPicker, VisibleGroup } from '../../lib/use-method-picker'
import MockBadge from '../mock-badge/mock-badge.vue'
import MockPath from '../mock-path/mock-path.vue'

// The methods of a spec by group, with a tick on each that becomes a rule.
// Only the open groups are drawn: GitHub has 1,300 methods.
type Props = { picker: MethodPicker; name: string }
const props = defineProps<Props>()

const views = computed(() => [
  { value: 'all' as const, label: 'All', count: props.picker.operations.length },
  { value: 'ticked' as const, label: 'Ticked', count: props.picker.ticked.size }
])

const isWhole = (g: VisibleGroup) => g.visible.every((op) => props.picker.ticked.has(op.operation))
const isPart = (g: VisibleGroup) => !isWhole(g) && g.visible.some((op) => props.picker.ticked.has(op.operation))
const tickGroup = (g: VisibleGroup, on: boolean) => props.picker.tick(g.visible.map((op) => op.operation), on)

// Esc clears the search first; the next one closes the panel.
const onEsc = (e: KeyboardEvent) => props.picker.query && e.preventDefault()
</script>

<template>
  <div class="mock-method-list">
    <div class="mock-method-list__tools">
      <SearchField
        :model-value="picker.query"
        class="mock-method-list__search"
        label="Find a method"
        placeholder="Find a method: refund, /customers…"
        :shortcut="false"
        @update:model-value="picker.search"
        @keydown.esc.capture="onEsc"
      />
      <SegmentedControl
        :model-value="picker.shown"
        :options="views"
        label="Show"
        test-prefix="mock-methods-"
        @update:model-value="picker.show"
      />
    </div>

    <p class="mock-method-list__hint">
      <template v-if="picker.usual.length">
        <template v-if="picker.isUsual">
          Ticked for you: {{ picker.usual.length === 1 ? 'the one method' : `the ${picker.usual.length} methods` }}
          an integration usually calls.
        </template>
        <button
          v-else
          type="button"
          class="mock-method-list__link"
          @click="picker.tickUsual"
        >
          Back to the usual {{ picker.usual.length }}
        </button>
      </template>
      <button
        v-if="picker.ticked.size"
        type="button"
        class="mock-method-list__link"
        @click="picker.clear"
      >
        Clear all
      </button>
      <button
        v-else
        type="button"
        class="mock-method-list__link"
        @click="picker.tickAll"
      >
        Tick all {{ picker.operations.length.toLocaleString('en-US') }}
      </button>
    </p>

    <div
      v-if="picker.visibleGroups.length"
      class="mock-method-list__groups"
    >
      <section
        v-for="g in picker.visibleGroups"
        :key="g.name"
        class="mock-method-list__group"
      >
        <div class="mock-method-list__head">
          <CheckField
            :label="picker.query ? `All found in ${g.name}` : `All of ${g.name}`"
            hide-label
            :model-value="isWhole(g)"
            :half="isPart(g)"
            @update:model-value="tickGroup(g, $event)"
          />
          <button
            type="button"
            class="mock-method-list__name"
            :aria-expanded="g.isOpen"
            @click="picker.toggleGroup(g)"
          >
            {{ g.name }}
            <IconSvg
              :name="g.isOpen ? 'chevron-down' : 'chevron-right'"
              size="xs"
            />
          </button>
          <span
            class="mock-method-list__count"
            :class="{ 'mock-method-list__count--on': g.ticked }"
          >{{ g.ticked ? `${g.ticked} of ${g.operations.length}` : g.operations.length }}</span>
        </div>
        <div
          v-if="g.isOpen"
          class="mock-method-list__rows"
        >
          <CheckField
            v-for="op in g.visible"
            :key="op.operation"
            class="mock-method-list__row"
            :label="op.operation"
            :model-value="picker.ticked.has(op.operation)"
            @update:model-value="picker.tick([op.operation], $event)"
          >
            <MockBadge
              class="mock-method-list__method"
              :method="op.method"
            />
            <span class="mock-method-list__what">
              <span
                v-if="picker.query"
                class="mock-method-list__path"
              ><HighlightText
                :text="op.path"
                :query="picker.query"
              /></span>
              <MockPath
                v-else
                :path="op.path"
              />
              <span class="mock-method-list__summary">
                <HighlightText
                  :text="op.summary || op.name"
                  :query="picker.query"
                />
                <template v-if="op.deprecated"> (deprecated)</template>
              </span>
            </span>
          </CheckField>
        </div>
      </section>
    </div>

    <div
      v-else
      class="mock-method-list__none"
      role="status"
    >
      <template v-if="picker.query">
        No method of {{ name }} has “{{ picker.query }}” in its path or name.
        <AppButton @click="picker.search('')">
          Clear search
        </AppButton>
      </template>
      <template v-else>
        Nothing is ticked yet.
        <AppButton @click="picker.show('all')">
          Show all methods
        </AppButton>
      </template>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.mock-method-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.mock-method-list__tools {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.mock-method-list__search {
  flex: 1 1 200px;
}

.mock-method-list__hint {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  color: var(--text-3);
  font-size: 12.5px;
}

.mock-method-list__link {
  color: var(--link);
  font-weight: 500;

  &:hover {
    text-decoration: underline;
  }
}

.mock-method-list__link:focus-visible,
.mock-method-list__name:focus-visible {
  outline: 2px solid var(--focus);
  outline-offset: 2px;
  border-radius: 6px;
}

.mock-method-list__groups {
  border-radius: var(--card-r);
  background: var(--card);
  box-shadow: inset 0 0 0 1px var(--edge);
}

.mock-method-list__group + .mock-method-list__group,
.mock-method-list__row + .mock-method-list__row {
  border-top: 1px solid var(--edge);
}

.mock-method-list__head {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 42px;
  padding: 0 12px;
}

.mock-method-list__name {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 6px;
  min-width: 0;
  min-height: 40px;
  color: var(--text);
  font-size: 13px;
  font-weight: 600;
  text-align: left;
}

.mock-method-list__count {
  color: var(--text-3);
  font-size: 12.5px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.mock-method-list__count--on {
  color: var(--on-chosen);
  font-weight: 600;
}

.mock-method-list__rows {
  border-top: 1px solid var(--edge);
  background: var(--page);
}

.mock-method-list__group:last-child .mock-method-list__rows {
  border-radius: 0 0 var(--card-r) var(--card-r);
}

.mock-method-list__row {
  display: flex;
  min-height: 40px;
  padding: 5px 12px;
  // The input lies over the row: the outline of its box must not be cut.
  isolation: isolate;

  &:hover {
    background: var(--field);
  }

  @media (max-width: 639px) {
    min-height: 48px;
  }
}

.mock-method-list__method {
  width: 52px;
}

.mock-method-list__what {
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 0 12px;
  min-width: 0;
}

.mock-method-list__path {
  @apply font-mono;

  min-width: 0;
  color: var(--text);
  font-size: 12px;
  overflow-wrap: anywhere;
}

.mock-method-list__summary {
  color: var(--text-3);
  font-size: 12.5px;
}

.mock-method-list__none {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 11px 12px;
  border-radius: var(--card-r);
  background: var(--field);
  color: var(--text);
  font-size: 13px;
}
</style>
