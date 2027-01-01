<script lang="ts" setup>
import { useElementSize, useMediaQuery } from '@vueuse/core'
import { storeToRefs } from 'pinia'
import { computed, defineAsyncComponent, nextTick, provide, reactive, ref, shallowReactive, shallowRef, watch } from 'vue'
import { RouterView, useRouter, type RouteLocationNormalizedLoaded, type RouteLocationResolved } from 'vue-router'
import { useServerUpdateStore } from '@/entities/server-update/lib'
import { type Pane, type PaneList, type PaneName, type PaneOffer, providePageSides, type PageSides } from '@/shared/lib/shell'
import { useEventsStore } from '@/shared/stores'
import { useConnectionStore } from '@/shared/stores/connections'
import type { EventId } from '@/shared/types'
import { useStreamPrefs } from '../event-stream/use-stream-prefs'
import { useMenu } from '../menu'
import { ShellOverlays, useShellFeed } from '../shell-parts'
import { DESK } from './desk-context'
import DeskEmpty from './desk-empty.vue'
import { idOf, placeOf } from './desk-layout'
import DeskPane from './desk-pane.vue'
import DeskSplit from './desk-split.vue'
import DeskTop from './desk-top.vue'
import { nextOf, nextOfRow } from './next-offer'
import { useDeskKeys } from './use-desk-keys'
import { useDeskPlaces } from './use-desk-places'
import { ENTRY_IS_THERE, pageNameOf, useDeskWords } from './use-desk-words'
import { useListEdge } from './use-list-edge'
import { useOpenAgain } from './use-open-again'
import { useWordKeys } from './use-word-keys'

// «Desk» (design #12460): one line of words on top, the list on the left, what
// is opened from it on the right. The list stays while the right side changes.
useShellFeed()
const router = useRouter()
const { route, place, list, load, setList } = useDeskPlaces()

// The word of the list stays marked whatever is opened from it.
const marked = computed(() => (place.value === 'detail' && list.value ? list.value : route.value))
const menu = useMenu(
  reactive({ name: computed(() => marked.value.name), params: computed(() => marked.value.params) })
)
const { words, waiting, isThere } = useDeskWords(menu)
provide(ENTRY_IS_THERE, isThere)
useWordKeys(words)

const { isLostWS } = storeToRefs(useConnectionStore())
const update = useServerUpdateStore()
const UpdateRestartStrip = defineAsyncComponent(() =>
  import('../update-progress').then((m) => m.UpdateRestartStrip)
)

const isPhone = useMediaQuery('(max-width: 700px)')
const hasList = computed(() => !!list.value && (place.value === 'list' || place.value === 'detail'))

// ---- the right side: the address, or the first of the list by itself ----
const paneList = shallowRef<PaneList>()
const isHeadless = ref(false)
const passive = shallowRef<RouteLocationNormalizedLoaded>()
// An opened event stands beside the list again; closed, the list is wide as before.
const { wide } = useStreamPrefs()
const isWide = computed(
  () => wide.value && !isPhone.value && place.value === 'list' && !!paneList.value?.canBeWide
)
const isBeside = computed(() => !isPhone.value && !isWide.value)
const isPassive = computed(() => place.value === 'list' && !!passive.value && isBeside.value)
const detail = computed(() => (place.value === 'detail' ? route.value : isPassive.value ? passive.value : undefined))
const pageId = computed(() => detail.value && idOf(detail.value))
// The row of the list that stands for it: a trace, while a part of it is open.
const traceOf = shallowReactive(new Map<string, string>())
const openId = computed(() => {
  const id = pageId.value
  const trace = id && traceOf.get(id)
  const has = (one: string) => !!paneList.value?.offers.some((offer) => offer.id === one)
  return trace && !has(id) && has(trace) ? trace : id
})

// It stays while it is in the list: a new event does not push it away.
let lastPick = 0
// The one picked last, its page may still be loading.
let held: string | undefined
const isOpening = ref(false)
watch(
  [paneList, place, () => list.value?.path, isWide],
  async ([shown, , path], [oldShown, , oldPath]) => {
    if (place.value !== 'list' || isWide.value) return
    const offers = shown?.offers ?? []
    if (path === oldPath && held && offers.some((offer) => offer.id === held)) return
    const next = path === oldPath && held ? nextOf(oldShown?.offers ?? [], held, offers) : undefined
    const first = next ?? offers[0]
    const pick = ++lastPick
    held = first?.id
    if (!first) {
      isOpening.value = false
      passive.value = undefined
      return
    }
    isOpening.value = true
    const loaded = await load(router.resolve(first.to).fullPath).catch(() => undefined)
    if (pick !== lastPick) return
    isOpening.value = false
    passive.value = loaded
    // Its page did not load: the next change of the list tries again.
    if (!loaded) held = undefined
  },
  { immediate: true }
)

