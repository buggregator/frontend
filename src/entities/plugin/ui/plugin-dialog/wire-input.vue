<script lang="ts" setup>
import { ref, watch } from 'vue'
import { SegmentedControl } from '@/shared/ui'
import { CheckField, TextArea } from '@/shared/ui/fields'
import type { PluginTryInput } from '../../types'

// What a client would send over one connection, typed or pasted.
const props = defineProps<{ first?: string }>()
const model = defineModel<PluginTryInput>({ required: true })

const KINDS = [
  { value: 'text' as const, label: 'Text' },
  { value: 'hex' as const, label: 'Hex' }
]
const kind = ref<'text' | 'hex'>('text')
const typed = ref(props.first ?? '')
// A text area knows only the line feed; many protocols want both.
const isCrLf = ref(false)
watch(
  [kind, typed, isCrLf],
  () => {
    model.value =
      kind.value === 'hex'
        ? { hex: typed.value }
        : { text: isCrLf.value ? typed.value.replace(/\n/g, '\r\n') : typed.value }
  },
  { immediate: true }
)
</script>

<template>
  <div class="wire-input">
    <TextArea
      v-model="typed"
      label="What a client sends"
      mono
      rows="4"
      spellcheck="false"
      autocapitalize="off"
      :hint="
        kind === 'hex'
          ? 'For example 00 04 50 49 4e 47'
          : 'Several messages in a row are fine: they go over one connection.'
      "
      data-test="wire-input"
    >
      <template #action>
        <SegmentedControl
          v-model="kind"
          :options="KINDS"
          label="Typed as"
          size="sm"
          test-prefix="wire-input-"
        />
      </template>
    </TextArea>
    <CheckField
      v-if="kind === 'text'"
      v-model="isCrLf"
      label="End lines with CR LF, as Redis and SMTP clients do"
      data-test="wire-input-crlf"
    />
  </div>
</template>

<style lang="scss" scoped>
.wire-input {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 8px;
}
</style>
