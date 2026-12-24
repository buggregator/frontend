<script lang="ts" setup>
import { computed } from 'vue'
import { CodeSnippet } from '@/shared/ui'
import type { RayContentSQL } from '../../types'
import { RayBox } from '../ray-box'

const props = defineProps<{ content: RayContentSQL }>()

const sql = computed(() => {
  // One pass: a «?» inside a value is not the next place.
  const bindings = [...(props.content?.bindings ?? [])]
  return (props.content?.sql ?? '').replace(/\?/g, (mark) =>
    bindings.length ? `'${bindings.shift()}'` : mark
  )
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
