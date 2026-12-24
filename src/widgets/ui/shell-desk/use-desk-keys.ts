import { useEventListener } from '@vueuse/core'
import { nextTick, type Ref } from 'vue'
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
    if (id === 'list-next' || id === 'list-prev' || id === 'list-clear') return false
    if (id === 'list-open') return (o.isPhone.value || o.isWide.value) && !isIn(o.detailEl)
    if (id) return true
    return !(isIn(o.detailEl) && hasSearch(o.detailEl))
  }
  const detailOwns = (e: KeyboardEvent) => !e.defaultPrevented && isIn(o.detailEl)

  // A list that says nothing of itself: its links to what it opens.
  const stepByLinks = (by: 1 | -1) => {
    const links = Array.from(o.listEl.value?.querySelectorAll<HTMLAnchorElement>('a[href]') ?? [])
      .map((el) => ({ el, to: router.resolve(el.getAttribute('href')!) }))
      .filter(({ to }) => placeOf(to) === 'detail')
      .filter(({ to }, i, all) => all.findIndex((other) => other.to.path === to.path) === i)
    if (!links.length) return
    const at = links.findIndex(({ to }) => idOf(to) === o.openId.value)
    const next = links[Math.max(0, Math.min(links.length - 1, at < 0 ? 0 : at + by))]
    next.el.scrollIntoView({ block: 'nearest' })
    next.el.focus({ preventScroll: true })
    if (idOf(next.to) !== o.openId.value) router.push(next.to.fullPath)
  }
  const step = (by: 1 | -1) => (o.list.value ? o.list.value.step(by) : stepByLinks(by))

  const focusDetail = () =>
    o.detailEl.value?.querySelector<HTMLElement>('#main-content')?.focus({ preventScroll: true })
  const focusList = () => {
    const id = o.openId.value
    // A row may stand for several events: it is the one that is marked.
    const row =
      (id && document.getElementById(id)) ||
      o.listEl.value?.querySelector('[aria-current="true"]')?.closest<HTMLElement>('[tabindex]')
    const target = row && o.listEl.value?.contains(row) ? row : o.listEl.value
    target?.focus({ preventScroll: true })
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
      if (isControlFocused()) return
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

  return { listOwns, detailOwns, step, focusDetail, focusList }
}
