<script lang="ts">
// Every page makes the menu anew. The strip the pointer has open stays open on
// the next page, until the pointer leaves it. A mouse only: a finger rests nowhere.
let isUnderPointer = false
</script>

<script lang="ts" setup>
import { useEventListener, useMediaQuery } from '@vueuse/core'
import { storeToRefs } from 'pinia'
import { computed, nextTick, onUnmounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useServerUpdateStore } from '@/entities/server-update/lib'
import { isCommandPaletteOpen, paletteKeyCaption } from '@/shared/lib/command-palette'
import { useEventsStore, useProfileStore, useSettingsStore } from '@/shared/stores'
import { LocalStorageKeys, RouteName } from '@/shared/types'
import { IconSvg, ProjectAvatar } from '@/shared/ui'
import { useLiveState, useSidebarDrawer } from '../layout-sidebar'
import { ProjectMenu, UserMenu, useMenu, warmUpProjects, warmUpUser } from '../menu'
import { CALM_OBSERVE, CALM_TYPES } from './calm-layout'
import CalmMenuLink from './calm-menu-link.vue'

// The menu of «Calm»: 264 px, or a strip of 56 px that slides out over the
// page under the pointer or the keyboard. On a phone, a drawer.
const settings = useSettingsStore()
const { isAuthEnabled, isVisibleEventCounts, apiVersion } = storeToRefs(settings)
const events = useEventsStore()
const { isMultipleProjects, activeProject, hasNewElsewhere } = storeToRefs(events)
const { profile } = storeToRefs(useProfileStore())
const { hasAttention, attentionText } = storeToRefs(useServerUpdateStore())
const live = useLiveState()
const menu = useMenu()
const route = useRoute()

const observe = computed(() => CALM_OBSERVE.filter(menu.isShown))
const types = computed(() => CALM_TYPES.filter(menu.isShown))

// The same choice as today's menu keeps; here the menu is open until folded.
const isFolded = ref(window.localStorage?.getItem(LocalStorageKeys.SidebarCollapsed) === 'true')
const toggleFold = () => {
  isFolded.value = !isFolded.value
  window.localStorage?.setItem(LocalStorageKeys.SidebarCollapsed, String(isFolded.value))
}

const isPointerKept = ref(isUnderPointer)
const onPointer = (isIn: boolean, e?: PointerEvent) => {
  isUnderPointer = isIn && e?.pointerType === 'mouse'
  if (!isIn) isPointerKept.value = false
}

const projectButton = ref<HTMLElement | undefined>()
const userButton = ref<HTMLElement | undefined>()
const isProjects = ref(false)
const isUser = ref(false)
const projectLabel = computed(
  () =>
    `Project: ${activeProject.value?.name ?? ''}. Switch project${hasNewElsewhere.value ? ', new events in other projects' : ''}`
)

// Phone: the burger of the header opens it, Esc, a tap beside it or a new page
// closes it.
const isPhone = useMediaQuery('(max-width: 700px)')
const drawer = useSidebarDrawer()
const isDrawer = computed(() => isPhone.value && drawer.isOpen.value)
const root = ref<HTMLElement | undefined>()
// The pointer may be gone before the new menu was there: no `leave` comes then.
useEventListener(document, ['pointermove', 'pointerdown'], (e: PointerEvent) => {
  if (isPointerKept.value && !root.value?.contains(e.target as Node)) onPointer(false)
})
// Or it went straight out of the window.
useEventListener(document.documentElement, 'pointerleave', () => onPointer(false))
const close = async (returnFocus = true) => {
  const opener = drawer.close()
  if (!returnFocus) return
  await nextTick()
  opener?.focus()
}
watch(isDrawer, async (open) => {
  // Other handlers of Esc leave the key to the open menu.
  document.documentElement.classList.toggle('sidebar-overlay', open)
  if (!open) return
  await nextTick()
  root.value?.querySelector<HTMLElement>('a, button')?.focus()
})
watch(isPhone, (phone) => !phone && drawer.close())
watch(() => route.fullPath, () => close(false))
onUnmounted(() => {
  drawer.close()
  document.documentElement.classList.remove('sidebar-overlay')
})
const onEsc = (e: KeyboardEvent) => {
  if (!isDrawer.value) return
  e.stopPropagation()
  close()
}

const liveLabel = computed(() =>
  live.state === 'paused' && events.newWhilePaused ? `Paused, ${events.newWhilePaused} new` : live.label
)
const pauseLabel = computed(() => (live.state === 'paused' ? 'Resume (P)' : 'Pause (P)'))
const paletteKey = paletteKeyCaption()
</script>

