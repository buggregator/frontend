import { describe, expect, it } from 'vitest'
import { chipsOf, facetsOf, parseLlmQuery, patchOf, toApiQuery, toLlmQuery, withoutChip } from './llm-filters'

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

describe('chips', () => {
  it('one per filter; the period and the search have their own controls', () => {
    const f = { ...NONE, window: 'all', q: 'x', provider: 'gemini', errors: 'yes' as const }
    expect(chipsOf(f)).toEqual([
      { id: 'provider', name: 'Provider', value: 'gemini' },
      { id: 'errors', name: 'Errors', value: 'yes' }
    ])
    expect(withoutChip('errors')).toEqual({ errors: '' })
  })

  it('takes what the picker gives, and nothing else', () => {
    expect(patchOf({ key: 'model', value: 'gpt-4.1' })).toEqual({ model: 'gpt-4.1' })
    expect(patchOf({ key: 'errors', value: 'maybe' })).toEqual({})
    expect(patchOf({ key: 'nope', value: 'x' })).toEqual({})
  })
})

describe('facetsOf', () => {
  it('offers the providers and models of the period, counted, and yes/no for the rest', () => {
    const model = (provider: string, name: string, calls: number) => ({ provider, model: name, calls })
    const facets = facetsOf({ total: { calls: 9, errors: 2 }, models: [model('openai', 'a', 3), model('openai', 'b', 4), model('gemini', 'c', 2)] } as never)
    expect(facets.provider).toEqual([{ value: 'openai', count: 7 }, { value: 'gemini', count: 2 }])
    expect(facets.model.map((v) => v.value)).toEqual(['b', 'a', 'c'])
    expect(facets.errors).toEqual([{ value: 'yes', count: 2 }, { value: 'no', count: 7 }])
    expect(facets.source.map((v) => v.value)).toEqual(['proxy', 'span'])
  })
})
