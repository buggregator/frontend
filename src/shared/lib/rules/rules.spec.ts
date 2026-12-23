import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { ApiError } from '../api-request'
import { createRulesOn, useRuleApi, useRuleDraft, useRuleList } from './index'

type Rule = { id: string; enabled: boolean; read_only: boolean }

const answer = (body: string, status = 200) =>
  vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response(body, { status }))))
const listOf = () => {
  const api = useRuleApi<Rule, { enabled: boolean }>('/api/x')
  return useRuleList({ api, toInput: ({ enabled }: Rule) => ({ enabled }), clean: (i) => i, on: ref(null) })
}

describe('shared rules (SMTP rules, HTTP proxy rules)', () => {
  beforeEach(() => setActivePinia(createPinia()))
  afterEach(() => vi.unstubAllGlobals())

  // An older server answers an unknown /api route with the page itself.
  it.each([
    ['the page’s HTML with 200', '<!doctype html>', 200],
    ['JSON without a list', '{}', 200],
    ['404', '{"message":"nope"}', 404]
  ])('a server without the route (%s): unsupported', async (_, body, status) => {
    answer(body, status)
    const list = listOf()
    await list.load()
    expect(list.state.value).toBe('unsupported')
  })

  it('a 500 is an error, not an older server; an empty list is ready', async () => {
    answer('{"message":"db"}', 500)
    const list = listOf()
    await list.load()
    expect(list.state.value).toBe('error')
    answer('{"data":null}')
    await list.load()
    expect(list.state.value).toBe('ready')
    expect(list.rules.value).toEqual([])
  })

  it('counts the enabled rules once per page load, and asks again after a failure', async () => {
    const list = vi.fn<() => Promise<{ enabled: boolean }[]>>().mockRejectedValueOnce(new Error('down'))
    list.mockResolvedValue([{ enabled: true }, { enabled: false }])
    const { on, load } = createRulesOn(list)
    await Promise.all([load(), load()])
    expect(on.value).toBeNull()
    expect(list).toHaveBeenCalledTimes(1)
    await load()
    await load()
    expect(on.value).toBe(1)
    expect(list).toHaveBeenCalledTimes(2)
  })

  it('a read-only rule on save: says where it comes from', async () => {
    const d = useRuleDraft<{ a: string }>({ save: () => Promise.reject(new ApiError('no', 409)), validate: () => ({}) })
    d.open({ a: '1' })
    expect(await d.submit()).toBe(false)
    expect(d.formError.value).toContain('buggregator.yaml')
  })
})
