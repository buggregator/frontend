import { computed, inject, onBeforeUnmount, onMounted, provide, type InjectionKey, type Ref, type ShallowRef } from 'vue'

// A page of the whole width may have a list of its own: channels, rules,
// metrics, sections. A shell with places beside the page says so here (Desk,
// #12618), and `PageSide` puts the part there; in the others it stays where
// the page has it.
export type SideName = 'list' | 'detail'
export type PageSides = {
  // The window has room for them.
  isOn: Ref<boolean>
  places: Record<SideName, ShallowRef<HTMLElement | null>>
  // How many parts stand in each: an empty one takes no room.
  used: Record<SideName, Ref<number>>
}

const SIDES: InjectionKey<PageSides> = Symbol('page-sides')

export const providePageSides = (sides: PageSides) => provide(SIDES, sides)

/** Whether the shell has this place now, and its element once it is drawn. */
export const usePageSide = (name: SideName) => {
  const sides = inject(SIDES, undefined)
  return {
    isOn: computed(() => !!sides?.isOn.value),
    place: computed(() => (sides?.isOn.value ? sides.places[name].value : null)),
    // While the caller is on screen.
    use: () => {
      if (!sides) return
      onMounted(() => (sides.used[name].value += 1))
      onBeforeUnmount(() => (sides.used[name].value -= 1))
    }
  }
}
