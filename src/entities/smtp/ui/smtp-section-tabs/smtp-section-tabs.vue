<script lang="ts" setup>
import { computed, onMounted } from 'vue'
import { Tabs, type TabItem } from '@/shared/ui'
import { SMTP_RULES_PATH } from '../../lib/smtp-rule-from-mail'
import { loadSmtpRulesOn, smtpRulesOn } from '../../lib/use-smtp-rules'

// The SMTP section's tabs (#531, design A): the mails and the mock rules
// that answer them, one click apart. Rules counts the enabled rules.
const props = defineProps<{ current: 'inbox' | 'rules'; mails?: number }>()

onMounted(() => {
  loadSmtpRulesOn()
})

const tabs = computed<TabItem[]>(() => [
  { id: 'inbox', label: 'Inbox', to: '/smtp', count: props.mails || null },
  { id: 'rules', label: smtpRulesOn.value ? `Rules · ${smtpRulesOn.value} on` : 'Rules', to: SMTP_RULES_PATH }
])
</script>

<template>
  <Tabs
    as="link"
    :tabs="tabs"
    :current="current"
    label="SMTP"
    test-prefix="smtp-tab-"
  />
</template>
