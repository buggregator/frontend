<script lang="ts" setup>
import { computed } from 'vue'
import { PHONES, type PhoneOs, type PhoneTheme } from '../../lib/phone'

// The body of a phone with its status bar. Drawn at the natural size and
// scaled as a whole: the text breaks the same at any width of the page.
type Props = {
  os: PhoneOs
  theme: PhoneTheme
  // Its width on the page, px.
  width: number
  clock: string
  // The lock screen or the shade: the wallpaper behind.
  isWall?: boolean
}

const props = defineProps<Props>()

const look = computed(() => PHONES[props.os])
const scale = computed(() => props.width / look.value.width)
const box = computed(() => ({
  width: `${look.value.width * scale.value}px`,
  height: `${look.value.height * scale.value}px`
}))
const body = computed(() => ({
  width: `${look.value.width}px`,
  height: `${look.value.height}px`,
  transform: `scale(${scale.value})`
}))
</script>

<template>
  <div
    class="phone"
    :style="box"
  >
    <div
      class="phone__body"
      :class="`phone__body--${os}`"
      :style="body"
    >
      <div
        class="phone__screen"
        :class="[
          `phone-theme--${os}`,
          `phone-theme--${theme}`,
          { 'phone__screen--wall': isWall, 'phone__screen--on-photo': isWall && os === 'ios' }
        ]"
      >
        <div
          class="phone__status"
          aria-hidden="true"
        >
          <span>{{ clock }}</span>
          <span class="phone__camera" />
          <svg
            viewBox="0 0 66 14"
            fill="currentColor"
          >
            <path
              d="M0 8h3v5H0zM5 5.5h3V13H5zM10 3h3v10h-3zM15 .5h3V13h-3zM31 13l-7-8a10 10 0 0 1 14 0zM45.5 3h12v7.4h-12zM64 5h1.6v3.6H64z"
            />
            <rect
              x="43.7"
              y="1.2"
              width="19"
              height="11"
              rx="3"
              fill="none"
              stroke="currentColor"
              stroke-width="1.2"
            />
          </svg>
        </div>
        <slot />
        <span class="phone__home" />
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
@use './phone-tokens' as phone;

.phone {
  flex: none;
}

.phone__body {
  padding: 10px;
  border-radius: 54px;
  background: #0b0d12;
  box-shadow:
    0 0 0 1px #4b5563,
    0 14px 30px rgba(0, 0, 0, 0.28);
  font-family: 'DM Sans Variable', sans-serif;
  transform-origin: 0 0;
}

.phone__body--android {
  padding: 8px;
  border-radius: 44px;
}

.phone__screen {
  @include phone.tokens;

  position: relative;
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  overflow: hidden;
  border-radius: 45px;
  background: var(--p-bg);
  color: var(--p-text);

  .phone__body--android & {
    border-radius: 37px;
  }
}

.phone__screen--wall {
  background: var(--p-wall);
}

.phone__screen--on-photo {
  color: #fff;
}

.phone__status {
  position: relative;
  display: flex;
  flex: none;
  align-items: center;
  justify-content: space-between;
  height: 50px;
  padding: 6px 26px 0 34px;
  font-size: 16px;
  font-weight: 600;

  svg {
    width: auto;
    height: 13px;
  }

  .phone__body--android & {
    height: 42px;
    padding: 4px 22px 0;
    font-size: 14px;
    font-weight: 500;
  }
}

.phone__camera {
  position: absolute;
  top: 11px;
  left: 50%;
  width: 112px;
  height: 32px;
  border-radius: 16px;
  background: #000;
  transform: translateX(-50%);

  .phone__body--android & {
    width: 20px;
    height: 20px;
  }
}

.phone__home {
  position: absolute;
  bottom: 8px;
  left: 50%;
  width: 134px;
  height: 5px;
  border-radius: 3px;
  background: currentColor;
  opacity: 0.75;
  transform: translateX(-50%);
  pointer-events: none;

  .phone__body--android & {
    width: 110px;
    height: 4px;
  }
}
</style>
