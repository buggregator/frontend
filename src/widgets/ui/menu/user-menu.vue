<script lang="ts" setup>
import { flip, shift, useFloating, type Placement } from '@floating-ui/vue'
import { onClickOutside } from '@vueuse/core'
import { storeToRefs } from 'pinia'
import { computed, nextTick, onMounted, ref, toRef } from 'vue'
import { useRouter } from 'vue-router'
import { useMenuKeys } from '@/shared/lib/use-menu-keys'
import { useProfileStore } from '@/shared/stores'
import { RouteName } from '@/shared/types'
import { IconSvg } from '@/shared/ui'

// Who is signed in, the audit log and the way out: opened by the person's
// button in a menu (`anchor`, which gets the focus back). It opens beside
// `place`, or beside the button. In <body>, as the list of projects.
const props = withDefaults(
  defineProps<{ anchor?: HTMLElement; place?: HTMLElement; placement?: Placement }>(),
  { anchor: undefined, place: undefined, placement: 'right' }
)
const emit = defineEmits<{ close: [] }>()

const profileStore = useProfileStore()
const { profile, isAdmin } = storeToRefs(profileStore)
const router = useRouter()

// Some providers send no email, some no name: the line that would repeat the
// other is left out.
const profileName = computed(() => profile.value?.username || profile.value?.email || '')
const profileEmail = computed(() => {
  const email = profile.value?.email || ''
  return email && email !== profileName.value ? email : ''
})

const userMenu = ref<HTMLElement | undefined>()

const closeProfile = async (returnFocus = true) => {
  emit('close')
  if (returnFocus) {
    await nextTick()
    props.anchor?.focus()
  }
}

const { onKeydown, focusCurrent } = useMenuKeys(userMenu, () => closeProfile())
onMounted(focusCurrent)
onClickOutside(userMenu, () => closeProfile(false), { ignore: [toRef(props, 'anchor')] })

// No room on the right (a phone): above, for the button is at the bottom.
const { floatingStyles } = useFloating(computed(() => props.place ?? props.anchor), userMenu, {
  placement: props.placement,
  strategy: 'fixed',
  middleware: [flip({ fallbackPlacements: ['top-start'] }), shift({ padding: 8 })]
})

const logout = async () => {
  emit('close')
  await profileStore.logout()
  router.push('/login')
}
</script>

<template>
  <Teleport to="body">
    <div
      ref="userMenu"
      role="menu"
      aria-label="User menu"
      class="layout-sidebar__dropdown-items"
      :style="floatingStyles"
      @keydown="onKeydown"
    >
      <div
        v-if="profileName"
        class="layout-sidebar__user-who"
        data-test="user-menu-who"
      >
        <span class="layout-sidebar__user-name">{{ profileName }}</span>
        <span
          v-if="profileEmail"
          class="layout-sidebar__user-email"
        >{{ profileEmail }}</span>
      </div>
      <RouterLink
        v-if="isAdmin"
        role="menuitem"
        class="layout-sidebar__dropdown-item"
        :to="{ name: RouteName.Audit }"
        @click="closeProfile(false)"
      >
        <IconSvg
          class="layout-sidebar__dropdown-item-icon"
          name="lock"
        />
        Audit log
      </RouterLink>
      <button
        role="menuitem"
        class="layout-sidebar__dropdown-item"
        @click="logout"
      >
        <IconSvg
          class="layout-sidebar__dropdown-item-icon"
          name="logout"
        />
        Logout
      </button>
    </div>
  </Teleport>
</template>

<style lang="scss" scoped>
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

.layout-sidebar__dropdown-item-icon {
  @apply h-4 w-4;
}

/* Who is signed in: a plain label, not an action (#6798) — no hand cursor,
   no hover, no tab stop; the text can be selected and copied. */
.layout-sidebar__user-who {
  @apply flex flex-col gap-0.5 px-4 py-2.5 max-w-72;
  @apply cursor-default select-text;
}

.layout-sidebar__user-name {
  @apply text-sm font-medium truncate;
  @apply text-gray-900 dark:text-gray-100;
}

.layout-sidebar__user-email {
  @apply text-xs truncate;
  @apply text-gray-500 dark:text-gray-400;
}
</style>
