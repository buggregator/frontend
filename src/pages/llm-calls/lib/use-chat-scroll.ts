import { useEventListener, useResizeObserver } from '@vueuse/core'
import { nextTick, onScopeDispose, ref, type Ref } from 'vue'

// How far beyond the screen the text is loaded.
const AHEAD_PX = 800
// The summary that sticks to the top, and some air.
const TOP_PX = 60

const idsOf = (el: HTMLElement) => el.dataset.turn!.split(' ')

// Where the person is in the text of a chat: `[data-turn]` blocks in `root`,
// scrolled by the page.
export const useChatScroll = (
  root: Ref<HTMLElement | null>,
  // The calls on screen or near it.
  onNear: (ids: string[]) => void
) => {
  const viewId = ref('')
  const isAtEnd = ref(false)
  // At the end when a call came: stays there while its text loads.
  let isFollowing = false

  const scroller = () => root.value?.closest('main') ?? null
  const blocks = () => Array.from(root.value?.querySelectorAll<HTMLElement>('[data-turn]') ?? [])
  const blockOf = (id: string) => blocks().find((el) => idsOf(el).includes(id))

  const update = () => {
    const all = blocks()
    if (!all.length) return
    const main = scroller()
    const box = main?.getBoundingClientRect()
    const [top, bottom] = [box?.top ?? 0, box?.bottom ?? 0]
    const rects = all.map((el) => el.getBoundingClientRect())
    // The last calls never reach the top.
    const isBottom = !!main?.scrollTop && main.scrollTop + main.clientHeight >= main.scrollHeight - 2
    const read = rects.map((r) => r.top <= top + TOP_PX + 40).lastIndexOf(true)
    viewId.value = idsOf(isBottom ? all.at(-1)! : all[Math.max(0, read)])[0]
    isAtEnd.value = rects.at(-1)!.bottom <= bottom + 40
    onNear(
      all.filter((_, i) => rects[i].bottom >= top - AHEAD_PX && rects[i].top <= bottom + AHEAD_PX)
        .flatMap(idsOf)
    )
  }

  let frame = 0
  const schedule = () => {
    frame ||= requestAnimationFrame(() => {
      frame = 0
      update()
    })
  }
  onScopeDispose(() => cancelAnimationFrame(frame))
  useEventListener(scroller, 'scroll', schedule, { passive: true })
  // Not `scroll`: that comes from the growing text too.
  useEventListener(scroller, ['wheel', 'touchmove', 'keydown', 'pointerdown'], () => (isFollowing = false), { passive: true })

  const toCall = async (id: string) => {
    await nextTick()
    const main = scroller()
    const el = blockOf(id)
    if (!el || !main) return
    main.scrollTop += el.getBoundingClientRect().top - main.getBoundingClientRect().top - TOP_PX
    update()
  }
  const toEnd = async () => {
    await nextTick()
    const last = blocks().at(-1)
    const main = scroller()
    if (!last || !main) return
    main.scrollTop += last.getBoundingClientRect().bottom - main.getBoundingClientRect().bottom + 24
    update()
  }

  const follow = () => {
    isFollowing = true
    return toEnd()
  }
  // The text grows as it loads.
  useResizeObserver(root, () => (isFollowing ? toEnd() : schedule()))

  return { viewId, isAtEnd, update, toCall, follow, blockOf }
}
