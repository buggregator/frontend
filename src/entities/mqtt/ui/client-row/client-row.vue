<script lang="ts" setup>
import type { RouteLocationRaw } from 'vue-router'
import { StateWord } from '@/shared/ui/state-word'
import { clientState, clientTraffic } from '../../lib/client-words'
import type { MqttClient } from '../../types'

// One client in the list: a link that opens it beside the list.
defineProps<{ client: MqttClient; to: RouteLocationRaw; selected?: boolean }>()
</script>

<template>
  <RouterLink
    :to="to"
    class="client-row"
    :class="{ 'client-row--on': selected }"
    :aria-current="selected ? 'true' : undefined"
    :data-client="client.id"
  >
    <span class="client-row__top">
      <span class="client-row__name">{{ client.name }}</span>
      <span class="client-row__how">{{ client.version }}</span>
    </span>
    <span class="client-row__sub">
      <StateWord :word="clientState(client)" />
      <span>{{ clientTraffic(client) }}</span>
      <span
        v-if="client.refused"
        class="client-row__bad"
      >{{ client.refused.toLocaleString('en-US') }} refused</span>
    </span>
  </RouterLink>
</template>

<style lang="scss" scoped>
@use 'src/shared/ui/rule-kit/list-row' as *;

.client-row {
  @include row;
  @include row-chosen('client-row');
}

.client-row__top {
  @include row-top;
}

.client-row__name {
  @include row-name;
}

.client-row__how {
  @include row-time;
}

.client-row__sub {
  @include row-sub;
}

.client-row__bad {
  color: var(--err);
}
</style>