<template>
  <div
    v-if="isDrawer"
    class="calm-menu__backdrop"
    data-test="calm-backdrop"
    @click="close()"
  />
  <div
    ref="root"
    class="calm-menu"
    :class="{
      'calm-menu--folded': isFolded,
      'calm-menu--held': isProjects || isUser || isPointerKept,
      'calm-menu--drawer': isDrawer
    }"
    @keydown.esc="onEsc"
    @pointerenter="onPointer(true, $event)"
    @pointerleave="onPointer(false)"
  >
    <nav
      class="calm-menu__box"
      aria-label="Main"
    >
      <div class="calm-menu__logo">
        <RouterLink
          :to="{ name: RouteName.Home }"
          title="All events"
          aria-label="Buggregator, all events"
        >
          <IconSvg
            class="calm-menu__logo-full"
            name="logo"
          />
          <IconSvg
            class="calm-menu__logo-mark"
            name="logo-short"
          />
        </RouterLink>
      </div>

      <div class="calm-menu__top">
        <button
          v-if="activeProject && isMultipleProjects"
          ref="projectButton"
          type="button"
          class="calm-menu__project"
          aria-haspopup="menu"
          :aria-expanded="isProjects"
          :aria-label="projectLabel"
          :title="activeProject.name"
          data-test="project-switcher"
          @pointerenter="warmUpProjects"
          @focus="warmUpProjects"
          @click="isProjects = !isProjects"
        >
          <ProjectAvatar
            :project-key="activeProject.key"
            :size="22"
          />
          <span
            v-if="hasNewElsewhere"
            class="calm-menu__project-dot"
            aria-hidden="true"
          />
          <span class="calm-item__word calm-menu__project-name">{{ activeProject.name }}</span>
          <IconSvg
            class="calm-menu__chevron"
            name="chevron-down"
          />
        </button>
        <button
          type="button"
          class="calm-item"
          :title="`Go to… (${paletteKey})`"
          aria-label="Go to a page, project, setting or action"
          aria-keyshortcuts="Control+K Meta+K"
          aria-haspopup="dialog"
          data-test="open-palette"
          @click="isCommandPaletteOpen = true"
        >
          <span class="calm-item__icon"><IconSvg name="search" /></span>
          <span class="calm-item__word">Go to…</span>
          <kbd class="calm-menu__key">{{ paletteKey }}</kbd>
        </button>
        <CalmMenuLink
          id="home"
          :menu="menu"
          :counted="isVisibleEventCounts"
        />
      </div>

      <div class="calm-menu__scroll">
        <div
          v-if="observe.length"
          role="group"
          aria-labelledby="calm-observe"
        >
          <p
            id="calm-observe"
            class="calm-menu__heading"
          >
            Observe
          </p>
          <CalmMenuLink
            v-for="id in observe"
            :id="id"
            :key="id"
            :menu="menu"
            :counted="isVisibleEventCounts"
          />
        </div>
        <div
          v-if="types.length"
          class="calm-menu__types"
          role="group"
          aria-labelledby="calm-types"
        >
          <p
            id="calm-types"
            class="calm-menu__heading"
          >
            Events by type
          </p>
          <div class="calm-menu__two">
            <CalmMenuLink
              v-for="id in types"
              :id="id"
              :key="id"
              :menu="menu"
              short
              :counted="isVisibleEventCounts"
            />
          </div>
        </div>
      </div>

      <div class="calm-menu__foot">
        <div class="calm-menu__two">
          <CalmMenuLink
            id="favorites"
            :menu="menu"
            :counted="isVisibleEventCounts"
          />
          <CalmMenuLink
            id="settings"
            :menu="menu"
            :dot="hasAttention ? attentionText : undefined"
          />
        </div>
        <button
          v-if="isAuthEnabled && profile"
          ref="userButton"
          type="button"
          class="calm-item"
          aria-haspopup="menu"
          :aria-expanded="isUser"
          aria-label="Your account"
          title="Your account"
          @pointerenter="warmUpUser"
          @focus="warmUpUser"
          @click="isUser = !isUser"
        >
          <span class="calm-item__icon"><IconSvg name="user" /></span>
          <span class="calm-item__word">{{ profile.username || profile.email }}</span>
          <IconSvg
            class="calm-menu__chevron"
            name="chevron-down"
          />
        </button>
        <div class="calm-menu__live">
          <span
            class="calm-menu__dot"
            :class="`calm-menu__dot--${live.state}`"
            :title="live.text"
          />
          <span
            class="calm-item__word calm-menu__live-word"
            role="status"
          >
            {{ liveLabel }} <span
              v-if="live.isLive"
              class="calm-menu__version"
            >{{ apiVersion }}</span>
          </span>
          <button
            type="button"
            class="calm-icon-button calm-menu__extra"
            :aria-label="pauseLabel"
            :title="pauseLabel"
            :aria-disabled="!live.isUp || undefined"
            data-test="live-control"
            @click="live.isUp && events.togglePause()"
          >
            <IconSvg :name="live.state === 'paused' ? 'play' : 'pause'" />
          </button>
          <button
            type="button"
            class="calm-icon-button calm-menu__extra calm-menu__fold"
            :aria-label="isFolded ? 'Keep the menu open' : 'Fold the menu'"
            :title="isFolded ? 'Keep the menu open' : 'Fold the menu'"
            :aria-pressed="isFolded"
            data-test="calm-fold"
            @click="toggleFold"
          >
            <IconSvg name="sidebar-left" />
          </button>
        </div>
      </div>
    </nav>

    <ProjectMenu
      v-if="isProjects"
      :anchor="projectButton"
      placement="bottom-start"
      @close="isProjects = false"
    />
    <UserMenu
      v-if="isUser"
      :anchor="userButton"
      placement="top-start"
      @close="isUser = false"
    />
  </div>
</template>

<style lang="scss" src="./calm-menu.scss"></style>
