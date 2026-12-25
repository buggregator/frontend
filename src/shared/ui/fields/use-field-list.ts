import { computed, nextTick, ref, watch, type Ref } from 'vue'
import { useTypedKeys } from '../../lib/lazy-window'
import { optionLabel, type FieldOption } from './types'

// The keys of a field's list: ↑ ↓ (round), Home and End, a first letter,
// Space or Enter to pick, Shift+Enter to exclude. With a search box the
// letters, Space, Home and End belong to its text.
type Settings = {
  options: () => FieldOption[]
  picked: () => string[]
  searchable: () => boolean
  // A typed value that is not in the list may be picked too.
  canType: () => boolean
  onPick: (value: string, not: boolean) => void
}

export const useFieldList = (root: Ref<HTMLElement | null>, settings: Settings) => {
  const query = ref(settings.searchable() ? useTypedKeys() : '')
  const active = ref(0)

  const typed = computed(() => {
    const text = query.value.trim()
    return settings.canType() && text && !settings.options().some((o) => o.value === text) ? text : ''
  })
  const shown = computed<FieldOption[]>(() => {
    const q = query.value.trim().toLowerCase()
    const found = q
      ? settings.options().filter((o) => optionLabel(o).toLowerCase().includes(q))
      : settings.options()
    return typed.value
      ? [{ value: typed.value, label: `Use “${typed.value}”`, hint: 'not seen yet' }, ...found]
      : found
  })

  const goTo = (index: number) => {
    const n = shown.value.length
    if (!n) return
    active.value = (index + n) % n
    nextTick(() =>
      root.value?.querySelector('[data-active="true"]')?.scrollIntoView?.({ block: 'nearest' })
    )
  }
  // Enter takes what was typed: its own row, or the value of just that name;
  // «web» is not web-0.
  let byName = 0
  const goToTyped = () => {
    const name = query.value.trim().toLowerCase()
    byName = Math.max(0, shown.value.findIndex((o) => optionLabel(o).toLowerCase() === name))
    goTo(byName)
  }
  watch(query, goToTyped)
  // Values came while the list is open: a mark the person did not move follows
  // the typed name, any other stays inside the list.
  watch(shown, (list) => {
    if (query.value.trim() && active.value === byName) goToTyped()
    else active.value = Math.min(active.value, Math.max(0, list.length - 1))
  })
  const start = () => {
    if (query.value) return goToTyped()
    const at = shown.value.findIndex((o) => settings.picked().includes(o.value))
    goTo(Math.max(0, at))
  }

  const goToLetter = (letter: string) => {
    const n = shown.value.length
    for (let step = 1; step <= n; step++) {
      const i = (active.value + step) % n
      if (optionLabel(shown.value[i]).toLowerCase().startsWith(letter)) return goTo(i)
    }
  }

  const pickActive = (not: boolean) => {
    const option = shown.value[active.value]
    if (option) settings.onPick(option.value, not)
  }

  const MOVES: Record<string, () => void> = {
    ArrowDown: () => goTo(active.value + 1),
    ArrowUp: () => goTo(active.value - 1),
    Home: () => goTo(0),
    End: () => goTo(-1)
  }
  const TEXT_KEYS = ['Home', 'End', ' ']

  const onKeydown = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (settings.searchable() && TEXT_KEYS.includes(e.key)) return
    if (MOVES[e.key]) MOVES[e.key]()
    else if (e.key === 'Enter' || e.key === ' ') pickActive(e.shiftKey)
    else if (!settings.searchable() && e.key.length === 1) goToLetter(e.key.toLowerCase())
    else return
    e.preventDefault()
    e.stopPropagation()
  }

  return { query, active, shown, start, onKeydown }
}
