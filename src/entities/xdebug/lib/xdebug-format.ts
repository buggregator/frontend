import type { XdebugClosedReason, XdebugFrame, XdebugSession, XdebugVar } from '../types'

const stripScheme = (file: string) => file.replace(/^file:\/\//, '')

export const splitPath = (file: string | undefined) => {
  const path = stripScheme(file ?? '')
  const cut = path.lastIndexOf('/') + 1
  return { dir: path.slice(0, cut), name: path.slice(cut) }
}

export const shortFile = (file: string | undefined) => splitPath(file).name

export const sessionTitle = (s: XdebugSession) => s.target || shortFile(s.entry_file) || `Session #${s.id}`

// A tombstone is a closed session the server keeps for ten minutes.
export const isLive = (s: XdebugSession) => !s.closed_reason && s.state !== 'stopped' && s.state !== 'detached'

const duration = (seconds: number | undefined) => {
  if (!seconds) return 'a while'
  if (seconds % 60 === 0) return `${seconds / 60} ${seconds === 60 ? 'minute' : 'minutes'}`
  return `${seconds} seconds`
}

export const closedReasonText = (reason: XdebugClosedReason | undefined, ideAddr: string, idleSeconds?: number) => {
  switch (reason) {
    case 'ide_unreachable':
      return `IDE not reachable at ${ideAddr}. The script ran on without debugging.`
    case 'ide_closed':
      return 'The IDE closed the connection. The script ran on without debugging.'
    case 'engine_closed':
      return 'Xdebug closed the connection before the script reported its end.'
    case 'finished':
      return 'The script ran to the end.'
    case 'stopped':
      return 'The session was stopped.'
    case 'detached':
      return 'The script runs on to the end without pausing again.'
    case 'idle_detached':
      return `Released after ${duration(idleSeconds)} without a command. The script ran on to the end.`
    default:
      return 'The session has ended.'
  }
}

// The script ran to its end: a normal close, not a warning.
export const isFinished = (s: XdebugSession) => s.closed_reason === 'finished'

// Finished, or let go with «Release»: the end that was asked for, no warning.
export const isNormalEnd = (s: XdebugSession) => isFinished(s) || s.closed_reason === 'detached'

// Headline of a tombstone: finished, released from here (UI, agent, idle guard), dropped by the IDE, or ended.
export const closedTitle = (s: XdebugSession) => {
  if (isFinished(s)) return 'Finished.'
  if (s.closed_reason === 'detached' || s.closed_reason === 'idle_detached') return 'Released.'
  return s.state === 'detached' ? 'Detached.' : 'Ended.'
}

export type FrameRow =
  | { kind: 'frame'; frame: XdebugFrame }
  | { kind: 'group'; count: number; first: number }

// Folds each run of vendor frames into one «N framework frames» row. A run
// stays open when it holds the selected frame or the person expanded it
// (`expanded` holds the level of the run's first frame).
export const foldFrames = (frames: XdebugFrame[], selected: number, expanded: Set<number>): FrameRow[] => {
  const rows: FrameRow[] = []
  let i = 0
  while (i < frames.length) {
    if (!frames[i].vendor) {
      rows.push({ kind: 'frame', frame: frames[i] })
      i += 1
      continue
    }
    let end = i
    while (end < frames.length && frames[end].vendor) end += 1
    const run = frames.slice(i, end)
    const first = run[0].level
    if (expanded.has(first) || run.some((f) => f.level === selected)) {
      run.forEach((frame) => rows.push({ kind: 'frame', frame }))
    } else {
      rows.push({ kind: 'group', count: run.length, first })
    }
    i = end
  }
  return rows
}

export const hasChildren = (v: XdebugVar) => (v.type === 'object' || v.type === 'array') && (v.numchildren ?? 0) > 0

export const varSummary = (v: XdebugVar): { text: string; count: string } => {
  if (v.type === 'object') return { text: (v.class ?? 'object').split('\\').pop() ?? 'object', count: `{${v.numchildren ?? 0}}` }
  if (v.type === 'array') return { text: 'array', count: `(${v.numchildren ?? 0})` }
  if (v.type === 'string') return { text: `"${v.value ?? ''}"`, count: '' }
  if (v.type === 'bool') return { text: v.value === '1' ? 'true' : 'false', count: '' }
  if (v.type === 'null' || v.value === undefined) return { text: v.type === 'null' ? 'null' : v.type, count: '' }
  return { text: v.value, count: '' }
}

// What one loaded node showed at a pause. `whole`: all its children were loaded.
export type SeenValue = { text: string; parent: string | null; whole: boolean }

const isWhole = (v: XdebugVar) => (v.children?.length ?? 0) >= (v.numchildren ?? 0)

// fullname → printed value of every loaded node, to diff two pauses.
export const flattenValues = (vars: XdebugVar[], into = new Map<string, SeenValue>(), parent: string | null = null) => {
  vars.forEach((v) => {
    const { text, count } = varSummary(v)
    into.set(v.fullname, { text: `${v.type}:${text}${count}`, parent, whole: isWhole(v) })
    if (v.children) flattenValues(v.children, into, v.fullname)
  })
  return into
}

// A name not seen before is new only when all its siblings were seen: else
// its row was just closed or on a page not loaded at the previous pause.
export const changedNames = (before: Map<string, SeenValue> | null, after: Map<string, SeenValue>) => {
  const changed = new Set<string>()
  if (!before) return changed
  after.forEach(({ text, parent }, name) => {
    const was = before.get(name)
    const isChanged = was ? was.text !== text : parent === null || !!before.get(parent)?.whole
    if (isChanged) changed.add(name)
  })
  return changed
}
