<script lang="ts" setup>
import { computed, onBeforeUnmount, ref } from 'vue'
import { useRouter } from 'vue-router'
import { copyTextToClipboard } from '@/shared/lib/clipboard'
import { REST_API_URL } from '@/shared/lib/io'
import { useEvents } from '@/shared/lib/use-events'
import type { Uuid } from '@/shared/types'
import { IconSvg } from '@/shared/ui'

// The actions of one event, for its page's #controls.
// `list`: the page to go to once the event is deleted.
const props = defineProps<{ eventId: Uuid; list: string }>()

const { events } = useEvents()
const router = useRouter()

const onDelete = async () => {
  if (!window.confirm('Delete this event? This cannot be undone.')) {
    return
  }

  // Stay on the event when the server refused: it still exists.
  if (await events.removeById(props.eventId)) {
    router.push(props.list)
  }
}

const eventUrl = computed(() => `${REST_API_URL}/api/event/${props.eventId}`)

// The address of this event for a teammate. With sign-in on, opening it while
// signed out goes through the login page and comes back here (return_to).
const isLinkCopied = ref(false)
let copiedTimer: ReturnType<typeof setTimeout> | undefined
const copyLink = async () => {
  const link = new URL(router.resolve(router.currentRoute.value.fullPath).href, window.location.origin).toString()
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
  <button
    class="action-btn"
    title="Copy link to this event"
    aria-label="Copy link to this event"
    @click="copyLink"
  >
    <IconSvg
      name="copy"
      class="action-btn__icon"
    />
    <span class="action-btn__text">{{ isLinkCopied ? 'Copied' : 'Link' }}</span>
  </button>
  <span
    role="status"
    class="sr-only"
  >{{ isLinkCopied ? 'Link copied' : '' }}</span>

  <a
    v-if="eventUrl"
    :href="eventUrl"
    target="_blank"
    class="action-btn"
    title="Open JSON payload"
    aria-label="Open JSON payload"
  >
    <IconSvg
      name="file-download"
      class="action-btn__icon"
    />
    <span class="action-btn__text">JSON</span>
  </a>

  <button
    class="action-btn action-btn--danger"
    title="Delete event"
    aria-label="Delete event"
    @click="onDelete"
  >
    <IconSvg
      name="trash-bin"
      class="action-btn__icon"
    />
    <span class="action-btn__text">Delete</span>
  </button>
</template>
