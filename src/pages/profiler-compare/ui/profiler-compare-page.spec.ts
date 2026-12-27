import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'
import { ProfileCompare, useProfilerCompare } from '@/entities/profiler'
import { RouteName } from '@/shared/types'
import ProfilerComparePage from './profiler-compare-page.vue'

const EMPTY = { render: () => null }
const routes = [
  { path: '/', component: EMPTY },
  { path: '/profiler/compare', name: RouteName.ProfilerCompare, component: EMPTY },
  { path: '/:type', name: RouteName.EventList, component: EMPTY }
]

describe('ProfilerComparePage: both profiles are in the address', () => {
  let router: Router
  const { compareBase, reset } = useProfilerCompare()

  const open = async (path: string) => {
    router = createRouter({ history: createMemoryHistory(), routes })
    await router.push('/')
    await router.push(path)
    const page = mount(ProfilerComparePage, {
      global: {
        plugins: [router],
        stubs: { PageFrame: { template: '<div><slot name="controls" /><slot /></div>' }, ProfileCompare: true }
      }
    })
    await flushPromises()
    return page
  }

  beforeEach(() => {
    setActivePinia(createPinia())
    reset()
  })

  it('a link opens the comparison, nothing was picked before', async () => {
    const page = await open('/profiler/compare?base=a&compare=b')
    expect(page.getComponent(ProfileCompare).props()).toMatchObject({ baseId: 'a', compareId: 'b' })
    expect(router.currentRoute.value.fullPath).toBe('/profiler/compare?base=a&compare=b')
  })

  it('«Swap» turns the address round, too', async () => {
    const page = await open('/profiler/compare?base=a&compare=b')
    page.getComponent(ProfileCompare).vm.$emit('swap')
    await flushPromises()
    expect(router.currentRoute.value.fullPath).toBe('/profiler/compare?base=b&compare=a')
    expect(page.getComponent(ProfileCompare).props()).toMatchObject({ baseId: 'b', compareId: 'a' })
  })

  it('«Other profile» keeps the first one and goes to the list', async () => {
    const page = await open('/profiler/compare?base=a&compare=b')
    page.getComponent(ProfileCompare).vm.$emit('other')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/profiler')
    expect(compareBase.value).toBe('a')
  })

  it('an open comparison ends the pick, also after «Other profile» and Back', async () => {
    compareBase.value = 'a'
    await open('/profiler/compare?base=a&compare=b')
    expect(compareBase.value).toBeNull()
  })

  it.each(['', '?base=a', '?compare=b', '?base=&compare=b', '?base=a&base=c&compare=b'])(
    'without two profiles («%s») it is the list, and Back does not return here',
    async (query) => {
      const page = await open(`/profiler/compare${query}`)
      expect(page.findComponent(ProfileCompare).exists()).toBe(false)
      expect(router.currentRoute.value.path).toBe('/profiler')
      router.back()
      await flushPromises()
      expect(router.currentRoute.value.path).toBe('/')
    }
  )
})
