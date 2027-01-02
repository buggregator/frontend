<script lang="ts" setup>
import { wordOf } from '@/shared/lib/formats/count-text'
import { useKeyHints } from '@/shared/lib/shortcuts'
import { AppButton, SearchField } from '@/shared/ui'
import { KeyHints } from '@/shared/ui/key-hints'
import { formatSeconds } from '../../lib/trace-format'
import { shortPath } from '../../lib/trace-path'
import type { TraceSearchState } from '../../lib/use-trace-search'
import type { XdebugTraceNode } from '../../types'

type Props = {
  search: TraceSearchState
}

const props = defineProps<Props>()

// The search state is owned by the page; the box writes its query ref.
const query = props.search.query

const { showInputHints } = useKeyHints()
// The field itself tells about Esc.
const hints = [{ caps: ['Enter'], label: 'find' }]

const emit = defineEmits<{
  reveal: [hit: XdebugTraceNode]
}>()
</script>

<template>
  <section class="trace-search">
    <form
      class="trace-search__form"
      role="search"
      @submit.prevent="search.run()"
    >
      <SearchField
        v-model="query"
        :shortcut="false"
        placeholder="Find a function or file, e.g. PDO->query"
        label="Find calls by function or file"
        @keydown.escape="search.clear()"
      />
      <AppButton
        type="submit"
        :disabled="search.loading.value"
      >
        Find
      </AppButton>
    </form>

    <KeyHints
      v-if="showInputHints"
      class="trace-search__hints"
      :hints="hints"
    />

    <p
      v-if="search.error.value"
      class="trace-search__state trace-search__state--error"
      role="alert"
    >
      Search failed: {{ search.error.value }}
    </p>

    <div
      v-if="search.searched.value || search.loading.value"
      class="trace-search__results"
    >
      <p
        class="trace-search__state"
        role="status"
      >
        <template v-if="search.loading.value && !search.hits.value.length">
          Searching…
        </template>
        <template v-else-if="!search.hits.value.length">
          No calls match «{{ search.searched.value }}».
        </template>
        <template v-else>
          {{ search.hits.value.length }}{{ search.next.value !== null ? '+' : '' }}
          {{ wordOf(search.hits.value.length, 'call') }} match «{{ search.searched.value }}». Pick one to see it in the tree.
          <button
            type="button"
            class="trace-search__link"
            @click="search.clear()"
          >
            Clear
          </button>
        </template>
      </p>

      <ul
        v-if="search.hits.value.length"
        class="trace-search__list"
      >
        <li
          v-for="hit in search.hits.value"
          :key="hit.offset"
        >
          <button
            type="button"
            class="trace-search__hit"
            @click="emit('reveal', hit)"
          >
            <span class="trace-search__func">{{ hit.func }}</span>
            <span class="trace-search__where">{{ shortPath(hit.file) }}:{{ hit.line }} · depth {{ hit.level }}</span>
            <span class="trace-search__time">{{ formatSeconds(hit.incl) }}</span>
          </button>
        </li>
      </ul>

      <AppButton
        v-if="search.next.value !== null"
        class="trace-search__more"
        :disabled="search.loading.value"
        @click="search.more()"
      >
        {{ search.loading.value ? 'Loading…' : 'More results' }}
      </AppButton>
    </div>
  </section>
</template>

<style lang="scss" scoped>
.trace-search {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 8px;
}

.trace-search__form {
  display: flex;
  align-items: center;
  gap: 8px;
  max-width: 480px;
}

.trace-search__results {
  display: grid;
  gap: 6px;
  padding: 8px;
  border: 1px solid var(--edge);
  border-radius: 8px;
  background: var(--card);
}

.trace-search__state {
  padding: 0 6px;
  color: var(--text-2);
  font-size: 12.5px;
}

.trace-search__state--error {
  color: var(--err);
}

.trace-search__link {
  margin-left: 4px;
  color: var(--link);

  &:hover {
    text-decoration: underline;
  }
}

.trace-search__list {
  max-height: 264px;
  overflow-y: auto;
}

.trace-search__hit {
  @apply font-mono;

  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0 12px;
  width: 100%;
  padding: 4px 6px;
  border-radius: 5px;
  color: var(--text-2);
  font-size: 12px;
  text-align: left;

  &:hover {
    background: var(--field);
  }

  &:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: -2px;
  }
}

.trace-search__func {
  color: var(--text);
  font-weight: 500;
  font-variant-ligatures: none;
  overflow-wrap: anywhere;
}

.trace-search__where {
  color: var(--text-3);
}

.trace-search__time {
  margin-left: auto;
}

.trace-search__more {
  justify-self: start;
}
</style>
