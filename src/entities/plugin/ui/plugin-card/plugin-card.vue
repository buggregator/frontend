<script lang="ts" setup>
import { EventTypes } from '@/shared/types'
import { EventTag, EventTile } from '@/shared/ui'
import { labelTone } from '../../lib'
import type { PluginTry } from '../../types'
import { PluginBlockCard } from '../plugin-block'

// The card a text made in a try-out, before there is an event of it.
defineProps<{ card: NonNullable<PluginTry['card']>; name: string }>()
</script>

<template>
  <article
    class="plugin-card"
    aria-label="The card"
  >
    <header class="plugin-card__head">
      <EventTile :type="EventTypes.Plugin" />
      <div>
        <h3 class="plugin-card__title">
          {{ card.title }}
        </h3>
        <div class="plugin-card__labels">
          <EventTag
            v-for="(label, i) in card.labels"
            :key="i"
            :tone="labelTone(label)"
            wrap
          >
            {{ label.text }}
          </EventTag>
          <EventTag>plugin {{ name }}</EventTag>
        </div>
      </div>
    </header>
    <PluginBlockCard
      v-for="(block, i) in card.blocks"
      :key="i"
      :block="block"
    />
  </article>
</template>

<style lang="scss" scoped>
.plugin-card {
  display: grid;
  // A wide table scrolls inside its block.
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
}

.plugin-card__head {
  display: flex;
  gap: 10px;
}

.plugin-card__title {
  color: var(--text);
  font-size: 15px;
  font-weight: 600;
  overflow-wrap: anywhere;
}

.plugin-card__labels {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 4px;
}
</style>
