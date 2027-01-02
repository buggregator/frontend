<script lang="ts" setup>
import { storeToRefs } from 'pinia'
import { computed, defineAsyncComponent, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useServerUpdateStore } from '@/entities/server-update/lib'
import { isCommandPaletteOpen, paletteKeyCaption } from '@/shared/lib/command-palette'
import { lazyWindow } from '@/shared/lib/lazy-window'
import { useEventsStore, useProfileStore, useSettingsStore } from '@/shared/stores'
import { RouteName } from '@/shared/types'
import { IconSvg, ProjectAvatar } from '@/shared/ui'
import { menuEntry, ProjectMenu, UserMenu, warmUpProjects, warmUpUser, type useMenu } from '../menu'
import { pageNameOf, type ShownWord } from './use-desk-words'
import { useFitting } from './use-fitting'

// Comes when it is opened: the first load does without it.
const DeskWordList = lazyWindow(() => import('./desk-word-list.vue').then((m) => m.default))

// The menu of «Desk»: one line of words. What does not fit is under «More».
const props = defineProps<{ words: ShownWord[]; waiting: ShownWord[]; menu: ReturnType<typeof useMenu> }>()

const route = useRoute()
const { isAuthEnabled } = storeToRefs(useSettingsStore())
const { isMultipleProjects, activeProject, hasNewElsewhere } = storeToRefs(useEventsStore())
const { profile } = storeToRefs(useProfileStore())
const update = useServerUpdateStore()
const { hasAttention, attentionText } = storeToRefs(update)
const UpdatePill = defineAsyncComponent(() => import('../update-progress').then((m) => m.UpdatePill))

const line = ref<HTMLElement>()
const cap = (n: number) => (n > 99 ? '99+' : String(n))
const hidden = useFitting(
  line,
  computed(() => props.words),
  () => props.words.map((w) => `${w.id}${w.isActive ? '!' : ''}${cap(w.fresh).length}`).join()
)
const more = computed(() => props.words.filter(({ id }) => hidden.value.includes(id)))
const moreFresh = computed(() => more.value.reduce((n, { fresh }) => n + fresh, 0))
const hint = (word: ShownWord) => (word.fresh ? `${word.label}, ${word.fresh} new` : undefined)

type Open = '' | 'project' | 'user' | 'more' | 'waiting' | 'words'
const open = ref<Open>('')
const toggle = (what: Open) => (open.value = open.value === what ? '' : what)
watch(() => route.fullPath, () => (open.value = ''))
const anchors: Partial<Record<Open, HTMLElement>> = {}
const anchor = (what: Open) => (el: unknown) => (anchors[what] = (el as HTMLElement | null) ?? undefined)

