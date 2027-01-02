<script lang="ts" setup>
import { computed, reactive } from 'vue'
import { plainCountOf } from '@/shared/lib/formats/count-text'
import { useIdeLink } from '@/shared/lib/helpers/use-ide-link'
import { AppButton, EditorLink, IconSvg } from '@/shared/ui'
import { isHeavy } from '../../lib/longest-wait'
import { formatMemoryDelta, formatSeconds } from '../../lib/trace-format'
import { shortPath } from '../../lib/trace-path'
import type { TraceTreeState } from '../../lib/use-trace-tree'
import type { XdebugTraceNode } from '../../types'

type Props = {
  tree: TraceTreeState
  parent: number // offset of the caller, ROOT for the top level
  duration?: number // of the whole trace, s
  depth?: number // how far the names are moved to the right
}

const props = withDefaults(defineProps<Props>(), { duration: 0, depth: 0 })

// A deep call keeps room for its name: the step gets no wider past this.
const MAX_STEPS = 16
const indent = computed(() => ({ '--indent': Math.min(props.depth, MAX_STEPS) }))

const { buildLink } = useIdeLink()

// Calls whose arguments and return value are shown.
const detailsOpen = reactive(new Set<number>())
const toggleDetails = (offset: number) => {
  if (detailsOpen.has(offset)) detailsOpen.delete(offset)
  else detailsOpen.add(offset)
}

const hasDetails = (node: XdebugTraceNode) => (node.args?.length ?? 0) > 0 || node.return !== undefined

const label = (node: XdebugTraceNode) => (props.tree.isExpanded(node.offset) ? 'Collapse' : 'Expand') + ` ${node.func}`
</script>

<template>
  <ul
    class="trace-level"
    :style="indent"
  >
    <li
      v-for="node in tree.childrenOf(parent)"
      :key="node.offset"
      class="trace-level__item"
    >
      <div
        class="trace-row"
        :class="{ 'trace-row--hit': tree.highlighted.value === node.offset, 'trace-row--heavy': isHeavy(node, duration) }"
        :data-offset="node.offset"
        tabindex="-1"
      >
        <div class="trace-row__call">
          <button
            v-if="node.children > 0"
            type="button"
            class="trace-row__toggle"
            :aria-expanded="tree.isExpanded(node.offset)"
            :aria-label="label(node)"
            :title="plainCountOf(node.children, 'direct call')"
            @click="tree.toggle(node)"
          >
            <IconSvg
              class="trace-row__chevron"
              :class="{ 'trace-row__chevron--open': tree.isExpanded(node.offset) }"
              name="chevron-right"
              size="xs"
            />
          </button>
          <span
            v-else
            class="trace-row__toggle trace-row__toggle--leaf"
            aria-hidden="true"
          />

          <span
            class="trace-row__func"
            :class="{ 'trace-row__func--internal': !node.user }"
          >{{ node.func }}</span>
          <span
            v-if="node.include"
            class="trace-row__include"
            :title="node.include"
          >{{ shortPath(node.include) }}</span>
          <span
            v-if="node.children > 0"
            class="trace-row__count"
          >{{ node.children }}</span>
          <span
            v-if="!node.done"
            class="trace-row__open"
            title="The trace ends before this call returned"
          >no exit</span>
          <button
            v-if="hasDetails(node)"
            type="button"
            class="trace-row__details-btn"
            :aria-expanded="detailsOpen.has(node.offset)"
            @click="toggleDetails(node.offset)"
          >
            args{{ node.args?.length ? ` (${node.args.length})` : '' }}
          </button>
        </div>

        <EditorLink
          v-if="buildLink(node.file, node.line)"
          class="trace-row__file"
          :href="buildLink(node.file, node.line) as string"
          :title="`${node.file}:${node.line}`"
        >{{ shortPath(node.file) }}:{{ node.line }}</EditorLink>
        <span
          v-else
          class="trace-row__file"
          :title="`${node.file}:${node.line}`"
        >{{ shortPath(node.file) }}:{{ node.line }}</span>
        <span class="trace-row__num"><span class="trace-row__label">with children </span>{{ formatSeconds(node.incl) }}</span>
        <span
          class="trace-row__num trace-row__num--quiet"
          :class="{ 'trace-row__num--heavy': isHeavy({ level: node.level, incl: node.self }, duration) }"
        ><span class="trace-row__label">own </span>{{ formatSeconds(node.self) }}</span>
        <span class="trace-row__num trace-row__num--quiet"><span class="trace-row__label">memory </span>{{ formatMemoryDelta(node.memory) }}</span>
      </div>

      <dl
        v-if="detailsOpen.has(node.offset)"
        class="trace-row__details"
      >
        <template
          v-for="(arg, i) in node.args ?? []"
          :key="i"
        >
          <dt>${{ i + 1 }}</dt>
          <dd>{{ arg }}</dd>
        </template>
        <template v-if="node.return !== undefined">
          <dt>return</dt>
          <dd>{{ node.return }}</dd>
        </template>
      </dl>

      <TraceTreeLevel
        v-if="tree.isExpanded(node.offset)"
        :tree="tree"
        :parent="node.offset"
        :duration="duration"
        :depth="depth + 1"
      />
    </li>

    <li
      v-if="tree.isLoading(parent)"
      class="trace-level__state"
      role="status"
    >
      Loading calls…
    </li>
    <li
      v-else-if="tree.errorOf(parent)"
      class="trace-level__state trace-level__state--error"
      role="alert"
    >
      Could not load calls: {{ tree.errorOf(parent) }}
      <AppButton
        @click="tree.retry(parent)"
      >
        Retry
      </AppButton>
    </li>
    <li
      v-else-if="tree.hasMore(parent)"
      class="trace-level__state"
    >
      <AppButton
        @click="tree.loadMore(parent)"
      >
        Show more calls
      </AppButton>
    </li>
  </ul>
