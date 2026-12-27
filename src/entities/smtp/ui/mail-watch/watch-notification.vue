<script lang="ts" setup>
import { IconSvg } from '@/shared/ui'

// The mail as it arrives: who, what about and the beginning of the text.
defineProps<{ from: string; subject: string; excerpt: string; clock: string; lines: number }>()
</script>

<template>
  <div class="watch-note">
    <div
      class="watch-note__head"
      aria-hidden="true"
    >
      <span class="watch-note__app"><IconSvg
        name="smtp"
        class="watch-note__icon"
      /></span>
      <span>{{ clock }}</span>
    </div>
    <div class="watch-note__card">
      <p class="watch-note__from">
        {{ from }}
      </p>
      <p class="watch-note__clamp">
        {{ subject }}
      </p>
      <p
        v-if="excerpt"
        class="watch-note__clamp watch-note__text"
        :style="{ '--lines': lines }"
      >
        {{ excerpt }}
      </p>
    </div>
    <div
      class="watch-note__dismiss"
      aria-hidden="true"
    >
      Dismiss
    </div>
  </div>
</template>

<style lang="scss" scoped>
.watch-note {
  height: 100%;
  padding: 12px 11px 0;
}

.watch-note__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 32px;
  padding: 0 13px 0 9px;
  font-weight: 600;
}

.watch-note__app {
  display: grid;
  place-items: center;
  width: 31px;
  height: 31px;
  border-radius: 50%;
  background: #2f7de1;
}

.watch-note__icon {
  width: 18px;
  height: 18px;
}

.watch-note__card {
  margin-top: 7px;
  padding: 9px 11px 10px;
  border-radius: 15px;
  background: #212328;
  overflow-wrap: anywhere;
}

.watch-note__from {
  overflow: hidden;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.watch-note__clamp {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: var(--lines, 2);
}

.watch-note__text {
  color: #c3c7d0;
  font-size: 14px;
}

.watch-note__dismiss {
  margin-top: 7px;
  padding: 10px;
  border-radius: 19px;
  background: #2c2f36;
  font-weight: 500;
  text-align: center;
}
</style>
