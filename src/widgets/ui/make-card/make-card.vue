<script lang="ts" setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { caughtRequest, PluginMakeDialog, requestsLike, type PluginSample } from '@/entities/plugin'
import { formatDate } from '@/shared/lib/formats/date-time'
import { useEventsStore, useSettingsStore } from '@/shared/stores'
import { EventTypes, type ServerEvent } from '@/shared/types'
import { AppButton } from '@/shared/ui'

// «Make a card» on a caught request whose JSON no plugin takes yet. `?make=card`
// in the address opens it: the page of plugins sends people here.
const props = defineProps<{ event: ServerEvent<unknown> }>()

const settings = useSettingsStore()
const store = useEventsStore()
const route = useRoute()
const router = useRouter()

const request = computed(() =>
  settings.availableEvents.includes(EventTypes.Plugin) &&
  !(props.event.payload as { plugin_error?: unknown })?.plugin_error
    ? caughtRequest(props.event)
    : null
)
const samples = computed<PluginSample[]>(() =>
  request.value
    ? requestsLike([...store.eventsOf(EventTypes.HttpDump), ...store.eventsOf(EventTypes.Plugin)], request.value).map(
        ({ id, at }, i) => ({ id, label: i ? formatDate(at, 'HH:mm:ss') : 'This request' })
      )
    : []
)

const button = ref<InstanceType<typeof AppButton> | null>(null)
const dialog = ref<{ open: (event?: Event) => void } | null>(null)
const isWanted = ref(false)
const open = () => {
  // Safari does not focus a pressed button; the window gives the focus back to it.
  button.value?.focus()
  if (isWanted.value) dialog.value?.open()
  isWanted.value = true
}

onMounted(() => {
  if (route.query.make !== 'card' || !request.value) return
  open()
  router.replace({ query: { ...route.query, make: undefined }, hash: route.hash })
})
</script>

<template>
  <template v-if="request">
    <AppButton
      ref="button"
      icon="plug"
      title="Turn requests like this one into a readable card"
      data-test="http-make-card"
      @click="open"
    >
      Make a card
    </AppButton>
    <PluginMakeDialog
      v-if="isWanted"
      ref="dialog"
      :request="request"
      :samples="samples"
    />
  </template>
</template>
