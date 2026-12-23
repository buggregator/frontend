import { autoUpdate, flip, offset, shift, size, useFloating } from '@floating-ui/vue'
import { useMediaQuery } from '@vueuse/core'
import { computed, ref, type CSSProperties, type Ref } from 'vue'

type Options = {
  // Which side of the button the popover lines up with while there is room.
  placement?: 'bottom-start' | 'bottom-end'
  // Pixels between the button and the popover.
  gap?: number
  // Where the popover is a sheet: the component's own styles place it there.
  sheet?: string
  // For a popover that may open in a scrolling panel or low on the page: the
  // panel does not cut it, and it opens upwards when there is no room below.
  floating?: boolean
}

const EDGE = 8
// A popover cut to the room below fits it exactly: these pixels tell it from one
// that fits by itself, so it still looks for more room above.
const SQUEEZED = 2

// A popover under its button, always whole inside the window: by an edge it
// moves aside, just enough. Bind the result as the popover's `style`; its
// height should stay within `--popover-room`, the pixels left on its side of the button.
export const usePopoverPlace = (
  anchor: Readonly<Ref<HTMLElement | null | undefined>>,
  popover: Readonly<Ref<HTMLElement | null | undefined>>,
  { placement = 'bottom-start', gap = 6, sheet = '(max-width: 639px)', floating = false }: Options = {}
) => {
  const isSheet = useMediaQuery(sheet)
  // Unknown until the first measure, which must see the popover's own height.
  const room = ref<number | null>(null)

  const { floatingStyles } = useFloating(anchor, popover, {
    placement,
    strategy: floating ? 'fixed' : 'absolute',
    transform: false,
    whileElementsMounted: autoUpdate,
    middleware: [
      offset(gap),
      ...(floating ? [flip({ crossAxis: false, padding: EDGE + SQUEEZED })] : []),
      shift({ padding: EDGE }),
      size({
        padding: EDGE,
        apply: ({ availableHeight }) => {
          room.value = Math.max(0, Math.floor(availableHeight))
        }
      })
    ]
  })

  return computed<CSSProperties | undefined>(() =>
    isSheet.value
      ? undefined
      : {
          ...(floatingStyles.value as CSSProperties),
          ...(room.value === null ? {} : { '--popover-room': `${room.value}px` })
        }
  )
}
