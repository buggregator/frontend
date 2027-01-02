<script lang="ts" setup>
import { computed } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import { AppButton, CodeSnippet, EventNote, KeyValues, SectionCard } from '@/shared/ui'
import { PlainTag } from '@/shared/ui/plain-tag'
import type { ListEntry } from '../../lib/list-entry'

// A tool, a resource or a prompt: what the model reads about it. The call, for
// a tool, goes in the slot.
const props = defineProps<{ entry: ListEntry; callsTo: RouteLocationRaw }>()

const LONG = 1000
const isLong = computed(() => props.entry.description.length > LONG)
</script>

<template>
  <article class="entry-detail">
    <header class="entry-detail__head">
      <h2>{{ entry.id }}</h2>
      <PlainTag
        v-if="entry.mark"
        :tone="entry.mark.tone"
      >
        {{ entry.mark.text }}
      </PlainTag>
      <AppButton
        v-if="entry.calls"
        class="entry-detail__calls"
        icon="arrow-right"
        :to="callsTo"
        data-test="mcp-tool-calls"
      >
        Its calls
      </AppButton>
    </header>
    <p v-if="entry.title && entry.title !== entry.id">
      {{ entry.title }}
    </p>
    <!-- A text of the server: as it is, with its own lines. -->
    <p
      v-if="entry.description"
      class="entry-detail__text"
      :class="{ 'entry-detail__text--long': isLong }"
      :tabindex="isLong ? 0 : undefined"
    >
      {{ entry.description }}
    </p>
    <EventNote
      v-if="isLong"
      tone="warn"
    >
      <b>{{ entry.description.length.toLocaleString('en-US') }} characters of description.</b>
      <p>The model pays for all of it, called or not.</p>
    </EventNote>
    <EventNote
      v-if="entry.isBare"
      icon="lock"
    >
      <b>Only the name is kept.</b>
      <p>Its description and schema were not written down: contents are switched off, or the list is too long.</p>
    </EventNote>

    <slot />

    <SectionCard
      title="About it"
      flush
    >
      <KeyValues :rows="entry.rows" />
    </SectionCard>
    <SectionCard
      v-for="{ title, schema } in entry.schemas"
      :key="title"
      :title="title"
      flush
    >
      <CodeSnippet
        :code="JSON.stringify(schema, null, 2)"
        language="json"
        max-height="26rem"
      />
    </SectionCard>
  </article>
</template>

<style lang="scss" scoped>
.entry-detail {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
  container-type: inline-size;
}

.entry-detail__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 12px;

  h2 {
    @apply font-mono;

    min-width: 0;
    font-size: 17px;
    font-weight: 600;
    overflow-wrap: anywhere;
  }
}

.entry-detail__calls {
  margin-left: auto;
}

.entry-detail__text {
  max-width: 80ch;
  color: var(--text-2);
  white-space: pre-line;
  overflow-wrap: anywhere;
}

.entry-detail__text--long {
  max-height: 10rem;
  overflow: auto;
}
</style>