</template>

<style lang="scss" scoped>
.trace-level {
  --step: min(14px, 1.1cqi);

  font-size: 12.5px;
}

.trace-row {
  display: grid;
  grid-template-columns: minmax(0, 1.7fr) minmax(0, 1fr) 96px 78px 78px;
  gap: 0 12px;
  align-items: center;
  min-height: 29px;
  padding: 3px 14px;
  border-top: 1px solid var(--edge);
  scroll-margin: 6rem;

  &:hover {
    background: var(--field);

    .trace-row__label,
    .trace-row__count,
    .trace-row__include,
    span.trace-row__file {
      color: var(--text-2);
    }
  }

  &:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: -2px;
  }
}

.trace-row--hit,
.trace-row--hit:hover {
  background: var(--chosen);

  .trace-row__label,
  .trace-row__count,
  .trace-row__include,
  span.trace-row__file {
    color: var(--text-2);
  }

  .trace-row__num--heavy {
    color: var(--text);
  }
}

.trace-row__call {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 6px;
  min-width: 0;
  padding-left: calc(var(--indent) * var(--step));
}

.trace-row__toggle {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  border-radius: 4px;
  color: var(--text-3);

  &:focus-visible {
    outline: 2px solid var(--focus);
  }
}

button.trace-row__toggle:hover {
  background: var(--field-hover);
  color: var(--text);
}

.trace-row__chevron {
  transition: transform 0.15s;
}

.trace-row__chevron--open {
  transform: rotate(90deg);
}

.trace-row__func {
  @apply font-mono;

  // Keeps a readable width: what does not fit beside it goes under it.
  flex: 1 1 16ch;
  min-width: 0;
  max-width: max-content;
  color: var(--text);
  font-size: 12px;
  font-variant-ligatures: none;
  overflow-wrap: anywhere;
}

.trace-row__func--internal {
  color: var(--text-2);
}

.trace-row--heavy .trace-row__func {
  color: var(--text);
  font-weight: 600;
}

.trace-row__include,
.trace-row__count,
.trace-row__open,
.trace-row__details-btn,
.trace-row__file {
  @apply font-mono;

  font-size: 11.5px;
}

.trace-row__include,
.trace-row__count {
  color: var(--text-3);
  overflow-wrap: anywhere;
}

.trace-row__open {
  flex: none;
  padding: 0 5px;
  border-radius: 4px;
  background: var(--warn-bg);
  color: var(--warn);
}

.trace-row__details-btn {
  flex: none;
  color: var(--link);

  &:hover {
    text-decoration: underline;
  }
}

.trace-row__file {
  min-width: 0;
  overflow: hidden;
  color: var(--text-3);
  text-overflow: ellipsis;
  white-space: nowrap;
}

a.trace-row__file {
  color: var(--link);

  &:hover {
    text-decoration: underline;
  }
}

.trace-row__num {
  @apply font-mono;

  color: var(--text);
  font-size: 12px;
  text-align: right;
  white-space: nowrap;
}

.trace-row__num--quiet {
  color: var(--text-2);
}

.trace-row__num--heavy {
  color: var(--accent-text);
}

// The columns have no names for a screen reader, and in a narrow pane for nobody.
.trace-row__label {
  position: absolute;
  overflow: hidden;
  width: 1px;
  height: 1px;
  clip-path: inset(50%);
}

.trace-row__details {
  @apply font-mono;

  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  gap: 2px 12px;
  padding: 8px 14px 8px calc(var(--indent) * var(--step) + 40px);
  border-top: 1px solid var(--edge);
  background: var(--page);
  color: var(--text-2);
  font-size: 12px;

  dt {
    color: var(--text-3);
  }

  dd {
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
}

.trace-level__state {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 6px 14px 6px calc(var(--indent) * var(--step) + 40px);
  border-top: 1px solid var(--edge);
  color: var(--text-2);
}

.trace-level__state--error {
  color: var(--err);
}

// Five columns leave no room for the name of a deep call.
@container trace-tree (max-width: 900px) {
  .trace-level {
    --step: 8px;
  }

  .trace-row {
    display: flex;
    flex-wrap: wrap;
    gap: 0 10px;
    padding: 6px 12px 6px calc(var(--indent) * var(--step) + 38px);
  }

  .trace-row__call {
    flex: 1 0 100%;
    margin-left: -26px;
    padding-left: 0;
  }

  .trace-row__file {
    flex: 1 0 100%;
  }

  .trace-row__label {
    position: static;
    width: auto;
    height: auto;
    clip-path: none;
    color: var(--text-3);
    font-family: inherit;
  }
}
</style>
