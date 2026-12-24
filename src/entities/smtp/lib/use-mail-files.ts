import { ref, toValue, watch, type MaybeRefOrGetter } from 'vue'
import { useAttachments } from '@/shared/lib/io'
import { logger } from '@/shared/lib/logger'
import type { Attachment, EventId } from '@/shared/types'

export type MailFile = Attachment & { url: string }

// The files of a mail; none when they could not be read.
export const useMailFiles = (eventId: MaybeRefOrGetter<EventId>) => {
  const { getAttachments, calcDownloadLink } = useAttachments()
  const files = ref<MailFile[]>([])

  watch(
    () => toValue(eventId),
    async (id) => {
      files.value = []
      try {
        const list = await getAttachments(id)
        // Another mail was opened meanwhile.
        if (id !== toValue(eventId)) return
        files.value = list.map((f) => ({ ...f, url: calcDownloadLink(id, f.uuid) }))
      } catch (error) {
        logger(['UI: Failed to fetch attachments', error])
      }
    },
    { immediate: true }
  )

  return { files }
}
