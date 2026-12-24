<script lang="ts" setup>
import { computed } from 'vue'
import { IconSvg } from '@/shared/ui'
import { missingFieldName } from '../../lib/sms-facts'

type Props = {
  gateway: string
  // Fields the gateway asks for and the request does not have.
  missing: string[]
  // Variables of the template left in the text.
  unfilled: string[]
}

const props = defineProps<Props>()

const NAMES: Record<string, string> = {
  twilio: 'Twilio',
  vonage: 'Vonage',
  plivo: 'Plivo',
  sinch: 'Sinch'
}
const gatewayName = computed(() => NAMES[props.gateway] ?? 'The gateway')
</script>

<template>
  <div
    v-if="missing.length"
    class="sms-warning"
    data-test="sms-missing"
  >
    <IconSvg
      name="alert"
      size="md"
    />
    <div>
      <strong>{{ gatewayName }} would refuse this SMS.</strong> Missing:
      <code
        v-for="field in missing"
        :key="field"
      >{{ missingFieldName(field) }}</code>
      No phone would get it.
    </div>
  </div>
  <div
    v-if="unfilled.length"
    class="sms-warning"
    data-test="sms-unfilled"
  >
    <IconSvg
      name="alert"
      size="md"
    />
    <div>
      <strong>The template is not filled in.</strong> The person would read:
      <code
        v-for="variable in unfilled"
        :key="variable"
      >{{ variable }}</code>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.sms-warning {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 10px 14px;
  border: 1px solid var(--sms-err-line);
  border-radius: 8px;
  background: var(--sms-err-bg);
  color: var(--sms-err);
  font-size: 13px;
  overflow-wrap: anywhere;

  strong {
    font-weight: 600;
  }

  code {
    margin-right: 5px;
    padding: 1px 5px;
    border-radius: 3px;
    background: rgb(var(--rose-700) / 0.1);
    font-family: 'JetBrains Mono Variable', monospace;
    font-size: 12px;
  }
}
</style>
