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
import { showToast } from '../toast'
import { giveUpOthers, holdKeys, swallowUntilPause } from './held-keys'

const TYPED_KEYS: InjectionKey<() => string> = Symbol('typed keys')

/** What the person typed while the code of this window was on its way. */
export const useTypedKeys = () => inject(TYPED_KEYS, () => '')()

/**
 * Fetches the code of a window ahead: for `pointerenter` and `focus` of what
 * opens it. A failure here is no error yet: opening asks again.
 */
export const warmUp = (load: () => Promise<unknown>) => () => void load().catch(() => {})

/**
 * A window (dialog, list, menu) in a chunk of its own, mounted when it opens.
 * Until the chunk is here the page behind gets no key: a letter meant for the
 * window would act on the page, and «x» deletes an event. Text goes to the
 * window (`useTypedKeys`); Esc, a click elsewhere or another window gives it
 * up. The window must emit `close`; `false` with it: leave the focus alone.
 */
export const lazyWindow = <T extends Component>(load: () => Promise<T>): T => {
  const loaded = shallowRef<T>()

  return defineComponent({
    name: 'LazyWindow',
    inheritAttrs: false,
    setup(_, { attrs }) {
      let held: ReturnType<typeof holdKeys> | null = null
      let isGone = false
      provide(TYPED_KEYS, () => held?.text() ?? '')

      const close = (refocus = true) =>
        (attrs.onClose as ((refocus: boolean) => void) | undefined)?.(refocus)

      const isHere = !!loaded.value
      onMounted(() => {
        giveUpOthers()
        if (isHere) return
        held = holdKeys(close)
        load().then(
          (component) => {
            loaded.value = component
          },
          () => {
            if (isGone) return
            showToast('Could not open it. Check the connection and try again', 4000)
            swallowUntilPause()
            close()
          }
        )
      })
      onBeforeUnmount(() => {
        isGone = true
        held?.release()
      })

      // The keys are let go only once the window stands and has the focus.
      return () => loaded.value && h(loaded.value, { ...attrs, onVnodeMounted: () => held?.release() })
    }
  }) as unknown as T
}
