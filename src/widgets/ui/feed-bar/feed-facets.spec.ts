import { describe, expect, it } from 'vitest'
import { facetFilters, withFacets } from './feed-facets'

const host = { key: 'host', value: 'web-1', not: false }

describe('feed facets as filters of the bar', () => {
  it('host and environment are in the bar, the rest and the tags under «+ Filter»', () => {
    const list = facetFilters([host], { host: [{ value: 'web-1', count: 3 }], 'tag:queue': [] }, 'ready')
    expect(list.filter((f) => !f.rare).map((f) => f.id)).toEqual(['host', 'env'])
    expect(list.map((f) => f.id)).toContain('tag:queue')
    expect(list[0]).toMatchObject({ value: ['web-1'], not: [], options: [{ value: 'web-1', count: 3 }] })
  })

  it('a tag named only by a link is there too, with what it excludes', () => {
    const list = facetFilters([{ key: 'tag:os', value: 'mac', not: true }], {}, 'ready')
    expect(list.find((f) => f.id === 'tag:os')).toMatchObject({ value: [], not: ['mac'] })
  })

  it('a change of one field leaves the others', () => {
    expect(withFacets([host, { key: 'env', value: 'prod', not: false }], { env: { value: [], not: ['dev'] } })).toEqual([
      host,
      { key: 'env', value: 'dev', not: true }
    ])
  })
})
