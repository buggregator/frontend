<script lang="ts" setup>
import { computed, ref, watch } from 'vue'
import { CodeSnippet, Tabs, tabIdOf } from '@/shared/ui'
import type { UpdateCommand } from '../../types'

const props = defineProps<{ commands: UpdateCommand[] }>()

const selected = ref(0)
const uid = `update-cmd-${Math.random().toString(36).slice(2, 8)}`

const current = computed(() => props.commands[selected.value] ?? props.commands[0])
const tabs = computed(() => props.commands.map((c) => ({ id: c.id, label: c.label })))

watch(
  () => props.commands,
  () => {
    selected.value = 0
  }
)

const select = (id: string) => {
  selected.value = Math.max(
    props.commands.findIndex((c) => c.id === id),
    0
  )
}
</script>

<template>
  <div
    v-if="current"
    class="update-commands"
  >
    <Tabs
      v-if="commands.length > 1"
      class="update-commands__tabs"
      :tabs="tabs"
      :current="current.id"
      label="How you run Buggregator"
      :panel-id="`${uid}-panel`"
      @select="select"
    />

    <div
      :id="`${uid}-panel`"
      :role="commands.length > 1 ? 'tabpanel' : undefined"
      :aria-labelledby="commands.length > 1 ? tabIdOf(`${uid}-panel`, current.id) : undefined"
    >
      <CodeSnippet
        title="Terminal"
        language="bash"
        :code="current.command"
        wrap
      />
    </div>
  </div>
</template>

<style lang="scss" scoped>
.update-commands__tabs {
  @apply mb-2;
}
</style>