// Nothing can be opened: the list says so over the whole width.
const isAlone = computed(
  () =>
    isWide.value ||
    place.value === 'list' &&
    (isHeadless.value || (!!paneList.value && !paneList.value.isLoading && !paneList.value.offers.length))
)
watch(hasList, (has) => {
  if (!has) isHeadless.value = false
})

// ---- the two panes ----
const listEl = ref<HTMLElement>()
const detailEl = ref<HTMLElement>()
const back = async () => {
  const id = openId.value
  const to = list.value?.fullPath ?? '/'
  // The entry before is the list: no second one, so Back does not return here.
  if (window.history.state?.back === to) {
    const isThere = new Promise<void>((done) => {
      const stop = router.afterEach(() => (stop(), done()))
    })
    router.back()
    await isThere
  } else await router.push(to)
  await nextTick()
  keys.focusList(id)
}
const keys = useDeskKeys({
  listEl,
  detailEl,
  list: paneList,
  openId,
  isPhone,
  isWide,
  canBeWide: computed(() => !!paneList.value?.canBeWide),
  toggleWide: () => toggleWide(),
  passive: computed(() => (isPassive.value ? passive.value?.fullPath : undefined)),
  back
})
// The event shown by itself in which the person has pressed something.
const touchedId = ref<string>()
const isAddressed = (name: PaneName) => (place.value === 'list') === (name === 'list')
// Opened by a link, or after a reload: the list comes after the event.
watch(listEl, (el) => {
  if (el && place.value === 'detail' && openId.value) keys.reveal(openId.value)
})
// After a reload the trace of an opened part is known later than the part.
watch([openId, pageId], ([row, id], [, before]) => {
  if (row && row !== id && id === before) keys.reveal(row)
})
const paneOf = (name: PaneName): Pane => ({
  name,
  width: useElementSize(name === 'list' ? listEl : detailEl, { width: 400, height: 0 }).width,
  openId,
  isWhole: computed(() => detail.value?.query.section === 'overview'),
  belong: (events, traceId) => events.forEach((id) => traceOf.set(id, traceId)),
  isBeside,
  list: paneList,
  isAddressed: computed(() => isAddressed(name)),
  isPicked: computed(() => isAddressed(name) || (!!openId.value && touchedId.value === openId.value)),
  ownsKey: name === 'list' ? keys.listOwns : keys.detailOwns
})
const listPane = paneOf('list')
const detailPane = paneOf('detail')

// Back beside the event, the row the keys stood on is the one that opens.
const toggleWide = async () => {
  if (isPhone.value) return
  if (isWide.value) {
    // The address first: the page shown by itself may write its own into it.
    const marked = paneList.value?.marked ? paneList.value.marked() : keys.markedLink()
    if (marked) await router.push(marked)
    wide.value = false
    return
  }
  const id = openId.value
  const inDetail = !!detailEl.value?.contains(document.activeElement)
  wide.value = true
  if (place.value === 'detail') await router.push(list.value?.fullPath ?? '/')
  await nextTick()
  if (inDetail) keys.focusList(id)
}
const edge = useListEdge()
const hasRoom = useMediaQuery('(min-width: 1024px)')
// Given here, above the pages: a page asks for them outside its own frame.
const sides: PageSides = {
  isOn: computed(() => place.value === 'full' && hasRoom.value),
  places: { list: shallowRef(null), detail: shallowRef(null) },
  used: { list: ref(0), detail: ref(0) }
}
providePageSides(sides)
const { width: listWidth, min, max, first } = edge
provide(DESK, {
  edge,
  sides,
  pageName: computed(() => pageNameOf(words.value, route.value)),
  isPhone, isHeadless, isAlone, isWide, toggleWide, hasDetail: computed(() => !!detail.value), step: keys.step, back })

// A filter or a search of the list keeps the event that is open.
const onListMove = (to: RouteLocationResolved) => {
  if (place.value !== 'detail' || placeOf(to) !== 'list' || to.path !== list.value?.path) return false
  setList(to as unknown as RouteLocationNormalizedLoaded)
  return true
}