const pageName = computed(() => pageNameOf(props.words, route) || 'Menu')
// On a phone the words are behind the name of the page, and so are these two.
const allWords = computed<ShownWord[]>(() => [
  ...props.words,
  ...props.waiting,
  ...(['favorites', 'settings'] as const).map((id) => ({
    id,
    label: menuEntry(id).label,
    group: 9,
    to: menuEntry(id).to,
    icon: menuEntry(id).icon,
    fresh: 0,
    isActive: props.menu.isActive(id)
  }))
])
const initials = computed(() =>
  (profile.value?.username || profile.value?.email || '')
    .split(/[\s._@-]+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')
)
const settingsHint = computed(() => (hasAttention.value ? `Settings, ${attentionText.value}` : 'Settings'))
const paletteKey = paletteKeyCaption()
</script>

<template>
  <header class="desk-top">
    <RouterLink
      :to="{ name: RouteName.Home }"
      class="desk-top__logo"
      title="Stream"
      aria-label="Buggregator, to the stream"
    >
      <IconSvg name="logo-short" />
    </RouterLink>
    <button
      v-if="activeProject && isMultipleProjects"
      :ref="anchor('project')"
      type="button"
      class="desk-top__project"
      aria-haspopup="menu"
      :aria-expanded="open === 'project'"
      :aria-label="`Project: ${activeProject.name}. Switch project${hasNewElsewhere ? ', new events in other projects' : ''}`"
      :title="activeProject.name"
      data-test="project-switcher"
      @pointerenter="warmUpProjects"
      @focus="warmUpProjects"
      @click="toggle('project')"
    >
      <ProjectAvatar
        :project-key="activeProject.key"
        :size="18"
      />
      <span class="desk-top__project-name">{{ activeProject.name }}</span>
      <span
        v-if="hasNewElsewhere"
        class="desk-top__dot"
        aria-hidden="true"
      />
      <IconSvg
        class="desk-top__chevron"
        name="chevron-down"
      />
    </button>

    <button
      :ref="anchor('words')"
      type="button"
      class="desk-top__page"
      aria-haspopup="menu"
      :aria-expanded="open === 'words'"
      data-test="desk-words"
      @click="toggle('words')"
    >
      {{ pageName }}<IconSvg
        class="desk-top__chevron"
        name="chevron-down"
      />
    </button>

    <nav
      ref="line"
      class="desk-top__words"
      aria-label="Main"
    >
      <template
        v-for="(word, i) in words"
        :key="word.id"
      >
        <RouterLink
          v-if="!hidden.includes(word.id)"
          :to="word.to"
          class="desk-word"
          :class="{ 'desk-word--apart': i > 0 && word.group !== words[i - 1].group }"
          :aria-current="word.isActive ? 'page' : undefined"
          :aria-label="hint(word)"
          :data-word="word.id"
          :data-test="`desk-${word.id}`"
        >
          {{ word.label }}<span
            v-if="word.fresh"
            class="desk-word__new"
          >{{ cap(word.fresh) }}</span>
        </RouterLink>
      </template>
      <button
        v-show="more.length"
        :ref="anchor('more')"
        type="button"
        class="desk-word"
        aria-haspopup="menu"
        :aria-expanded="open === 'more'"
        data-test="desk-more"
        @click="toggle('more')"
      >
        More<span
          v-if="moreFresh"
          class="desk-word__new"
        >{{ cap(moreFresh) }}</span>
        <IconSvg
          class="desk-top__chevron"
          name="chevron-down"
        />
      </button>
      <button
        v-if="waiting.length"
        :ref="anchor('waiting')"
        type="button"
        class="desk-icon"
        title="What else can send data"
        aria-label="What else can send data"
        aria-haspopup="menu"
        :aria-expanded="open === 'waiting'"
        data-test="desk-waiting"
        @click="toggle('waiting')"
      >
        <IconSvg name="plus" />
      </button>
      <span data-end />
    </nav>

    <UpdatePill v-if="update.isActive" />
    <button
      type="button"
      class="desk-icon desk-top__go"
      :title="`Go to… (${paletteKey})`"
      aria-label="Go to a page, project, setting or action"
      aria-keyshortcuts="Control+K Meta+K"
      aria-haspopup="dialog"
      data-test="open-palette"
      @click="isCommandPaletteOpen = true"
    >
      <IconSvg name="search" />
      <kbd class="desk-top__key">{{ paletteKey }}</kbd>
    </button>
    <RouterLink
      :to="menuEntry('favorites').to"
      class="desk-icon desk-top__wide"
      title="Favorites (F)"
      aria-label="Favorites"
      :aria-current="menu.isActive('favorites') ? 'page' : undefined"
    >
      <IconSvg name="star" />
    </RouterLink>
    <RouterLink
      :to="menuEntry('settings').to"
      class="desk-icon desk-top__wide"
      :title="settingsHint"
      :aria-label="settingsHint"
      :aria-current="menu.isActive('settings') ? 'page' : undefined"
    >
      <IconSvg name="settings" />
      <span
        v-if="hasAttention"
        class="desk-top__dot"
        aria-hidden="true"
      />
    </RouterLink>
    <button
      v-if="isAuthEnabled && profile"
      :ref="anchor('user')"
      type="button"
      class="desk-top__user"
      aria-haspopup="menu"
      :aria-expanded="open === 'user'"
      aria-label="Your account"
      :title="profile.username || profile.email"
      @pointerenter="warmUpUser"
      @focus="warmUpUser"
      @click="toggle('user')"
    >
      {{ initials }}
    </button>

    <ProjectMenu
      v-if="open === 'project'"
      :anchor="anchors.project"
      placement="bottom-start"
      @close="open = ''"
    />
    <UserMenu
      v-if="open === 'user'"
      :anchor="anchors.user"
      placement="bottom-end"
      @close="open = ''"
    />
    <DeskWordList
      v-if="open === 'more'"
      :words="more"
      label="More pages"
      :anchor="anchors.more"
      @close="open = ''"
    />
    <DeskWordList
      v-if="open === 'waiting'"
      :words="waiting"
      label="What else can send data"
      title="Ready, nothing sent yet"
      note="A word joins the menu when its first event comes."
      :anchor="anchors.waiting"
      @close="open = ''"
    />
    <DeskWordList
      v-if="open === 'words'"
      :words="allWords"
      label="All pages"
      :anchor="anchors.words"
      sheet
      @close="open = ''"
    />
  </header>
</template>

<style lang="scss" src="./desk-top.scss"></style>
