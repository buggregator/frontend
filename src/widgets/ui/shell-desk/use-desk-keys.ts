import { useEventListener } from '@vueuse/core'
import { nextTick, onBeforeUnmount, watch, type Ref } from 'vue'
import { useRouter, type RouteLocationRaw } from 'vue-router'
import type { PaneList } from '@/shared/lib/shell'
import { shortcutFor } from '@/shared/lib/shortcuts'
import {
  hasCommandModifier,
  isControlFocused,
  isModalOpen,
  isTextFieldFocused
} from '@/shared/lib/use-keyboard-nav'
import { useSettingsStore } from '@/shared/stores'
import { idOf, placeOf } from './desk-layout'

type Options = {
  listEl: Ref<HTMLElement | undefined>
  detailEl: Ref<HTMLElement | undefined>
  list: Ref<PaneList | undefined>
  openId: Ref<string | undefined>
  isPhone: Ref<boolean>
  // The list alone: Enter opens the row the keys stand on.
  isWide: Ref<boolean>
  canBeWide: Ref<boolean>
  toggleWide: () => void
  // The event beside the list without an address of its own.
  passive: Ref<RouteLocationRaw | undefined>
  back: () => void
}

const ARROWS = ['ArrowUp', 'ArrowDown']

// The keys of two pages on screen. The list moves from anywhere (J, K); the
// arrows, Enter, Esc and the search belong to the pane with the focus.
export const useDeskKeys = (o: Options) => {
  const router = useRouter()
  const settings = useSettingsStore()
  const isIn = (el: Ref<HTMLElement | undefined>) => !!el.value?.contains(document.activeElement)
  const hasSearch = (el: Ref<HTMLElement | undefined>) => !!el.value?.querySelector('.search-field input')

  const listOwns = (e: KeyboardEvent) => {
    // The detail has used the key already (the breadcrumbs of an error).
    if (e.defaultPrevented) return false
    const id = shortcutFor('event-list', e.key)
    // Moving, Enter and Esc are handled below, for lists of any kind.
    if (id === 'list-next' || id === 'list-prev') return false
    // In a wide list nothing is open: Esc clears the mark.
    if (id === 'list-clear') return o.isWide.value
    if (id === 'list-open') return (o.isPhone.value || o.isWide.value) && !isIn(o.detailEl)
    if (id) return true
    return !(isIn(o.detailEl) && hasSearch(o.detailEl))
  }
  const detailOwns = (e: KeyboardEvent) => !e.defaultPrevented && isIn(o.detailEl)

  // A list that says nothing of itself: its links to what it opens.
  const linksOfList = () =>
    Array.from(o.listEl.value?.querySelectorAll<HTMLAnchorElement>('a[href]') ?? [])
      .map((el) => ({ el, to: router.resolve(el.getAttribute('href')!) }))
      .filter(({ to }) => placeOf(to) === 'detail')
      .filter(({ to }, i, all) => all.findIndex((other) => idOf(other.to) === idOf(to)) === i)
  const markedLink = () => linksOfList().find(({ el }) => el === document.activeElement)?.to.fullPath
  const stepByLinks = (by: 1 | -1) => {
    const links = linksOfList()
    if (!links.length) return
    // With nothing beside it the list is only walked: Enter follows the link.
    const isWalk = o.isWide.value || o.isPhone.value
    const at = links.findIndex(({ el, to }) =>
      isWalk ? el === document.activeElement : idOf(to) === o.openId.value
    )
    const next = links[Math.max(0, Math.min(links.length - 1, at < 0 ? 0 : at + by))]
    // The link is the title: its whole row comes in sight.
    ;(next.el.closest('.event-row, li, tr') ?? next.el).scrollIntoView({ block: 'nearest' })
    next.el.focus({ preventScroll: true })
    if (!isWalk && idOf(next.to) !== o.openId.value) router.push(next.to.fullPath)
  }
  const step = (by: 1 | -1) => (o.list.value?.step ?? stepByLinks)(by)

  const focusDetail = () =>
    o.detailEl.value?.querySelector<HTMLElement>('#main-content')?.focus({ preventScroll: true })
  // The row of the list that opens it: a card, a link or a chat's button.
  const rowOf = (id: string) => {
    const el = o.listEl.value
    const card = document.getElementById(id)
    if (card && el?.contains(card)) return card
    // A row may stand for several events: it is the one that is marked.
    const marked = id === o.openId.value && el?.querySelector<HTMLElement>('.event-row--selected')
    // A row that takes no focus itself has it on its link.
    if (marked) return marked.hasAttribute('tabindex') ? marked : (marked.querySelector<HTMLElement>('a[href]') ?? marked)
    return (
      Array.from(el?.querySelectorAll<HTMLElement>('[data-chat-id]') ?? [])
        .find((row) => row.dataset.chatId === id)
        ?.querySelector('button') ??
      Array.from(el?.querySelectorAll<HTMLAnchorElement>('a[href]') ?? []).find((link) => {
        const to = router.resolve(link.getAttribute('href')!)
        return placeOf(to) === 'detail' && idOf(to) === id
      })
    )
  }
  // The mail of an error may be open, and the list has the error only: the row it
  // was opened from.
  let lastRow: string | undefined
  watch(
    [o.openId, o.list],
    ([id, list]) => {
      const offer = id && list?.offers.find((one) => one.id === id)
      if (offer) lastRow = offer.row ?? offer.id
    },
    { immediate: true }
  )
  const focusList = (id = o.openId.value) =>
    ((id && rowOf(id)) || (lastRow && rowOf(lastRow)) || o.listEl.value)?.focus({ preventScroll: true })
  // Its row in sight, once the list has loaded it and until its heights settle.
  let stopReveal = () => {}
  const reveal = (id: string) => {
    stopReveal()
    const el = o.listEl.value
    if (!el) return
    const show = () => {
      const row = rowOf(id)
      ;(row?.closest('.event-row, li, tr') ?? row)?.scrollIntoView({ block: 'nearest' })
      return !!row
    }
    let timer = setTimeout(() => stopReveal(), 5000)
    let isFound = false
    const again = () => {
      if (!show() || isFound) return
      isFound = true
      clearTimeout(timer)
      timer = setTimeout(() => stopReveal(), 1000)
    }
    const observer = new MutationObserver(again)
    observer.observe(el, { childList: true, subtree: true, attributes: true, attributeFilter: ['style'] })
    // The person moves the list: it is theirs.
    const HANDS = ['wheel', 'touchstart', 'pointerdown', 'keydown']
    const stop = () => stopReveal()
    HANDS.forEach((name) => el.addEventListener(name, stop, { passive: true }))
    stopReveal = () => {
      observer.disconnect()
      clearTimeout(timer)
      HANDS.forEach((name) => el.removeEventListener(name, stop))
    }
    again()
  }
  onBeforeUnmount(() => stopReveal())
  // The focused row is open already: Enter has nothing to open.
  const isOnOpenRow = () => {
    const row = o.openId.value && !o.passive.value && rowOf(o.openId.value)
    const el = document.activeElement
    // A click leaves the focus on the link in the row.
    return !!row && (row === el || (row.contains(el) && !!el?.matches('a[href]')))
  }

  // On the window: after what listens on the document, so a key it used is known.
  useEventListener(window, 'keydown', async (e: KeyboardEvent) => {
    if (e.defaultPrevented || !settings.isSingleKeyShortcutsEnabled) return
    if (hasCommandModifier(e) || isTextFieldFocused() || isModalOpen()) return
    const id = shortcutFor('event-list', e.key)
    const inDetail = isIn(o.detailEl)
    if (o.canBeWide.value && shortcutFor('stream', e.key) === 'stream-wide') {
      e.preventDefault()
      o.toggleWide()
    } else if (id === 'list-next' || id === 'list-prev') {
      if (inDetail && ARROWS.includes(e.key)) return
      e.preventDefault()
      step(id === 'list-next' ? 1 : -1)
    } else if (id === 'list-open' && !inDetail && !o.isPhone.value && o.openId.value) {
      // The link of a row that is not open yet opens it itself.
      if (isControlFocused() && !isOnOpenRow()) return
      e.preventDefault()
      if (o.passive.value) await router.push(o.passive.value)
      await nextTick()
      focusDetail()
    } else if (id === 'list-clear' && inDetail) {
      e.preventDefault()
      if (o.isPhone.value) o.back()
      else focusList()
    }
  })

  return { markedLink, listOwns, detailOwns, step, focusDetail, focusList, reveal }
}
