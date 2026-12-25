import {
  defineComponent,
  h,
  inject,
  onBeforeUnmount,
  onMounted,
  provide,
  shallowRef,
  type Component,
  type InjectionKey
} from 'vue'
import { showToastAfterAction } from '../toast'

const TYPED_KEYS: InjectionKey<() => string> = Symbol('typed keys')

/** What the person typed while the code of this window was on its way. */
export const useTypedKeys = () => inject(TYPED_KEYS, () => '')()

// AltGr reads as Ctrl+Alt on Windows, but types a character.
const hasModifier = (e: KeyboardEvent) =>
  (e.ctrlKey || e.metaKey || e.altKey) && !e.getModifierState('AltGraph')

/**
 * A window (dialog, list, menu) in a chunk of its own, mounted when it opens.
 * Until the chunk is here the page behind gets no key: a letter meant for the
 * window would act on the page, and «x» deletes an event. Text goes to the
 * window (`useTypedKeys`), Esc gives up. The window must emit `close`.
 */
export const lazyWindow = <T extends Component>(load: () => Promise<T>): T => {
  const loaded = shallowRef<T>()

  return defineComponent({
    name: 'LazyWindow',
    inheritAttrs: false,
    setup(_, { attrs }) {
      let typed = ''
      let isGone = false
      provide(TYPED_KEYS, () => typed)

      const close = () => (attrs.onClose as (() => void) | undefined)?.()
      const onKeydown = (e: KeyboardEvent) => {
        if (hasModifier(e)) return
        e.preventDefault()
        e.stopImmediatePropagation()
        if (e.key === 'Escape') close()
        else if (e.key === 'Backspace') typed = typed.slice(0, -1)
        else if (e.key.length === 1) typed += e.key
      }
      const release = () => window.removeEventListener('keydown', onKeydown, true)

      if (!loaded.value) {
        onMounted(() => window.addEventListener('keydown', onKeydown, true))
        load().then(
          (component) => {
            loaded.value = component
          },
          () => {
            if (isGone) return
            showToastAfterAction('Could not open it. Check the connection and try again')
            close()
          }
        )
      }
      onBeforeUnmount(() => {
        isGone = true
        release()
      })

      // The keys are let go only once the window stands and has the focus.
      return () => loaded.value && h(loaded.value, { ...attrs, onVnodeMounted: release })
    }
  }) as unknown as T
}
