<script lang="ts" setup>
import { computed, onBeforeUnmount, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { copyTextToClipboard } from '@/shared/lib/clipboard'
import { REST_API_URL } from '@/shared/lib/io'
import { usePane } from '@/shared/lib/shell'
import { useEventActions } from '@/shared/lib/use-event-actions'
import { useEvents } from '@/shared/lib/use-events'
import type { Uuid } from '@/shared/types'
import { AppButton } from '@/shared/ui'

// The actions of one event, for its page's #controls.
// `list`: the page to go to once the event is deleted.
// `linkOnly`: something else than the event is on screen, nothing to delete.
const props = defineProps<{ eventId: Uuid; list: string; linkOnly?: boolean }>()

const { events } = useEvents()
const { isFavorite, toggleFavorite } = useEventActions()
const starred = computed(() => isFavorite(props.eventId))
const router = useRouter()
// Of the pane the event is in: beside a list the address may be the list's.
const route = useRoute()
const pane = usePane()

const onDelete = async () => {
  if (!window.confirm('Delete this event? This cannot be undone.')) {
    return
  }

  // Stay on the event when the server refused: it still exists.
  // Beside a list the shell shows the next event.
  if ((await events.removeById(props.eventId)) && !pane) {
    router.push(props.list)
  }
}

const eventUrl = computed(() => `${REST_API_URL}/api/event/${props.eventId}`)

// The address of this event for a teammate. With sign-in on, opening it while
// signed out goes through the login page and comes back here (return_to).
const isLinkCopied = ref(false)
let copiedTimer: ReturnType<typeof setTimeout> | undefined
const copyLink = async () => {
  const link = new URL(router.resolve(route.fullPath).href, window.location.origin).toString()
  try {
    await copyTextToClipboard(link)
  } catch (e) {
    console.error(e)
    return
  }
  isLinkCopied.value = true
  clearTimeout(copiedTimer)
  copiedTimer = setTimeout(() => (isLinkCopied.value = false), 2000)
}
onBeforeUnmount(() => clearTimeout(copiedTimer))
</script>

<template>
  <AppButton
    icon="copy"
    title="Copy link to this event"
    aria-label="Copy link to this event"
    @click="copyLink"
  >
    <span class="header-word">{{ isLinkCopied ? 'Copied' : 'Link' }}</span>
  </AppButton>
  <span
    role="status"
    class="sr-only"
  >{{ isLinkCopied ? 'Link copied' : '' }}</span>

  <AppButton
    v-if="!linkOnly"
    icon="file-download"
    :href="eventUrl"
    target="_blank"
    title="Open JSON payload"
    aria-label="Open JSON payload"
  >
    <span class="header-word">JSON</span>
  </AppButton>

  <AppButton
    v-if="!linkOnly"
    icon="star"
    icon-only
    :icon-filled="starred"
    :pressed="starred"
    :label="starred ? 'Remove from favorites' : 'Add to favorites'"
    data-test="event-star"
    @click="toggleFavorite(eventId)"
  />

  <AppButton
    v-if="!linkOnly"
    icon="trash-bin"
    variant="danger"
    title="Delete event"
    aria-label="Delete event"
    @click="onDelete"
  >
    <span class="header-word">Delete</span>
  </AppButton>
</template>
