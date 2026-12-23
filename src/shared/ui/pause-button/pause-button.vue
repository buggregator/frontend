<script lang="ts" setup>
import { useEventsStore } from '../../stores'
import { IconSvg } from '../icon-svg'

// The app is paused (#11898): said in the header of every page, for the live
// control may be in a collapsed or hidden menu. Nothing shows while live.
const store = useEventsStore()
// The button goes away: the focus goes to the page.
const resume = () => {
  store.resume()
  document.getElementById('main-content')?.focus({ preventScroll: true })
}
</script>

<template>
  <button
    v-if="store.isPaused"
    type="button"
    class="pause-btn"
    :aria-label="`Paused, ${store.newWhilePaused} new. Resume live updates`"
    data-test="pause-button"
    @click="resume"
  >
    <IconSvg name="pause" size="sm" />
    <span :class="{ 'pause-btn__word': store.newWhilePaused }">Paused</span>
    <span v-if="store.newWhilePaused" class="pause-btn__word" aria-hidden="true">·</span>
    <span v-if="store.newWhilePaused">{{ store.newWhilePaused }} new</span>
    <span class="pause-btn__do">Resume</span>
  </button>
</template>

<style lang="scss" scoped>
.pause-btn {
  @apply flex flex-none items-center gap-1.5 h-7 px-2.5 rounded;
  @apply text-xs font-semibold whitespace-nowrap;

  border: 1px solid var(--pause-line);
  background: var(--pause-bg);
  color: var(--pause-text);

  &:focus-visible {
    outline: 2px solid var(--f-focus);
    outline-offset: 1px;
  }
}

.pause-btn__do {
  @apply font-medium underline underline-offset-2;
}

// 44 px to tap around the 28 px button.
@media (max-width: 639px) {
  .pause-btn {
    @apply relative;

    &::after {
      content: '';
      @apply absolute inset-x-0 -top-2 -bottom-2;
    }
  }

  .pause-btn__word,
  .pause-btn__do {
    @apply hidden;
  }
}
</style>
