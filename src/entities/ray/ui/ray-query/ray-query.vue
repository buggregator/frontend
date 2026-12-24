<script lang="ts" setup>
import { computed } from 'vue'
import { CodeSnippet } from '@/shared/ui'
import type { RayContentSQL } from '../../types'
import { RayBox } from '../ray-box'

const props = defineProps<{ content: RayContentSQL }>()

const sql = computed(() => {
  const bindings = props.content?.bindings ?? []
  const places = Object.values(bindings)
  const names: Record<string, string> = Array.isArray(bindings) ? {} : bindings
  // One pass: a «?» inside a value is not the next place. «::text» is a cast.
  return (props.content?.sql ?? '').replace(/\?|(?<!:):\w+/g, (mark) => {
    if (mark === '?') return places.length ? `'${places.shift()}'` : mark
    const value = names[mark.slice(1)] ?? names[mark]
    return value === undefined ? mark : `'${value}'`
  })
})
const facts = computed(() => [
  { name: 'took', value: props.content?.time == null ? '' : `${props.content.time} ms` },
  { name: 'connection', value: props.content?.connection_name }
])
</script>

<template>
  <RayBox :facts="facts">
    <CodeSnippet
      language="sql"
      :code="sql"
      wrap
    />
  </RayBox>
</template>
