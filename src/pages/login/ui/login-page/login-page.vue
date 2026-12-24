<script lang="ts" setup>
import { useTitle } from '@vueuse/core'
import { storeToRefs } from 'pinia'
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { safeReturnTo, withReturnTo } from '@/shared/lib/return-to'
import { useProfileStore, useSettingsStore } from '@/shared/stores'
import { RouteName } from '@/shared/types'
import { AppButton, IconSvg } from '@/shared/ui'
import beetle1122 from '../../assets/login-beetle-1122.webp'
import beetle640 from '../../assets/login-beetle-640.webp'
import beetleJpg from '../../assets/login-beetle-960.jpg'
import beetle960 from '../../assets/login-beetle-960.webp'

// The left column is 50% of the screen (55% from xl); it is hidden below lg.
const heroSrcset = `${beetle640} 640w, ${beetle960} 960w, ${beetle1122} 1122w`
const heroSizes = '(min-width: 1280px) 55vw, 50vw'

useTitle('Login | Buggregator')

const store = useProfileStore()
const { loginLinkUrl } = storeToRefs(useSettingsStore())
const router = useRouter()
const route = useRoute()

// The page the person opened before sign-in (a shared event link): the server
// hands it back with the token, and it is opened instead of the home page.
const returnTo = safeReturnTo(route.query.return_to)

if (store.isAuthenticated) {
  router.replace(returnTo ?? { name: RouteName.Home })
}

const redirect = () => {
  window.location.href = withReturnTo(loginLinkUrl.value, returnTo)
}

const ready = ref(false)
onMounted(() => {
  requestAnimationFrame(() => {
    ready.value = true
  })
})
</script>

<template>
  <div class="login-page">
    <!-- Left panel — fun bug character -->
    <div class="login-hero">
      <!-- Picture: lazy, so the hidden column (below lg) never loads it -->
      <picture class="login-hero__picture">
        <source
          type="image/webp"
          :srcset="heroSrcset"
          :sizes="heroSizes"
        >
        <img
          class="login-hero__img"
          :src="beetleJpg"
          alt="A mechanical beetle opened up under a microscope, more beetles on a shelf behind"
          width="1122"
          height="1402"
          loading="lazy"
          decoding="async"
        >
      </picture>
      <div
        class="login-hero__shade"
        aria-hidden="true"
      />

      <div class="login-hero__content">
        <h2
          class="login-hero__headline"
          :class="{ 'is-visible': ready }"
        >
          Your bugs<br>
          <span class="login-hero__headline-accent">are not</span><br>
          a mystery anymore.
        </h2>

        <p
          class="login-hero__tagline"
          :class="{ 'is-visible': ready }"
        >
          Well, most of them.
        </p>

        <p
          class="login-hero__cta"
          :class="{ 'is-visible': ready }"
        >
          Let's catch them with buggregator <IconSvg
            name="arrow-right"
            size="sm"
          />
        </p>
      </div>

      <!-- Bottom branding -->
      <div
        class="login-hero__bottom"
        :class="{ 'is-visible': ready }"
      >
        <IconSvg
          class="login-hero__bottom-logo"
          name="logo-short"
        />
        <a
          href="https://buggregator.dev"
          target="_blank"
          rel="noopener"
          class="login-hero__bottom-link"
        >buggregator.dev</a>
      </div>
    </div>

    <!-- Right panel: sign in -->
    <main class="login-form">
      <div
        class="login-form__card"
        :class="{ 'is-visible': ready }"
      >
        <IconSvg
          class="login-form__logo"
          name="logo"
        />
        <h1 class="login-form__title">
          Sign in
        </h1>
        <p class="login-form__text">
          Your team’s errors, mail, logs and dumps are behind this door.
        </p>
        <AppButton
          class="login-form__button"
          variant="primary"
          size="lg"
          icon="user"
          @click="redirect"
        >
          Continue with single sign-on
        </AppButton>
        <p class="login-form__hint">
          The sign-in service is the one your admin set up.
        </p>
      </div>
    </main>
  </div>
</template>

<style lang="scss" scoped>
/* ── Page layout ──────────────────────────────────────────── */
.login-page {
  @apply flex min-h-screen w-screen;
}

/* ── Left hero panel ──────────────────────────────────────── */
.login-hero {
  @apply hidden lg:flex relative flex-col justify-between;
  @apply w-1/2 xl:w-[55%] p-12 xl:p-16;
  background: rgb(var(--gray-950));
  overflow: hidden;
}

.login-hero__picture {
  position: absolute;
  inset: 0;
}

