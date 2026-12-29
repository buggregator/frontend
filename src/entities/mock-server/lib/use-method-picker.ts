import { computed, ref, type UnwrapNestedRefs } from 'vue'
import type { MockOpenAPIOperation, MockRule } from '../types'
import { groupOperations, matchesOperation, MAX_PROJECT_RULES, rulesByOperation, type OperationGroup } from './mock-operations'

// How many rows a search opens by itself: GitHub has 1,300 methods.
const OPEN_ROWS = 200

export type MethodsShown = 'all' | 'ticked'

export interface VisibleGroup extends OperationGroup {
  visible: MockOpenAPIOperation[]
  ticked: number
  isOpen: boolean
}

interface PickerStart {
  operations: MockOpenAPIOperation[]
  group: string
  project: string
  // Ticked at first when the group has no rules yet.
  usual: string[]
}

// Which methods of a spec become rules. A group that exists starts with what
// it has; the change is what to add to it and what to take off.
export const useMethodPicker = (rules: () => MockRule[]) => {
  const operations = ref<MockOpenAPIOperation[]>([])
  const group = ref('')
  const project = ref('')
  const usual = ref<string[]>([])
  const ticked = ref(new Set<string>())
  const query = ref('')
  const shown = ref<MethodsShown>('all')
  const groups = ref<OperationGroup[]>([])
  // Opened or closed by hand; the rest open by themselves.
  const byHand = ref(new Map<string, boolean>())
  // A row unticked in «Ticked» stays until the list is asked for anew.
  const wereTicked = ref(new Set<string>())

  const stored = computed(() => rulesByOperation(rules(), group.value, project.value, operations.value))
  const added = computed(() => [...ticked.value].filter((op) => !stored.value.has(op)))
  const removed = computed(() => [...stored.value.keys()].filter((op) => !ticked.value.has(op)))
  const removedRules = computed(() => removed.value.flatMap((op) => stored.value.get(op)!.map((r) => r.id)))

  // The other stored rules of the same project share the room.
  const others = computed(() => {
    const here = [...stored.value.values()].flat().length
    return rules().filter((r) => !r.read_only && r.project === project.value).length - here
  })
  const fits = computed(() => Math.max(0, MAX_PROJECT_RULES - others.value))
  const excess = computed(() => Math.max(0, ticked.value.size - fits.value))

  const start = (from: PickerStart) => {
    operations.value = from.operations
    group.value = from.group
    project.value = from.project
    usual.value = from.usual
    ticked.value = new Set(stored.value.size ? stored.value.keys() : from.usual)
    groups.value = groupOperations(from.operations, ticked.value)
    query.value = ''
    show('all')
  }

  const show = (value: MethodsShown) => {
    shown.value = value
    wereTicked.value = new Set(ticked.value)
    byHand.value = new Map()
  }
  const search = (value: string) => {
    query.value = value
    byHand.value = new Map()
  }

  const isVisible = (op: MockOpenAPIOperation) =>
    (shown.value === 'all' || wereTicked.value.has(op.operation) || ticked.value.has(op.operation)) &&
    matchesOperation(op, query.value)

  const visibleGroups = computed<VisibleGroup[]>(() => {
    const isNarrowed = !!query.value.trim() || shown.value === 'ticked'
    let rows = 0
    return groups.value
      .map((g) => ({ ...g, visible: isNarrowed ? g.operations.filter(isVisible) : g.operations }))
      .filter((g) => g.visible.length)
      .map((g, i) => {
        rows += g.visible.length
        const opensItself = i === 0 || (isNarrowed && rows <= OPEN_ROWS)
        return {
          ...g,
          ticked: g.operations.filter((op) => ticked.value.has(op.operation)).length,
          isOpen: byHand.value.get(g.name) ?? opensItself
        }
      })
  })

  const toggleGroup = (g: VisibleGroup) => {
    byHand.value = new Map(byHand.value).set(g.name, !g.isOpen)
  }

  const tick = (names: string[], on: boolean) => {
    const next = new Set(ticked.value)
    names.forEach((name) => (on ? next.add(name) : next.delete(name)))
    ticked.value = next
  }
  const tickUsual = () => (ticked.value = new Set(usual.value))
  const tickAll = () => (ticked.value = new Set(operations.value.map((op) => op.operation)))
  const clear = () => (ticked.value = new Set())

  const isUsual = computed(
    () => usual.value.length === ticked.value.size && usual.value.every((op) => ticked.value.has(op))
  )
  const isChanged = computed(() => !!added.value.length || !!removed.value.length)
  const canSave = computed(() => isChanged.value && !!ticked.value.size && !excess.value)

  return {
    operations,
    group,
    project,
    usual,
    ticked,
    query,
    shown,
    stored,
    added,
    removed,
    removedRules,
    others,
    fits,
    excess,
    visibleGroups,
    isUsual,
    canSave,
    start,
    show,
    search,
    toggleGroup,
    tick,
    tickUsual,
    tickAll,
    clear
  }
}

// As the dialog holds it: `reactive(useMethodPicker(…))`.
export type MethodPicker = UnwrapNestedRefs<ReturnType<typeof useMethodPicker>>
