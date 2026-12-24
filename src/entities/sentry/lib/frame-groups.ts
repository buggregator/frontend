import type { SentryException, SentryFrame } from '../types'
import { frameFile } from './frames'

export type FrameGroup = { library: boolean; frames: { frame: SentryFrame; index: number }[] }

// The frames of a stack, newest first. Two and more frames of libraries in a row
// are one group, folded on the page; a stack of libraries only stays open.
// `open` is never folded away.
export const frameGroups = (frames: SentryFrame[], open: number): FrameGroup[] => {
  const foldable = frames.some((f) => f.in_app !== false)
  const groups: FrameGroup[] = []
  frames.forEach((frame, index) => {
    const library = foldable && frame.in_app === false && index !== open
    const last = groups[groups.length - 1]
    if (library && last?.library) last.frames.push({ frame, index })
    else groups.push({ library, frames: [{ frame, index }] })
  })
  return groups.map((g) => ({ ...g, library: g.library && g.frames.length > 1 }))
}

// A stack as text, to paste into a chat or an issue.
export const traceText = ({ type, value, stacktrace }: SentryException): string =>
  [
    [type, value].filter(Boolean).join(': '),
    ...[...(stacktrace?.frames ?? [])]
      .reverse()
      .map((f) => `  at ${f.function || '{main}'} (${frameFile(f) || 'unknown'}${f.lineno ? `:${f.lineno}` : ''})`)
  ].join('\n')
