import { computed, onScopeDispose, ref } from 'vue'
import type { MockOpenAPIImport, MockOpenAPIResult, MockRule, MockService } from '../types'
import { failureOf, serviceGroup, type MockFailure } from './mock-services'
import { MockApiError, useMockRequests } from './use-mock-requests'

type Step =
  | { kind: 'idle' }
  | { kind: 'loading'; service: MockService }
  | { kind: 'failed'; service: MockService; failure: MockFailure }

type Options = {
  rules: () => MockRule[]
  addToGroup: (input: MockOpenAPIImport, signal?: AbortSignal) => Promise<MockOpenAPIResult>
}

// The services the server can mock by name. One press imports the usual
// methods of one; it only ever adds, so rules somebody edited stay.
export const useMockServices = ({ rules, addToGroup }: Options) => {
  const { getServices } = useMockRequests()

  const services = ref<MockService[]>([])
  // The list could not be read, though the server may have it.
  const isUnlisted = ref(false)
  const step = ref<Step>({ kind: 'idle' })
  let request: AbortController | null = null

  // A server without the list: only a spec of one's own is offered.
  const load = async () => {
    isUnlisted.value = false
    try {
      services.value = await getServices()
    } catch (e) {
      services.value = []
      isUnlisted.value = !(e instanceof MockApiError && [404, 405].includes(e.status))
    }
  }

  const sizes = computed(() => {
    const out = new Map<string, number>()
    services.value.forEach((s) => {
      const n = rules().filter((r) => !r.read_only && r.group === serviceGroup(s)).length
      if (n) out.set(s.id, n)
    })
    return out
  })

  const reset = () => {
    request?.abort()
    request = null
    step.value = { kind: 'idle' }
  }

  // null: stopped or failed; the step says which.
  const press = async (service: MockService): Promise<MockOpenAPIResult | null> => {
    reset()
    const mine = (request = new AbortController())
    step.value = { kind: 'loading', service }
    try {
      const result = await addToGroup({ service: service.id }, mine.signal)
      if (request !== mine) return null
      step.value = { kind: 'idle' }
      return result
    } catch (e) {
      if (request === mine) step.value = { kind: 'failed', service, failure: failureOf(e) }
      return null
    }
  }

  onScopeDispose(() => request?.abort())

  return { services, isUnlisted, sizes, step, load, press, reset }
}