// The server has them no more: a list it gave a moment before may still name one.
const dropped = new Set<string>()
// A clear by type or time removes here only what this browser has loaded.
let isByTime = false
let isElsewhere = false
// The one whose row is waited for: a delete is told once per project.
let awaited: string | undefined
// The open event was deleted, here or elsewhere: the next one takes its place.
useEventsStore().$onAction(({ name, args, store, after }) => {
  if (name === 'dropByIds') (args[0] as string[]).forEach((one) => dropped.add(one))
  if (name === 'removeByType' || (name === 'dropCleared' && !(args[1] as { uuids?: unknown }).uuids)) {
    isByTime = true
    isElsewhere = name === 'dropCleared'
    after(() => (isByTime = isElsewhere = false))
  }
  // Cleared elsewhere there is no «Undo»: what went here is gone for good, starred ones stay.
  if (name === 'removeByIds' && isElsewhere) {
    ;(args[0] as string[]).filter((one) => !store.lockedIds.includes(one as EventId)).forEach((one) => dropped.add(one))
  }
  if (name !== 'removeByIds' && name !== 'removeAll') return
  const id = pageId.value
  if (place.value !== 'detail' || !id) return
  // A part of an opened trace went: the trace itself is still there.
  const row = openId.value !== id ? paneList.value?.offers.find((offer) => offer.id === openId.value) : undefined
  const wasThere = store.has(id as EventId)
  const offers = paneList.value?.offers ?? []
  // The error a group leads to may be older than the events the browser has.
  const names = name === 'removeByIds' && !isByTime ? (args[0] as string[]) : undefined
  after(async () => {
    const there = new Set(store.allEvents().map(({ uuid }) => uuid))
    const isAsked = name === 'removeByIds' && (args[0] as string[]).includes(id)
    if (there.has(id) || !(wasThere || isAsked) || store.lockedIds.includes(id) || awaited === id) return
    const own = offers.find((offer) => offer.id === id)
    // With «Undo» on offer the server still has it, and would name it again.
    const isWaiting = store.clears.some((clear) => clear.ids.has(id as EventId))
    let next = row
    if (own?.group && (own.count ?? 1) > 1 && !isWaiting && !isPhone.value) {
      awaited = id
      next = await nextOfRow(paneList, own, dropped)
      if (awaited === id) awaited = undefined
      // The person has opened another one meanwhile.
      if (place.value !== 'detail' || pageId.value !== id) return
    }
    const isThere = (offer: PaneOffer) =>
      there.has(offer.id as EventId) || (!!offer.group && !!names && !names.includes(offer.id) && !dropped.has(offer.id))
    next ??= nextOf(offers, id, offers.filter((offer) => offer.id !== id && isThere(offer)))
    router.replace(next && !isPhone.value ? next.to : (list.value?.fullPath ?? '/'))
  })
})

useOpenAgain({
  opened: () =>
    pageId.value && detail.value
      ? { id: pageId.value, at: { page: detail.value, isPassive: isPassive.value, list: list.value?.path } }
      : undefined,
  open: (id, at) => {
    // The person is somewhere else by now.
    if (!hasList.value || isWide.value || list.value?.path !== at.list) return
    if (place.value === 'list' && at.isPassive) {
      lastPick++
      held = id
      passive.value = at.page
    } else router[place.value === 'list' ? 'push' : 'replace'](at.page.fullPath)
  }
})

// On a phone one of them is seen: the focus goes along.
watch(place, async (to, from) => {
  if (!isPhone.value || to !== 'detail' || from !== 'list') return
  await nextTick()
  keys.focusDetail()
})

const isBehind = computed(() => isPhone.value && place.value === 'detail')
const skip = () => (document.getElementById('main-content') ?? listEl.value)?.focus()
</script>

<template>
  <div class="desk">
    <a
      href="#main-content"
      class="desk__skip"
      @click.prevent="skip"
    >Skip to content</a>
    <DeskTop
      v-show="!isBehind"
      :words="words"
      :waiting="waiting"
      :menu="menu"
    />
    <UpdateRestartStrip v-if="update.phase === 'restarting'" />
    <p
      v-else-if="isLostWS"
      class="desk__lost"
      role="alert"
    >
      No connection to the server. New events will show when it is back; it is tried again by itself.
    </p>

    <div class="desk__body">
      <template v-if="hasList && list">
        <section
          id="desk-list"
          ref="listEl"
          class="desk__list"
          :class="{ 'desk__list--alone': isAlone }"
          :style="isAlone || isPhone ? undefined : { width: `${listWidth}px` }"
          :role="isAlone || isPhone ? 'main' : undefined"
          aria-label="List"
          :inert="isBehind"
          tabindex="-1"
        >
          <DeskPane
            :route="list"
            :pane="listPane"
            :on-own-move="onListMove"
          />
        </section>
        <template v-if="!isAlone">
          <DeskSplit
            v-if="!isPhone"
            v-model="listWidth"
            :min="min"
            :max="max"
            :first="first"
          />
          <div
            v-if="detail"
            ref="detailEl"
            class="desk__detail"
            @click.capture="touchedId = openId"
          >
            <DeskPane
              :route="detail"
              :pane="detailPane"
            />
          </div>
          <DeskEmpty
            v-else-if="!isPhone"
            :is-loading="isOpening || !!paneList?.isLoading"
          />
        </template>
      </template>
      <RouterView v-else-if="place === 'full'" />
    </div>
    <ShellOverlays />
  </div>
</template>
