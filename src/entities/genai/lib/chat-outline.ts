import type { GenAITurn } from '../types'
import { callOutcome, isCutOff } from './format'

// The order in which a chat is read. The server gives its calls by time; an
// app may retry a call, go on from one twice, or keep two histories under one
// conversation id.

export type ChatBranch = { id: string; number: number; calls: number; isLatest: boolean }
type ForkPlace = { fork: string; branch: string; number: number }

type Fork = { at: string; branches: { id: string; turns: GenAITurn[]; line: Line }[] }
type Line = (GenAITurn | Fork)[]

export type ChatTree = {
  // One per history.
  lines: Line[]
  // Its place among all calls, from 1.
  numbers: Map<string, number>
  // For a retry: the number of the call it repeats.
  retryOf: Map<string, number>
  // The retries with a way of their own: the call they repeat went on too.
  apart: Set<string>
  // The branches a call is in, from the outside in.
  places: Map<string, ForkPlace[]>
}

const MIN_TRIES = 3

const isFork = (item: GenAITurn | Fork): item is Fork => 'branches' in item

// The call each one stands after: what it continues, or what it repeats.
const previousOf = (turns: GenAITurn[]) => {
  const previous = new Map<string, string | null>()
  const repeats = new Map<string, string>()
  const apart = new Set<string>()
  const continued = new Set(turns.map((t) => t.parent_id))
  const hasContinuedBefore = (id: string) => {
    for (let r = repeats.get(id); r; r = repeats.get(r)) if (continued.has(r)) return true
    return false
  }
  const known = new Set<string>()
  const siblings = new Map<string, GenAITurn[]>()
  let last: string | null = null
  for (const turn of turns) {
    const same = siblings.get(turn.parent_id) ?? []
    if (turn.link === 'retry' && same.length) {
      const repeated = [...same].reverse().find((t) => t.prompt === turn.prompt) ?? same.at(-1)!
      repeats.set(turn.id, repeated.id)
      if (continued.has(turn.id) && hasContinuedBefore(turn.id)) {
        apart.add(turn.id)
        previous.set(turn.id, known.has(turn.parent_id) ? turn.parent_id : null)
      } else previous.set(turn.id, repeated.id)
    } else if (turn.link === 'first') previous.set(turn.id, null)
    else previous.set(turn.id, known.has(turn.parent_id) ? turn.parent_id : last)
    siblings.set(turn.parent_id, [...same, turn])
    known.add(turn.id)
    last = turn.id
  }
  return { previous, repeats, apart }
}

export const chatTree = (turns: GenAITurn[]): ChatTree => {
  const numbers = new Map(turns.map((t, i) => [t.id, i + 1]))
  const { previous, repeats, apart } = previousOf(turns)
  const next = new Map<string, string[]>()
  for (const [id, before] of previous) {
    if (before !== null) next.set(before, [...(next.get(before) ?? []), id])
  }
  const retryOf = new Map([...repeats].map(([id, repeated]) => [id, numbers.get(repeated)!]))
  const places = new Map<string, ForkPlace[]>()

  // The call and everything after it.
  const from = (id: string) => {
    const found = new Set([id])
    for (const at of found) next.get(at)?.forEach((n) => found.add(n))
    return found
  }

  const isHead = (t: GenAITurn) => t.link !== 'retry' || apart.has(t.id)
  const lineOf = (line: GenAITurn[]): Line => {
    const at = line.find((p) => line.some((t) => (t.link === 'fork' || apart.has(t.id)) && t.parent_id === p.id))
    const heads = at ? line.filter((t) => t.parent_id === at.id && isHead(t)) : []
    if (!at || heads.length < 2) return line
    const inBranch = new Set<string>()
    const branches = heads.map(({ id }, i) => {
      const ids = from(id)
      const own = line.filter((t) => ids.has(t.id))
      for (const t of own) {
        inBranch.add(t.id)
        places.set(t.id, [...(places.get(t.id) ?? []), { fork: at.id, branch: id, number: i + 1 }])
      }
      return { id, turns: own }
    })
    return [
      ...lineOf(line.filter((t) => !inBranch.has(t.id))),
      { at: at.id, branches: branches.map((b) => ({ ...b, line: lineOf(b.turns) })) }
    ]
  }

  // Of a history: the first call, and every one that leads back to it.
  const lineIds = new Map<string, string>()
  const byLine = new Map<string, GenAITurn[]>()
  for (const turn of turns) {
    const before = previous.get(turn.id)
    const id = before ? lineIds.get(before)! : turn.id
    lineIds.set(turn.id, id)
    byLine.set(id, [...(byLine.get(id) ?? []), turn])
  }
  return { lines: [...byLine.values()].map(lineOf), numbers, retryOf, apart, places }
}

