<script lang="ts" setup>
import { nextTick, ref, useId } from 'vue'
import { AppButton } from '../app-button'

// The one dialog of the app, over the page. The browser's own <dialog> keeps
// the focus inside and closes on Esc; the focus goes back to what opened it.
// `open()` and `close()` by a ref. The buttons go to #footer.
type Props = {
  title: string
  // The body is a form: Enter in a field and a submit button emit `submit`.
  form?: boolean
  width?: 'sm' | 'md' | 'lg' | 'xl'
  // A panel at the right edge, as high as the window.
  side?: boolean
  // Without the header and the padding: the content draws it all. It is still
  // named by the title.
  bare?: boolean
  // A click beside it closes it: only where nothing typed can be lost.
  light?: boolean
}
withDefaults(defineProps<Props>(), { width: 'md' })
const emit = defineEmits<{ submit: []; closed: [] }>()
defineOptions({ inheritAttrs: false })

const titleId = useId()
const dialog = ref<HTMLDialogElement | null>(null)
const isOpen = ref(false)
let opener: HTMLElement | null = null

// The click that opens it tells where the focus goes back: Safari does not
// focus a button that is clicked. `focusOn`: a selector of what takes the
// focus; else the first field, else the first button.
const open = async (event?: Event, focusOn = 'input, select, textarea') => {
  opener = (event?.currentTarget ?? document.activeElement) as HTMLElement | null
  isOpen.value = true
  dialog.value?.showModal()
  await nextTick()
  const body = dialog.value
  ;(body?.querySelector<HTMLElement>(focusOn) ?? body?.querySelector<HTMLElement>('button'))?.focus()
}
const close = () => dialog.value?.close()
const onClosed = () => {
  isOpen.value = false
  opener?.focus()
  opener = null
  emit('closed')
}

defineExpose({ open, close, el: dialog })
</script>

<template>
  <dialog
    ref="dialog"
    v-bind="$attrs"
    class="app-dialog"
    :class="[`app-dialog--${width}`, { 'app-dialog--side': side, 'app-dialog--bare': bare }]"
    :aria-modal="isOpen || undefined"
    :aria-label="bare ? title : undefined"
    :aria-labelledby="bare ? undefined : titleId"
    @click.self="light && close()"
    @keydown.esc.stop
    @close="onClosed"
  >
    <component
      :is="form ? 'form' : 'div'"
      class="app-dialog__box"
      :novalidate="form || undefined"
      @submit.prevent="emit('submit')"
    >
      <header
        v-if="!bare"
        class="app-dialog__head"
      >
        <h2
          :id="titleId"
          class="app-dialog__title"
        >
          {{ title }}
        </h2>
        <slot name="head" />
        <AppButton
          icon="times"
          icon-only
          label="Close"
          @click="close"
        />
      </header>
      <div class="app-dialog__body">
        <slot :is-open="isOpen" />
      </div>
      <footer
        v-if="$slots.footer"
        class="app-dialog__foot"
      >
        <slot name="footer" />
      </footer>
    </component>
  </dialog>
</template>

<style lang="scss" scoped>
// Only the brand skin sets the --dlg-* roles (index.css).
.app-dialog {
  width: min(var(--dlg-w, 32rem), calc(100% - 2rem));
  max-width: none;
  max-height: calc(100dvh - 2rem);
  margin: var(--dlg-top, auto) auto auto;
  padding: 0;
  overflow: hidden;
  border: 1px solid var(--dlg-line, var(--seg-line));
  border-radius: var(--dlg-r, 8px);
  background: var(--pop);
  box-shadow: var(--dlg-shadow, none);
  color: var(--f-text);

  &::backdrop {
    background: rgb(0 0 0 / 0.5);
  }
}

.app-dialog--lg {
  width: min(var(--dlg-w, 44rem), calc(100% - 2rem));
}

// Two columns side by side; as high as the window, so each scrolls by itself.
.app-dialog--xl {
  width: min(80rem, calc(100% - 2rem));

  @media (min-width: 1000px) {
    height: calc(100dvh - 2rem);
    margin-top: auto;

    .app-dialog__box {
      height: 100%;
      max-height: none;
    }

    .app-dialog__body {
      flex: 1;
    }
  }
}

.app-dialog--sm {
  width: min(520px, calc(100% - 2rem));
}

.app-dialog--bare {
  margin-top: var(--dlg-top, 12vh);
}

.app-dialog--side {
  width: min(520px, 100%);
  height: 100dvh;
  max-height: none;
  margin: 0 0 0 auto;
  border-width: 0 0 0 1px;
  border-radius: 0;
  animation: app-dialog-slide 0.2s ease-out;

  .app-dialog__box {
    height: 100%;
    max-height: none;
  }

  .app-dialog__body {
    flex: 1;
  }
}

@keyframes app-dialog-slide {
  from {
    transform: translateX(24px);
    opacity: 0.6;
  }
}

@media (prefers-reduced-motion: reduce) {
  .app-dialog--side {
    animation: none;
  }
}

.app-dialog__box {
  display: flex;
  flex-direction: column;
  max-height: calc(100dvh - var(--dlg-top, 1rem) - 1rem);
}

.app-dialog__head,
.app-dialog__foot {
  display: flex;
  flex: none;
  align-items: center;
  gap: 8px;
  padding: 8px var(--dlg-side, 16px);
}

.app-dialog__head {
  justify-content: space-between;
  min-height: 48px;
  padding-right: 10px;
  border-bottom: 1px solid var(--dlg-line, var(--seg-line));
}

.app-dialog__title {
  // A name without a space must not push the window sideways.
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
  font-size: var(--dlg-title, 16px);
  font-weight: 600;
}

.app-dialog__body {
  display: flex;
  flex-direction: column;
  gap: var(--dlg-gap, 12px);
  min-height: 0;
  padding: 16px var(--dlg-side, 16px);
  overflow: auto;
}

.app-dialog--bare .app-dialog__box {
  max-height: calc(100dvh - var(--dlg-top, 12vh) - 1rem);
}

.app-dialog--bare .app-dialog__body {
  gap: 0;
  padding: 0;
  overflow: hidden;
}

.app-dialog__foot {
  flex-wrap: wrap;
  justify-content: flex-end;
  border-top: 1px solid var(--dlg-line, var(--seg-line));
}

// A phone in the brand skin: the whole screen.
@media (max-width: 639px) {
  .app-dialog {
    width: var(--dlg-w-phone, calc(100% - 2rem));
    height: var(--dlg-h-phone, auto);
    max-height: var(--dlg-h-phone, calc(100dvh - 2rem));
    margin: var(--dlg-m-phone, auto);
    border-radius: var(--dlg-r-phone, 8px);
  }

  .app-dialog--side {
    width: 100%;
    height: 100dvh;
    max-height: none;
    margin: 0;
    border: 0;
    border-radius: 0;
  }

  .app-dialog:not(.app-dialog--side) .app-dialog__box {
    height: var(--dlg-h-phone, auto);
    max-height: var(--dlg-h-phone, calc(100dvh - 2rem));
  }

  .app-dialog__body {
    flex: 1;
  }
}
</style>
