import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { useLlmQuery } from './use-llm-query'

const setup = async (path: string) => {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/llm-calls', component: { template: '<i/>' } }] })
  await router.push(path)
  let api!: ReturnType<typeof useLlmQuery>
  mount({ setup: () => { api = useLlmQuery(0); return () => null } }, { global: { plugins: [router] } })
  return { router, api }
}

describe('useLlmQuery', () => {
  it('several filters removed in one tick are all gone', async () => {
    const { router, api } = await setup('/llm-calls?provider=openai&errors=yes&model=a&call=c1')
    api.setFilters({ provider: '' })
    api.setFilters({ errors: '' })
    api.setFilters({ model: '' })
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ call: 'c1' })
  })

  it('Back brings the filters back', async () => {
    const { router, api } = await setup('/llm-calls?provider=openai')
    await router.push('/llm-calls?provider=gemini')
    expect(api.filters.value.provider).toBe('gemini')
    router.back()
    await flushPromises()
    await new Promise((r) => setTimeout(r))
    expect(api.filters.value.provider).toBe('openai')
  })

  it('typed search reaches the filters after a pause', async () => {
    const { api } = await setup('/llm-calls')
    api.search.value = ' refund '
    await new Promise((r) => setTimeout(r, 5))
    expect(api.filters.value.q).toBe('refund')
  })
})
