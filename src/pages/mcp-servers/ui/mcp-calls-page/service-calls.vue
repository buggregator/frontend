<script lang="ts" setup>
import type { RouteLocationRaw } from 'vue-router'
import { CallRow, type McpCall } from '@/entities/mcp'
import { IconSvg } from '@/shared/ui'

// Greetings, lists and subscriptions: at hand, but folded.
type Props = {
  calls: McpCall[]
  state: 'loading' | 'ready' | 'error'
  hasMore: boolean
  openId: string
  linkTo: (id: string) => RouteLocationRaw
}
defineProps<Props>()
const emit = defineEmits<{ more: []; retry: [] }>()
const isOpen = defineModel<boolean>('open', { required: true })
</script>

<template>
  <section class="service-calls">
    <button
      type="button"
      class="service-calls__fold"
      :aria-expanded="isOpen"
      data-test="mcp-service"
      @click="isOpen = !isOpen"
    >
      <b>Service messages</b>
      <span><IconSvg
        :name="isOpen ? 'chevron-down' : 'chevron-right'"
        size="xs"
      /> greetings and lists, sent by the agent itself</span>
    </button>
    <template v-if="isOpen">
      <ul v-if="calls.length">
        <li
          v-for="call in calls"
          :key="call.id"
        >
          <CallRow
            :call="call"
            :to="linkTo(call.id)"
            :selected="call.id === openId"
            nested
          />
        </li>
      </ul>
      <p
        v-else
        class="service-calls__note"
        role="status"
      >
        {{ state === 'loading' ? 'Reading them…' : state === 'error' ? 'Could not load them.' : 'None yet.' }}
        <button
          v-if="state === 'error'"
          type="button"
          class="service-calls__link"
          @click="emit('retry')"
        >
          Try again
        </button>
      </p>
      <button
        v-if="hasMore"
        type="button"
        class="service-calls__fold service-calls__link"
        @click="emit('more')"
      >
        Show more
      </button>
    </template>
  </section>
</template>

<style lang="scss" scoped>
@use 'src/shared/ui/rule-kit/list-row' as *;

.service-calls__fold {
  @include row;

  font-size: 13px;

  b {
    display: block;
    font-weight: 600;
  }

  span {
    @include row-sub;

    gap: 4px;
  }
}

.service-calls__note {
  padding: 4px 14px 12px;
  color: var(--text-2);
  font-size: 12.5px;
}

.service-calls__link {
  color: var(--link);
}
</style>
