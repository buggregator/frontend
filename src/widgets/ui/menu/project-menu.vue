<script lang="ts" setup>
import { flip, shift, useFloating, type Placement } from '@floating-ui/vue'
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
// the screen.
const { floatingStyles } = useFloating(toRef(props, 'anchor'), projectMenu, {
  placement: props.placement,
  strategy: 'fixed',
  middleware: [flip({ fallbackPlacements: ['bottom-start'] }), shift({ padding: 8 })]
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
      class="layout-sidebar__dropdown-items"
      :style="floatingStyles"
      @keydown="onKeydown"
    >
      <button
        v-for="project in projectChoices"
        :key="project.key"
        class="layout-sidebar__dropdown-item"
        role="menuitemradio"
        :title="project.name"
        :aria-checked="activeProject.key === project.key ? 'true' : 'false'"
        :aria-current="activeProject.key === project.key ? 'true' : undefined"
        :class="{
          'layout-sidebar__dropdown-item--active': activeProject.key === project.key
        }"
        tabindex="-1"
        @click="setProject(project.key)"
      >
        <ProjectAvatar
          class="layout-sidebar__project"
          :project-key="project.key"
        />

        <div class="layout-sidebar__dropdown-item-text">
          <span
            v-if="!keyRepeatsName(project)"
            class="layout-sidebar__dropdown-item-text-key"
          >
            {{ project.key }}
          </span>
          {{ project.name }}
        </div>

        <span
          v-if="newCountOf(project.key)"
          class="layout-sidebar__project-new"
          data-test="project-new"
          :aria-label="`${newCountOf(project.key)} new`"
        >{{ newCountText(newCountOf(project.key)) }}</span>

        <IconSvg
          v-if="activeProject.key === project.key"
          class="layout-sidebar__dropdown-item-check"
          data-test="project-current"
          name="check"
        />
      </button>
      <p
        class="layout-sidebar__dropdown-hint"
        aria-hidden="true"
      >
        ↑↓ choose · Enter open · Esc close
      </p>
    </div>
  </Teleport>
</template>

<style lang="scss" scoped>
.layout-sidebar__project-new {
  @apply ml-auto px-1.5 rounded-full flex-shrink-0;
  @apply text-2xs font-medium tabular-nums;
  @apply bg-blue-600 text-white dark:bg-blue-400 dark:text-gray-900;
}

.layout-sidebar__dropdown-hint {
  @apply px-4 py-2 text-2xs text-gray-500 dark:text-gray-400;
}

.layout-sidebar__dropdown-items {
  @apply z-popover;
  @apply divide-y divide-gray-100 dark:divide-gray-700;
  @apply rounded-lg shadow-xl;
  @apply min-w-60;
  @apply border border-gray-200 dark:border-gray-700;
  @apply bg-white dark:bg-gray-800;
}

.layout-sidebar__dropdown-item {
  @apply px-4 py-2.5;
  @apply text-sm;
  @apply cursor-pointer;
  @apply bg-white dark:bg-gray-800;
  @apply hover:bg-gray-50 dark:hover:bg-gray-700;
  @apply flex gap-3 items-center text-left w-full;
  @apply transition-colors;

  &:first-child {
    @apply rounded-t-lg;
  }

  &:last-child {
    @apply rounded-b-lg;
  }
}

.layout-sidebar__dropdown-item--active {
  @apply font-medium;
  @apply bg-gray-50 dark:bg-gray-700;
}

.layout-sidebar__dropdown-item-check {
  @apply w-4 h-4 ml-auto flex-shrink-0;
  @apply text-blue-600 dark:text-blue-400;
}

.layout-sidebar__dropdown-item-text {
  @apply flex flex-col;
}

.layout-sidebar__dropdown-item-text-key {
  @apply text-2xs uppercase font-normal -mt-0.5;
  @apply text-gray-500 dark:text-gray-400;
}

.layout-sidebar__project {
  @apply h-7 w-7;
}
</style>
