import { describe, expect, it } from 'vitest'
import { barFiltersOf, isNarrowed, parseLlmQuery, patchOf, toApiQuery, toLlmQuery } from './llm-filters'

const NONE = parseLlmQuery({})

describe('llm filters in the URL', () => {
  it('the last day by default; defaults stay out of the URL', () => {
    expect(NONE.window).toBe('24h')
    expect(toLlmQuery(NONE)).toEqual({})
  })

  it('a link brings the same view back', () => {
    const query = { window: '7d', q: 'refund', provider: 'openai', model: 'gpt-4.1', source: 'span', service: 'bot', errors: 'yes', tools: 'no', trace: 't1' }
    expect(toLlmQuery(parseLlmQuery(query))).toEqual(query)
  })

  it('values it does not know are dropped: the server would answer 400', () => {
    expect(parseLlmQuery({ window: 'soon', source: 'x', errors: '1' })).toEqual(NONE)
  })
})

describe('toApiQuery', () => {
  it('names the filters as the server does', () => {
    const f = { ...NONE, errors: 'yes' as const, tools: 'no' as const, conversation: 'c1', q: 'x' }
    expect(toApiQuery(f, 'shop')).toMatchObject({
      window: '24h', project: 'shop', has_error: 'true', has_tool_calls: 'false', conversation_id: 'c1', q: 'x'
    })
  })
})

describe('the filters of the bar', () => {
  const model = (provider: string, name: string, calls: number) => ({ provider, model: name, calls })
  const STATS = {
    total: { calls: 9, errors: 2 },
    models: [model('openai', 'a', 3), model('openai', 'b', 4), model('gemini', 'c', 2)]
  } as never
  const find = (id: string, filters = NONE) => barFiltersOf(filters, STATS).find((f) => f.id === id)!

  it('has the providers and models of the period, counted', () => {
    expect(find('provider').options).toEqual([{ value: 'openai', count: 7 }, { value: 'gemini', count: 2 }])
    expect(find('model').options.map((o) => o.value)).toEqual(['b', 'a', 'c'])
    expect(find('errors').options).toEqual([{ value: 'yes', label: 'With errors', count: 2 }])
  })

  it('«Without errors» of an older link is there while it is on', () => {
    const filters = parseLlmQuery({ errors: 'no' })
    expect(isNarrowed(filters)).toBe(true)
    expect(find('errors', filters)).toMatchObject({ value: ['no'], options: [{ value: 'yes' }, { value: 'no' }] })
  })

  it('takes what the bar gives, and nothing else', () => {
    const picked = (value: string) => ({ value: [value], not: [] })
    expect(patchOf({ model: picked('gpt-4.1') })).toEqual({ model: 'gpt-4.1' })
    expect(patchOf({ errors: { value: [], not: [] } })).toEqual({ errors: '' })
    expect(patchOf({ nope: picked('x') })).toEqual({})
  })
})
