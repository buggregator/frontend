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
      class="menu-popup"
      :style="floatingStyles"
      @keydown="onKeydown"
    >
      <div
        v-if="profileName"
        class="user-menu__who"
        data-test="user-menu-who"
      >
        <div class="user-menu__names">
          <span class="user-menu__name">{{ profileName }}</span>
          <span
            v-if="profileEmail"
            class="user-menu__email"
          >{{ profileEmail }}</span>
        </div>
        <span
          v-if="isAdmin"
          class="user-menu__role"
        >admin</span>
      </div>
      <div
        v-if="profileName"
        class="menu-popup__line"
        role="separator"
      />
      <RouterLink
        v-if="isAdmin"
        role="menuitem"
        class="menu-popup__item"
        :to="{ name: RouteName.Audit }"
        @click="closeProfile(false)"
      >
        <IconSvg
          class="menu-popup__icon"
          name="lock"
        />
        Audit log
      </RouterLink>
      <button
        role="menuitem"
        class="menu-popup__item"
        @click="logout"
      >
        <IconSvg
          class="menu-popup__icon"
          name="logout"
        />
        Sign out
      </button>
    </div>
  </Teleport>
</template>

<style lang="scss" scoped src="./menu-popup.scss"></style>

<style lang="scss" scoped>
/* Who is signed in: a plain label, not an action (#6798): no hand cursor, no
   hover, no tab stop; the text can be selected and copied. */
.user-menu__who {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 8px;
  cursor: default;
  user-select: text;
}

.user-menu__names {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.user-menu__name,
.user-menu__email {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.user-menu__name {
  font-weight: 600;
}

.user-menu__email {
  color: var(--text-3);
  font-size: 12px;
}

.user-menu__role {
  flex: none;
  padding: 1px 7px;
  border-radius: 5px;
  background: var(--field);
  color: var(--text-2);
  font-size: 12px;
}
</style>
