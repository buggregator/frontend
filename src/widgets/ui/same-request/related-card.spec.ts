import { mount, RouterLinkStub } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import RelatedCard from './related-card.vue'
import type { RequestRow } from './request-rows'

const rows = (n: number): RequestRow[] =>
  Array.from({ length: n }, (_, i) => ({ key: `${i}`, type: 'smtp', name: 'Mail', title: `Mail ${i}`, to: `/smtp/${i}` }))
const router = createRouter({
  history: createMemoryHistory(),
  routes: [{ path: '/:rest(.*)*', component: RouterLinkStub }]
})
const open = (props: InstanceType<typeof RelatedCard>['$props']) =>
  mount(RelatedCard, { props, global: { plugins: [router] }, attachTo: document.body })

describe('RelatedCard', () => {
  it('each row is one link', () => {
    const w = open({ title: 'Same request', rows: rows(2) })
    expect(w.findAll('a').map((a) => [a.attributes('href'), a.text()])).toEqual([
      ['/smtp/0', 'Mail:Mail 0'],
      ['/smtp/1', 'Mail:Mail 1']
    ])
    w.unmount()
  })

  it('a long list opens by a button, the focus goes to the first new row', async () => {
    const w = open({ title: 'Around the same time', hint: 'A guess', rows: rows(9) })
    expect(w.findAll('a')).toHaveLength(5)
    expect(w.text()).toContain('A guess')
    const more = w.get('[data-test="related-more"]')
    expect(more.text()).toBe('Show 4 more')
    await more.trigger('click')
    await w.vm.$nextTick()
    expect(w.findAll('a')).toHaveLength(9)
    expect(document.activeElement?.getAttribute('href')).toBe('/smtp/5')
    w.unmount()
  })

  it('one row over the first five is just shown', () => {
    const w = open({ title: 'Same request', rows: rows(6) })
    expect(w.findAll('a')).toHaveLength(6)
    expect(w.find('[data-test="related-more"]').exists()).toBe(false)
    w.unmount()
  })

  it('asked again and nothing found: the focus goes to the page', async () => {
    const main = document.createElement('main')
    main.id = 'main-content'
    main.tabIndex = -1
    document.body.append(main)
    const w = open({ title: 'Same request', error: 'database is locked' })
    await w.get('button').trigger('click')
    w.unmount()
    expect(document.activeElement).toBe(main)
    main.remove()
  })

  it('a failure can be tried again', async () => {
    const w = open({ title: 'Same request', error: 'database is locked' })
    expect(w.get('[role="status"]').text()).toContain('database is locked')
    w.get('button').element.focus()
    await w.get('button').trigger('click')
    expect(w.emitted('retry')).toHaveLength(1)
    await w.setProps({ busy: true })
    expect(document.activeElement).toBe(w.get('button').element)
    await w.setProps({ busy: false, error: '', rows: rows(2) })
    await w.vm.$nextTick()
    expect(document.activeElement?.getAttribute('href')).toBe('/smtp/0')
    w.unmount()
  })
})
