<script lang="ts" setup>
import { computed } from 'vue'
import { IconSvg } from '@/shared/ui'
import { senderKind } from '../../lib/sms-facts'

type Props = {
  from: string
}

const props = defineProps<Props>()

// A name gives its first letter; a number is a person not in contacts.
const letter = computed(() =>
  senderKind(props.from) === 'name' ? /^\s*(\p{L})/u.exec(props.from)?.[1].toUpperCase() : undefined
)
</script>

<template>
  <span
    class="phone-avatar"
    aria-hidden="true"
  >
    <template v-if="letter">{{ letter }}</template>
    <IconSvg
      v-else
      name="user"
      class="phone-avatar__icon"
    />
  </span>
</template>

<style lang="scss" scoped>
.phone-avatar {
  display: grid;
  flex: none;
  place-items: center;
  width: var(--avatar, 40px);
  height: var(--avatar, 40px);
  border-radius: 50%;
  background: var(--p-avatar);
  color: var(--p-avatar-text);
  font-size: 17px;
  font-weight: 600;
}

.phone-avatar__icon {
  width: 60%;
  height: 60%;
}
</style>
