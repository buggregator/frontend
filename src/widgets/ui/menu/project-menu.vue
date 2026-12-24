<script lang="ts" setup>
import { flip, shift, size, useFloating, type Placement } from '@floating-ui/vue'
import { onClickOutside } from '@vueuse/core'
import { storeToRefs } from 'pinia'
import { nextTick, onMounted, ref, toRef } from 'vue'
import { useMenuKeys } from '@/shared/lib/use-menu-keys'
import { ALL_PROJECTS, useEventsStore } from '@/shared/stores'
import { IconSvg, ProjectAvatar } from '@/shared/ui'

// The list of projects, opened by the switcher of a menu (`anchor`). It lives
// in <body>: above the page header whatever the shell does (#6795), and out of
// the menu's overflow.
const props = withDefaults(
  defineProps<{ anchor?: HTMLElement; placement?: Placement }>(),
  { anchor: undefined, placement: 'right-start' }
)
const emit = defineEmits<{ close: [] }>()

const eventsStore = useEventsStore()
const { projectChoices, activeProject, newCountOf } = storeToRefs(eventsStore)

const projectMenu = ref<HTMLElement | undefined>()

const close = async (returnFocus = true) => {
  emit('close')
  if (returnFocus) {
    await nextTick()
    props.anchor?.focus()
  }
}

const { onKeydown, focusCurrent } = useMenuKeys(projectMenu, () => close())
onMounted(focusCurrent)
onClickOutside(projectMenu, () => close(false), { ignore: [toRef(props, 'anchor')] })

// On a phone there is no room on the right: the list opens below, kept inside
// the screen. A long list ends above the edge of the window and scrolls.
const { floatingStyles } = useFloating(toRef(props, 'anchor'), projectMenu, {
  placement: props.placement,
  strategy: 'fixed',
  middleware: [
    flip({ fallbackPlacements: ['bottom-start'] }),
    shift({ padding: 8 }),
    size({
      padding: 8,
      apply: ({ availableHeight, elements }) => {
        elements.floating.style.maxHeight = `${Math.max(120, availableHeight)}px`
      }
    })
  ]
})

const setProject = (projectKey: string) => {
  eventsStore.setActiveProjectKey(projectKey)
  close()
}

// The key line under a project's name only when it says something new.
const keyRepeatsName = (project: { key: string; name: string }) =>
  project.key === ALL_PROJECTS || project.key.toLowerCase() === project.name.toLowerCase()

const newCountText = (n: number) => (n > 99 ? '99+' : String(n))
</script>

<template>
  <Teleport to="body">
    <div
      ref="projectMenu"
      role="menu"
      aria-label="Project list"
      class="menu-popup"
      :style="floatingStyles"
      @keydown="onKeydown"
    >
      <button
        v-for="project in projectChoices"
        :key="project.key"
        class="menu-popup__item"
        role="menuitemradio"
        :title="project.name"
        :aria-checked="activeProject.key === project.key ? 'true' : 'false'"
        :aria-current="activeProject.key === project.key ? 'true' : undefined"
        :class="{
          'project-menu__item--active': activeProject.key === project.key
        }"
        tabindex="-1"
        @click="setProject(project.key)"
      >
        <ProjectAvatar
          class="project-menu__avatar"
          :project-key="project.key"
        />

        <span class="project-menu__name">{{ project.name }}</span>
        <span
          v-if="!keyRepeatsName(project)"
          class="project-menu__key"
        >{{ project.key }}</span>

        <span
          v-if="newCountOf(project.key)"
          class="project-menu__new"
          data-test="project-new"
          :aria-label="`${newCountOf(project.key)} new`"
        >{{ newCountText(newCountOf(project.key)) }}</span>

        <IconSvg
          v-if="activeProject.key === project.key"
          class="project-menu__check"
          data-test="project-current"
          name="check"
        />
      </button>
      <p
        class="project-menu__hint"
        aria-hidden="true"
      >
        ↑↓ choose · Enter open · Esc close
      </p>
    </div>
  </Teleport>
</template>

<style lang="scss" scoped src="./menu-popup.scss"></style>

<style lang="scss" scoped>
.project-menu__item--active,
.project-menu__item--active:hover {
  background: var(--chosen);
  color: var(--on-chosen);
  font-weight: 500;
}

.project-menu__avatar {
  flex: none;
  width: 20px;
  height: 20px;
}

.project-menu__name,
.project-menu__key {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.project-menu__key {
  @apply font-mono;

  flex: 0 2 auto;
  min-width: 24px;
  color: var(--text-3);
  font-size: 11.5px;
  font-weight: 400;
}

.project-menu__new {
  @apply tabular-nums;

  flex: none;
  margin-left: auto;
  padding: 0 6px;
  border-radius: 9px;
  background: var(--look);
  color: var(--on-look);
  font-size: 11.5px;
  font-weight: 500;
  line-height: 17px;
}

.project-menu__check {
  flex: none;
  width: 16px;
  height: 16px;
  margin-left: auto;
}

.project-menu__new + .project-menu__check {
  margin-left: 0;
}

.project-menu__hint {
  padding: 6px 8px 4px;
  color: var(--text-3);
  font-size: 12px;

  @media (max-width: 700px) {
    display: none;
  }
}
</style>
