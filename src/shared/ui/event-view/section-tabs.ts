import { inject, provide, type InjectionKey, type Ref } from 'vue'

type SectionTabs = {
  // The id of the open main part; '' while there are no tabs.
  openId: Readonly<Ref<string>>
  // Opens a main part and moves the focus to its tab.
  open: (id: string) => void
}

const KEY: InjectionKey<SectionTabs> = Symbol('event-view-tabs')

export const provideSectionTabs = (tabs: SectionTabs) => provide(KEY, tabs)

/** For a part that leads to another part of the same page. Null outside an EventView. */
export const useSectionTabs = () => inject(KEY, null)
