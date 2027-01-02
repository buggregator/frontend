import { useFormats } from '@/shared/lib/formats'
import { numberText } from '@/shared/lib/formats/count-text'
import type { McpAnswer, McpClient } from '../types'

const { formatFileSize } = useFormats()


// What Claude Code takes from one answer; other agents have limits we do not know.
const LIMIT = { client: 'claude-code', tokens: 25_000, chars: 50_000 }

/** How long an answer is, whether all of it is here, and whether the agent could take it. */
export const answerFacts = (answer: McpAnswer, client: McpClient | null) => {
  const text = answer.text ?? ''
  // The server counts characters, a string of ours UTF-16 units.
  const isCut = Array.from(text).length < answer.chars
  const shown = new TextEncoder().encode(text).length
  return {
    length: `${numberText(answer.chars)} characters, about ${numberText(answer.tokens_about)} tokens`,
    isCut,
    cut: isCut ? `Shown is the start, ${formatFileSize(shown)} of ${formatFileSize(answer.size)}.` : '',
    // Stored in part: the agent had more than there is to download.
    kept: answer.truncated
      ? `Only the start of this answer is kept, the whole was ${formatFileSize(answer.size)}. The agent got all of it.`
      : '',
    isOverLimit:
      client?.name === LIMIT.client && (answer.tokens_about > LIMIT.tokens || answer.chars > LIMIT.chars),
    limit: `Its limit is ${numberText(LIMIT.chars)} characters or ${numberText(LIMIT.tokens)} tokens.`
  }
}

/** An object or a list out of a text that is one; undefined for any other text. */
export const jsonOf = (text: string): unknown => {
  if (!/^\s*[[{]/.test(text)) return undefined
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}
