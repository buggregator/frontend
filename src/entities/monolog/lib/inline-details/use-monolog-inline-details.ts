import { computed, ref, toValue, watch, type MaybeRefOrGetter, type Ref } from 'vue'
import type { EventId } from '@/shared/types'
import { hasEntries } from '../has-entries'

type Details = {
  context?: Record<string, unknown> | unknown[]
  extra?: Record<string, unknown> | unknown[]
  context_truncated?: boolean
  extra_truncated?: boolean
}

// Same limit as the server's preview: bigger values start folded in the card.
const BIG_JSON_BYTES = 2048
const isBig = (value: unknown) => value !== null && JSON.stringify(value).length > BIG_JSON_BYTES

// How far a JSON tree of this value starts open: a big one starts folded to
// its top-level keys (the feed card and the event page use the same rule).
export const jsonOpenDepth = (value: unknown) => (isBig(value) ? -1 : 1)

type FetchFull = (id: EventId) => Promise<{ payload: unknown } | null>

// Monolog context and extra under the message in the feed, when the setting is
// on (frontend#283). The feed preview carries them when they are small; when
// the server cut them, or an older server sends none, the full event is fetched
// once for this card.
export const useMonologInlineDetails = (
  id: EventId,
  // The event payload as the feed got it; it changes when the server updates
  // the record in place (#7692).
  payload: MaybeRefOrGetter<object>,
  enabled: Ref<boolean>,
  fetchFull: FetchFull,
) => {
  const preview = computed(() => toValue(payload) as Details)
  const full = ref<Details | null>(null)

  const needsFull = () => preview.value.context_truncated === true ||
    preview.value.extra_truncated === true ||
    !('context' in preview.value)

  // Each version of the record is fetched at most once, and only when shown.
  const load = async () => {
    if (!enabled.value || !needsFull()) {
      return
    }
    const asked = preview.value
    try {
      const event = await fetchFull(id)
      // A newer version came meanwhile: its own load wins.
      if (asked === preview.value) full.value = (event?.payload as Details | undefined) ?? null
    } catch {
      // The card stays as it is: the event page still has everything.
    }
  }

  let loadedFor: Details | null = null
  watch([enabled, preview], ([on, now], old) => {
    // A new version: the full copy of the old one no longer fits.
    const before = old?.[1]
    if (before && now !== before) full.value = null
    if (!on || loadedFor === now) return
    loadedFor = now
    load()
  }, { immediate: true })

  const source = computed<Details>(() => full.value ?? preview.value)

  // The source file is shown in the card header already.
  const context = computed(() => {
    const ctx = source.value.context
    if (!ctx) {
      return null
    }
    if (Array.isArray(ctx)) {
      return ctx.length ? ctx : null
    }
    const rest = Object.fromEntries(Object.entries(ctx).filter(([key]) => key !== 'source'))

    return Object.keys(rest).length ? rest : null
  })

  const extra = computed(() => (hasEntries(source.value.extra) ? source.value.extra! : null))

  const isShown = computed(() => enabled.value && (context.value !== null || extra.value !== null))

  const isContextBig = computed(() => isBig(context.value))
  const isExtraBig = computed(() => isBig(extra.value))

  return { context, extra, isShown, isContextBig, isExtraBig }
}
