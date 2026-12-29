<script lang="ts" setup>
import { AppButton, SectionCard } from '@/shared/ui'
import { readyTitle } from '../../lib'
import type { ReadyPlugin } from '../../types'
import { PluginAbout } from '../plugin-about'

// The plugins that come with the server: one press turns one on.
type Props = {
  plugins: ReadyPlugin[]
  // The name of the one that is being turned on.
  adding?: string
}
defineProps<Props>()
const emit = defineEmits<{ add: [name: string] }>()
</script>

<template>
  <SectionCard
    title="Ready plugins"
    :count="plugins.length"
    flush
    data-test="ready-plugins"
  >
    <ul>
      <li
        v-for="plugin in plugins"
        :key="plugin.name"
        class="ready-plugins__row"
      >
        <div class="ready-plugins__head">
          <div class="ready-plugins__name">
            <span>{{ readyTitle(plugin.title) }}</span>
            <code>{{ plugin.name }}</code>
          </div>
          <AppButton
            icon="plug"
            :busy="adding === plugin.name"
            :disabled="!!adding && adding !== plugin.name"
            :aria-label="`Turn on ${plugin.name}`"
            :data-test="`ready-add-${plugin.name}`"
            @click="emit('add', plugin.name)"
          >
            Turn on
          </AppButton>
        </div>
        <details class="ready-plugins__more">
          <summary>How to send to it<span class="sr-only">: {{ plugin.name }}</span></summary>
          <PluginAbout
            :source="plugin.source"
            http
          />
        </details>
      </li>
    </ul>
  </SectionCard>
</template>

<style lang="scss" scoped>
.ready-plugins__row {
  padding: 8px 14px;

  & + & {
    border-top: 1px solid var(--edge);
  }
}

.ready-plugins__head {
  display: flex;
  align-items: center;
  gap: 12px;
}

.ready-plugins__name {
  display: grid;
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;

  code {
    @apply font-mono;

    color: var(--text-3);
    font-size: 12px;
  }
}

.ready-plugins__more {
  margin-top: 4px;

  summary {
    width: fit-content;
    color: var(--link);
    font-size: 12.5px;
    cursor: pointer;

    @media (max-width: 639px) {
      padding-block: 10px;
    }

    &:focus-visible {
      outline: 2px solid var(--focus);
      outline-offset: 2px;
    }
  }

  &[open] summary {
    margin-bottom: 8px;
  }
}
</style>
