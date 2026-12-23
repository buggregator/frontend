<script lang="ts" setup>
import { computed, watch } from 'vue'
import { toolIndex, turnsOf, turnText, type ChatBlock, type ChatTree } from '../../lib'
import type { GenAITurn, GenAITurnMessages } from '../../types'
import ChatFork from './chat-fork.vue'
import ChatTurn from './chat-turn.vue'
import FailedTries from './failed-tries.vue'

// A chat as one text, top to bottom: every message once, every call at its
// place. `data-turn` on a block: the ids of its calls.
type Props = {
  turns: GenAITurn[]
  tree: ChatTree
  blocks: ChatBlock[]
  // By call id; a call that is not there is not loaded.
  messages: ReadonlyMap<string, GenAITurnMessages>
  openId: string
  newIds: string[]
}

const props = defineProps<Props>()
const emit = defineEmits<{
  open: [id: string]
  pick: [fork: string, branch: string]
  expand: [id: string]
  // Calls away from the screen that its text needs.
  want: [ids: string[]]
}>()

const shownTurns = computed(() => props.blocks.flatMap(turnsOf))
const tools = computed(() => toolIndex(props.turns, props.messages, shownTurns.value))
watch(() => tools.value.wanted, (ids) => emit('want', ids), { immediate: true })
const lastId = computed(() => props.turns.at(-1)?.id)
const isAllLoaded = computed(() => props.turns.every((t) => props.messages.has(t.id)))
const texts = computed(
  () =>
    new Map(
      shownTurns.value.map((turn) => [
        turn.id,
        turnText(turn, {
          tools: tools.value,
          loaded: props.messages,
          isLast: turn.id === lastId.value,
          isApart: props.tree.apart.has(turn.id),
          isAllLoaded: isAllLoaded.value
        })
      ])
    )
)
</script>

<template>
  <div class="chat-view">
    <template
      v-for="block in blocks"
      :key="block.id"
    >
      <p
        v-if="block.kind === 'history'"
        class="chat-view__gap"
      >
        {{
          block.retryOf
            ? `The app sent #${block.retryOf} again and went on from that answer too`
            : 'A new history with the same conversation id'
        }}
      </p>
      <ChatFork
        v-else-if="block.kind === 'fork'"
        :at="block.at"
        :branches="block.branches"
        :open="block.open"
        @pick="emit('pick', block.fork, $event)"
      />
      <FailedTries
        v-else-if="block.kind === 'tries'"
        :data-turn="block.turns.map((t) => t.id).join(' ')"
        :turns="block.turns"
        :numbers="tree.numbers"
        @expand="emit('expand', block.id)"
      />
      <ChatTurn
        v-else
        :data-turn="block.id"
        :turn="block.turn"
        :number="tree.numbers.get(block.id)!"
        :retry-of="tree.retryOf.get(block.id)"
        :text="texts.get(block.id) ?? null"
        :is-open="block.id === openId"
        :is-new="newIds.includes(block.id)"
        @open="emit('open', block.id)"
      />
    </template>
  </div>
</template>

<style lang="scss" scoped>
@use '../genai' as g;

.chat-view {
  @include g.tokens;

  display: flex;
  flex-direction: column;
  gap: 10px;
  container-type: inline-size;

  > :first-child {
    margin-top: 0;
  }
}

.chat-view__gap {
  @include g.gap;
}
</style>
