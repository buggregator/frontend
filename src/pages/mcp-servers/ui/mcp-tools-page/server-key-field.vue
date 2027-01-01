<script lang="ts" setup>
import { nextTick, onMounted, useTemplateRef } from 'vue'
import { TextField } from '@/shared/ui'
import type { ServerKey } from '../../lib'

// A header with a key, for the requests made from this page.
const props = defineProps<{ serverKey: ServerKey }>()

const value = useTemplateRef<InstanceType<typeof TextField>>('value')
// It comes when a key is needed: the next thing to do.
onMounted(async () => {
  await nextTick()
  if (!props.serverKey.key.value) value.value?.focus()
})
</script>

<template>
  <div
    class="key-field"
    role="group"
    aria-label="Key for the server"
  >
    <TextField
      :model-value="serverKey.key.name"
      label="Header"
      mono
      autocomplete="off"
      spellcheck="false"
      @update:model-value="serverKey.set({ name: $event })"
    />
    <TextField
      ref="value"
      :model-value="serverKey.key.value"
      label="Its value"
      type="password"
      placeholder="Bearer …"
      hint="Goes to the server with what you send from this page. It is not saved and is gone when you leave."
      mono
      autocomplete="new-password"
      data-test="mcp-key"
      @update:model-value="serverKey.set({ value: $event })"
    />
  </div>
</template>

<style lang="scss" scoped>
.key-field {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
</style>
