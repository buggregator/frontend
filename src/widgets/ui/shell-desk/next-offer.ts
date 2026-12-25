import { watch, type Ref } from 'vue'
import type { PaneList, PaneOffer } from '@/shared/lib/shell'

const WAIT_MS = 5000

const sameRow = (offers: PaneOffer[], { group }: PaneOffer) =>
  group === undefined ? undefined : offers.find((offer) => offer.group === group)

/** What takes the place of a deleted one: its own row, the next of the list, else the one before. */
export const nextOf = (offers: PaneOffer[], id: string, now: PaneOffer[]) => {
  const at = offers.findIndex((offer) => offer.id === id)
  if (at < 0) return undefined
  const there = new Set(now.map((offer) => offer.id))
  return (
    sameRow(now, offers[at]) ??
    [...offers.slice(at + 1), ...offers.slice(0, at).reverse()].find((offer) => there.has(offer.id))
  )
}

/**
 * One of several equal ones was deleted: which one its row leads to now the list
 * learns from the server. Nothing: the row is gone, or the list did not come.
 */
export const nextOfRow = (list: Ref<PaneList | undefined>, gone: PaneOffer, dropped: ReadonlySet<string>) =>
  new Promise<PaneOffer | undefined>((resolve) => {
    const done = (offer?: PaneOffer) => {
      stop()
      clearTimeout(timer)
      resolve(offer)
    }
    const timer = setTimeout(done, WAIT_MS)
    const stop = watch(list, (now) => {
      const row = now && sameRow(now.offers, gone)
      if (now && !(row && (row.id === gone.id || dropped.has(row.id)))) done(row)
    })
  })