export type ChatBlock = { id: string } & (
  // retryOf: it begins with the first request sent again.
  | { kind: 'history'; retryOf?: number }
  | { kind: 'turn'; turn: GenAITurn }
  // The same request failed again and again.
  | { kind: 'tries'; turns: GenAITurn[] }
  | { kind: 'fork'; fork: string; at: number; branches: ChatBranch[]; open: string }
)

export type ChatChoice = {
  // By the fork's call: the branch the person picked; else the latest one.
  picked: Record<string, string>
  // A call of the tries that are shown one by one.
  expanded: string[]
  openCall: string
}

const failedTries = (line: Line, start: number) => {
  const tries: GenAITurn[] = []
  for (const item of line.slice(start)) {
    if (isFork(item) || !item.error || isCutOff(item)) break
    if (tries.length && item.link !== 'retry') break
    if (tries.length && callOutcome(item).text !== callOutcome(tries[0]).text) break
    tries.push(item)
  }
  return tries.length >= MIN_TRIES ? tries : []
}

// What is on screen, top to bottom.
export const chatBlocks = (tree: ChatTree, view: ChatChoice): ChatBlock[] => {
  const latest = (turns: GenAITurn[]) => Math.max(...turns.map((t) => tree.numbers.get(t.id)!))

  const blocksOf = (line: Line): ChatBlock[] => {
    const blocks: ChatBlock[] = []
    for (let i = 0; i < line.length; i++) {
      const item = line[i]
      if (isFork(item)) {
        blocks.push(...forkBlocks(item))
        continue
      }
      const tries = failedTries(line, i)
      const isShown = tries.some((t) => view.expanded.includes(t.id) || t.id === view.openCall)
      if (tries.length && !isShown) blocks.push({ kind: 'tries', id: item.id, turns: tries })
      else {
        const each = tries.length ? tries : [item]
        blocks.push(...each.map((turn) => ({ kind: 'turn' as const, id: turn.id, turn })))
      }
      i += Math.max(0, tries.length - 1)
    }
    return blocks
  }

  const forkBlocks = (fork: Fork): ChatBlock[] => {
    const newest = Math.max(...fork.branches.map((b) => latest(b.turns)))
    const branches = fork.branches.map((b, i) => ({
      id: b.id,
      number: i + 1,
      calls: b.turns.length,
      isLatest: latest(b.turns) === newest
    }))
    const wanted = view.picked[fork.at]
    const open =
      fork.branches.find((b) => b.id === wanted) ??
      fork.branches[branches.findIndex((b) => b.isLatest)]
    return [
      {
        kind: 'fork',
        id: `fork-${fork.at}`,
        fork: fork.at,
        at: tree.numbers.get(fork.at)!,
        branches,
        open: open.id
      },
      ...blocksOf(open.line)
    ]
  }

  // A line begins with a call: a fork comes after one.
  const retried = (line: Line) => tree.retryOf.get((line[0] as GenAITurn).id)
  return tree.lines.flatMap((line, i) => [
    ...(i ? [{ kind: 'history' as const, id: `history-${i}`, retryOf: retried(line) }] : []),
    ...blocksOf(line)
  ])
}

export const turnsOf = (block: ChatBlock): GenAITurn[] => {
  if (block.kind === 'turn') return [block.turn]
  return block.kind === 'tries' ? block.turns : []
}
