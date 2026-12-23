<script lang="ts" setup>
import { computed } from 'vue'

type Props = {
  gateway: string
}

const props = defineProps<Props>()

const COLORED = ['twilio', 'vonage', 'plivo', 'sinch']

const look = computed(() => (COLORED.includes(props.gateway) ? props.gateway : 'other'))
</script>

<template>
  <span
    v-if="gateway"
    class="sms-gateway"
    :class="`sms-gateway--${look}`"
  >{{ gateway }}</span>
</template>

<style lang="scss" scoped>
.sms-gateway {
  @apply flex-none text-2xs font-mono font-semibold uppercase px-2 py-0.5 rounded;
}

.sms-gateway--twilio {
  @apply bg-red-100 dark:bg-red-500/15 text-red-700 dark:text-red-400;
}

.sms-gateway--vonage {
  @apply bg-blue-100 dark:bg-blue-500/15 text-blue-700 dark:text-blue-400;
}

.sms-gateway--plivo {
  @apply bg-green-100 dark:bg-green-500/15 text-green-700 dark:text-green-400;
}

.sms-gateway--sinch {
  @apply bg-purple-100 dark:bg-purple-500/15 text-purple-700 dark:text-purple-400;
}

.sms-gateway--other {
  @apply bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300;
}
</style>
