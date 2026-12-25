<script lang="ts" setup>
import { SwitchField } from '@/shared/ui'
import { useStreamPrefs } from './use-stream-prefs'

// For the line under the list.
const { follow } = useStreamPrefs()
</script>

<template>
  <SwitchField
    v-model="follow"
    small
    label="Follow the newest"
    title="Each new request opens by itself"
  />
</template>
