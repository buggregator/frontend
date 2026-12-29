<script lang="ts" setup>
import { computed } from 'vue'
import { CodeSnippet } from '@/shared/ui'
import { aboutParts, serverOrigin } from '../../lib'

// What a plugin is and how to send to it, from the comment at the top of its
// file. Each command has its own Copy.
type Props = {
  source: string
  // It takes HTTP requests: without a command of its own, the address is said.
  http?: boolean
}
const props = defineProps<Props>()

const parts = computed(() => aboutParts(props.source))
const isAddressMissing = computed(() => props.http && !parts.value.some(({ type }) => type === 'command'))
</script>

<template>
  <div class="plugin-about">
    <template
      v-for="(part, i) in parts"
      :key="i"
    >
      <CodeSnippet
        v-if="part.type === 'command'"
        :code="part.text"
        language="bash"
        data-test="plugin-command"
      />
      <p v-else>
        {{ part.text }}
      </p>
    </template>
    <template v-if="isAddressMissing">
      <p>Give the service this address for its webhook. It must be able to reach it.</p>
      <CodeSnippet
        :code="serverOrigin()"
        data-test="plugin-address"
      />
    </template>
  </div>
</template>

<style lang="scss" scoped>
.plugin-about {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 8px;
  font-size: 13px;
  line-height: 1.5;

  p {
    white-space: pre-line;
    overflow-wrap: anywhere;
  }
}
</style>
