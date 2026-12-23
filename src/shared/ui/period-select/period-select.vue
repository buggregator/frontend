<script lang="ts" setup>
import { storeToRefs } from 'pinia'
import { computed } from 'vue'
import { useEventsStore, PERIOD_OPTIONS } from '../../stores'
import { SelectField, type FieldOption } from '../fields'

// The period bounds lists by time: it goes to the server as ?window=. Without
// it a busy instance answers with everything it holds, tens of megabytes.
//
// With v-model it is a plain control for a page that keeps its own period
// (the Logs page keeps it in the URL); without, it is the feed's period.
type Props = { modelValue?: string }

const props = withDefaults(defineProps<Props>(), { modelValue: undefined })
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

const eventsStore = useEventsStore()
const { period } = storeToRefs(eventsStore)

const selected = computed({
  get: () => props.modelValue ?? period.value,
  set: (value: string) =>
    props.modelValue === undefined ? eventsStore.setPeriod(value) : emit('update:modelValue', value)
})
const OPTIONS: FieldOption[] = PERIOD_OPTIONS.map(({ value, label }) => ({ value, label }))
</script>

<template>
  <SelectField
    v-model="selected"
    label="Period"
    :options="OPTIONS"
    data-test="period-select"
  />
</template>
