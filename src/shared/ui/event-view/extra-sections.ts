import {
  computed,
  inject,
  onBeforeUnmount,
  provide,
  ref,
  toValue,
  type InjectionKey,
  type MaybeRefOrGetter,
  type Ref
} from 'vue'
import type { EventSection } from './types'

type Extra = { sections: MaybeRefOrGetter<EventSection[]>; views: Ref<number> }

const KEY: InjectionKey<Extra> = Symbol('event-view-extra')

/**
 * Parts that every type of event gets, given above the page of the type: the
 * EventView below draws them among its own. `placed`: there is such a view.
 */
export const provideExtraSections = (sections: MaybeRefOrGetter<EventSection[]>) => {
  const views = ref(0)
  provide(KEY, { sections, views })
  return { placed: computed(() => views.value > 0) }
}

/** The parts of a view with those given from above, each before the part it names. */
export const useExtraSections = (own: MaybeRefOrGetter<EventSection[]>) => {
  const extra = inject(KEY, null)
  if (extra) {
    extra.views.value++
    onBeforeUnmount(() => extra.views.value--)
  }
  return computed(() => {
    const all = [...toValue(own)]
    for (const section of toValue(extra?.sections) ?? []) {
      const at = all.findIndex((s) => s.id === section.before)
      all.splice(at < 0 ? all.length : at, 0, section)
    }
    return all
  })
}
