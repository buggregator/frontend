<script lang="ts" setup>
import type { RouteLocationRaw } from 'vue-router'
import { countOf } from '@/shared/lib/formats/count-text'
import { StateWord } from '@/shared/ui/state-word'
import { serverState } from '../../lib/server-words'
import type { McpServer } from '../../types'

// One server in the list: a link that opens it beside the list.
defineProps<{ server: McpServer; to: RouteLocationRaw; selected?: boolean }>()
</script>

<template>
  <RouterLink
    :to="to"
    class="server-row"
    :class="{ 'server-row--on': selected }"
    :aria-current="selected ? 'true' : undefined"
    :data-server="server.id"
  >
    <span class="server-row__top">
      <span class="server-row__name">{{ server.name }}</span>
      <span class="server-row__how">{{ server.transport === 'stdio' ? 'stdio' : 'HTTP' }}</span>
    </span>
    <span class="server-row__sub">
      <StateWord :word="serverState(server.state)" />
      <span v-if="server.tools !== null">{{ countOf(server.tools, 'tool') }}</span>
      <span v-if="server.calls">{{ countOf(server.calls, 'call') }}</span>
    </span>
  </RouterLink>
</template>

<style lang="scss" scoped>
@use 'src/shared/ui/rule-kit/list-row' as *;

.server-row {
  @include row;
  @include row-chosen('server-row');
}

.server-row__top {
  @include row-top;
}

.server-row__name {
  @include row-name;
}

.server-row__how {
  @include row-time;
}

.server-row__sub {
  @include row-sub;
}
</style>