.login-hero__img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: 50% 35%;
}

/* Keeps the text readable at the bottom; the lens and the open beetle stay clear */
.login-hero__shade {
  position: absolute;
  inset: 0;
  background: linear-gradient(0deg, rgba(10, 10, 15, 0.96) 0%, rgba(10, 10, 15, 0.82) 30%, transparent 52%);
}

/* ── Hero content ─────────────────────────────────────────── */
.login-hero__content {
  position: relative;
  z-index: 10;
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  padding-bottom: 24px;
  max-width: 520px;
}

.login-hero__headline {
  font-family: 'DM Sans Variable', sans-serif;
  font-weight: 700;
  font-size: 2.75rem;
  line-height: 1.08;
  letter-spacing: -0.035em;
  color: #fff;
  opacity: 0;
  transform: translateY(16px);
  transition:
    opacity 0.6s ease,
    transform 0.6s ease;
  transition-delay: 0.2s;

  &.is-visible {
    opacity: 1;
    transform: translateY(0);
  }
}

.login-hero__headline-accent {
  background: linear-gradient(135deg, #3b82f6 0%, #8b5cf6 50%, #06b6d4 100%);
  background-clip: text;
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
}

.login-hero__tagline {
  font-family: 'JetBrains Mono Variable', monospace;
  font-size: 0.875rem;
  color: rgba(255, 255, 255, 0.7);
  margin-top: 16px;
  text-shadow: 0 1px 8px rgba(0, 0, 0, 0.8);
  opacity: 0;
  transform: translateY(12px);
  transition:
    opacity 0.5s ease,
    transform 0.5s ease;
  transition-delay: 0.5s;

  &.is-visible {
    opacity: 1;
    transform: translateY(0);
  }
}

.login-hero__cta {
  font-family: 'DM Sans Variable', sans-serif;
  font-size: 1rem;
  font-weight: 500;
  color: rgba(255, 255, 255, 0.85);
  margin-top: 20px;
  text-shadow: 0 1px 8px rgba(0, 0, 0, 0.8);
  opacity: 0;
  transform: translateY(12px);
  transition:
    opacity 0.5s ease,
    transform 0.5s ease;
  transition-delay: 0.7s;

  &.is-visible {
    opacity: 1;
    transform: translateY(0);
  }
}

/* ── Hero bottom ──────────────────────────────────────────── */
.login-hero__bottom {
  position: relative;
  z-index: 10;
  display: flex;
  align-items: center;
  gap: 10px;
  font-family: 'JetBrains Mono Variable', monospace;
  font-size: 0.75rem;
  color: rgba(255, 255, 255, 0.6);
  opacity: 0;
  transition: opacity 0.5s ease;
  transition-delay: 0.7s;

  &.is-visible {
    opacity: 1;
  }
}

.login-hero__bottom-logo {
  width: 24px;
  height: 24px;
  color: rgba(255, 255, 255, 0.6);
}

.login-hero__bottom-link {
  color: rgba(255, 255, 255, 0.7);
  text-decoration: none;
  transition: color 150ms ease;

  &:hover {
    color: #fff;
  }
}

/* ── Right side ───────────────────────────────────────────── */
.login-form {
  display: flex;
  flex: 1;
  align-items: center;
  min-width: 0;
  padding: 40px clamp(24px, 7vw, 100px);
  background: var(--nav);
}

.login-form__card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 12px;
  opacity: 0;
  transform: translateY(16px);
  transition:
    opacity 0.6s ease,
    transform 0.6s ease;
  transition-delay: 0.15s;

  &.is-visible {
    opacity: 1;
    transform: translateY(0);
  }
}

.login-form__logo {
  width: auto;
  height: 30px;
  color: var(--text);
}

.login-form__title {
  margin-top: 22px;
  color: var(--text);
  font-size: 30px;
  font-weight: 700;
  line-height: 1.1;
  letter-spacing: -0.03em;
}

.login-form__text {
  color: var(--text-2);
  font-size: 14px;
  line-height: 1.5;
}

.login-form__button {
  margin-top: 10px;
}

.login-form__hint {
  color: var(--text-3);
  font-size: 12px;
  line-height: 1.5;
}

/* ── Reduced motion ───────────────────────────────────────── */
@media (prefers-reduced-motion: reduce) {
  .login-hero__headline,
  .login-hero__tagline,
  .login-hero__cta,
  .login-hero__bottom,
  .login-form__card {
    opacity: 1;
    transform: none;
    transition: none;
  }
}
</style>
