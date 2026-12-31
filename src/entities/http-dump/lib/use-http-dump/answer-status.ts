import type { TagTone } from '@/shared/ui/event-tag'
import type { HttpDumpAnswerCut, HttpDumpResponse } from '../../types'

const codeTone = (code: number): TagTone => {
  if (code >= 500) return 'err'
  if (code >= 400) return 'warn'
  return code >= 300 ? 'info' : 'ok'
}

// The app may leave on purpose; the API that breaks off is a failure.
const answerTone = ({ status_code: code, cut }: HttpDumpResponse): TagTone => {
  if (!cut) return codeTone(code)
  return cut.by === 'client' && code < 500 ? 'warn' : 'err'
}

// The status as the feed and the page show it: a 200 that broke off is no plain 200.
export const answerStatus = (answer: HttpDumpResponse) => ({
  text: answer.cut ? `${answer.status_code}, cut off` : String(answer.status_code),
  tone: answerTone(answer)
})

export const cutReason = ({ by }: HttpDumpAnswerCut): string =>
  by === 'client'
    ? 'The app left before the whole answer came.'
    : 'The API broke off in the middle of the answer.'
