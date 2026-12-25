import { computed, type InjectionKey } from 'vue'
import { entryOfRoute, menuEntry, type MenuEntryId, type useMenu } from '../menu'
import { DESK_WORDS, deskName, hasData, type DeskWord } from './desk-layout'
import { useDataKinds } from './use-data-kinds'

export const ENTRY_IS_THERE: InjectionKey<(id: MenuEntryId) => boolean> = Symbol('entry-is-there')

export type ShownWord = Pick<DeskWord, 'id' | 'label' | 'group'> & {
  to: ReturnType<typeof menuEntry>['to']
  icon: string
  fresh: number
  isActive: boolean
}

/** The word of the open page; one without a word has its name of the menu. */
export const pageNameOf = (words: ShownWord[], route: Parameters<typeof entryOfRoute>[0]) => {
  const active = words.find((word) => word.isActive)
  if (active) return active.label
  const entry = entryOfRoute(route)
  return entry && deskName(entry.id as MenuEntryId)
}

// The words of the menu: of this server, not hidden in Settings, with data.
// The word of the open page is always there.
export const useDeskWords = (menu: ReturnType<typeof useMenu>) => {
  const { kinds } = useDataKinds()
  const isThere = (id: MenuEntryId) => menu.isShown(id) && hasData(id, kinds.value)

  const word = ({ id, label, group, entries }: DeskWord, shown: MenuEntryId[]): ShownWord => {
    const first = menuEntry(shown[0] ?? entries[0])
    return {
      id,
      label,
      group,
      to: first.to,
      icon: first.icon,
      fresh: entries.reduce((n, entry) => n + menu.fresh(entry), 0),
      isActive: entries.some(menu.isActive)
    }
  }
  const words = computed(() =>
    DESK_WORDS.map((w) => word(w, w.entries.filter(isThere))).filter(
      (w, i) => w.isActive || DESK_WORDS[i].entries.some(isThere)
    )
  )
  // On this server, nothing came yet.
  const waiting = computed(() =>
    DESK_WORDS.filter((w) => w.entries.some(menu.isShown) && !w.entries.some(isThere)).map((w) =>
      word(w, w.entries.filter(menu.isShown))
    )
  )
  return { words, waiting, isThere }
}
