import { flushPromises, mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import { defineComponent, h, type Ref } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { usePendingNavigation } from './use-pending-navigation'

it('says that a page still loads, until the last one asked for has come or failed', async () => {
  const page = { render: () => h('p') }
  let loadA = (_: typeof page) => {}
  let failB = (_: Error) => {}
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: page },
      { path: '/a', component: () => new Promise<typeof page>((done) => (loadA = done)) },
      { path: '/b', component: () => new Promise<typeof page>((_, fail) => (failB = fail)) }
    ]
  })
  await router.push('/')
  let isPending!: Ref<boolean>
  const wrapper = mount(
    defineComponent(() => {
      isPending = usePendingNavigation()
      return () => h('div')
    }),
    { global: { plugins: [router] } }
  )
  await flushPromises()
  expect(isPending.value).toBe(false)

  router.push('/a')
  await flushPromises()
  expect(isPending.value).toBe(true)
  const toB = router.push('/b').catch(() => {})
  await flushPromises()
  // The first one is cancelled, the second still loads.
  loadA(page)
  await flushPromises()
  expect(isPending.value).toBe(true)
  failB(new Error('no chunk'))
  await toB
  expect(isPending.value).toBe(false)
  wrapper.unmount()
})
