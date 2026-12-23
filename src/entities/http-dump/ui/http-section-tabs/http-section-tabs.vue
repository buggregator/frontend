<script lang="ts" setup>
import { computed, onMounted } from 'vue'
import { Tabs, type TabItem } from '@/shared/ui'
import { loadProxyRulesOn, PROXY_RULES_PATH, proxyRulesOn } from '../../lib'

// The HTTP dumps section's tabs: the captured requests and the proxy rules
// that act on them. An older server has no rules: no tabs in the feed.
const props = defineProps<{ current: 'requests' | 'rules'; requests?: number }>()

onMounted(() => {
  loadProxyRulesOn()
})

const tabs = computed<TabItem[]>(() => [
  { id: 'requests', label: 'Requests', to: '/http-dump', count: props.requests || null },
  {
    id: 'rules',
    label: proxyRulesOn.value ? `Proxy rules · ${proxyRulesOn.value} on` : 'Proxy rules',
    to: PROXY_RULES_PATH
  }
])
const isShown = computed(() => props.current === 'rules' || proxyRulesOn.value !== null)
</script>

<template>
  <Tabs
    v-if="isShown"
    as="link"
    :tabs="tabs"
    :current="current"
    label="HTTP dumps"
    test-prefix="http-tab-"
  />
</template>
