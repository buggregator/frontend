import { ref } from 'vue'
import { REST_API_URL } from '@/shared/lib/io'
import type { MockRule } from '../types'
import { formatJson } from './mock-format'
import { samplePath } from './use-mock-template'

export interface MockTryAnswer {
  status: number
  ms: number
  // The first lines of the body; `more` lines are left out.
  body: string
  more: number
}

const SHOWN_LINES = 9

// Sends a real request to a rule, so it shows in the list of requests too.
export const useMockTry = () => {
  const answer = ref<MockTryAnswer | null>(null)
  const error = ref('')
  const busy = ref(false)

  // Only the newest request may write: another service may be shown by then.
  let runs = 0

  const send = async (rule: MockRule, project: string) => {
    const run = ++runs
    busy.value = true
    error.value = ''
    const started = performance.now()
    try {
      const method = rule.method === 'ANY' ? 'GET' : rule.method
      const hasBody = !['GET', 'HEAD', 'OPTIONS'].includes(method)
      const res = await fetch(`${REST_API_URL}/mock${samplePath(rule.path)}`, {
        method,
        headers: {
          ...(hasBody ? { 'Content-Type': 'application/json' } : {}),
          ...(project ? { 'X-Buggregator-Project': project } : {})
        },
        body: hasBody ? '{}' : undefined
      })
      const text = await res.text()
      if (run !== runs) return
      const lines = (formatJson(text) ?? text).split('\n')
      answer.value = {
        status: res.status,
        ms: Math.round(performance.now() - started),
        body: lines.slice(0, SHOWN_LINES).join('\n'),
        more: Math.max(0, lines.length - SHOWN_LINES)
      }
    } catch {
      if (run !== runs) return
      answer.value = null
      error.value = 'No answer from Buggregator. Is the server running?'
    } finally {
      if (run === runs) busy.value = false
    }
  }

  const reset = () => {
    runs++
    busy.value = false
    answer.value = null
    error.value = ''
  }

  return { answer, error, busy, send, reset }
}
