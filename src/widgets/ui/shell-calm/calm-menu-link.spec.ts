import { mount, RouterLinkStub } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import CalmMenuLink from './calm-menu-link.vue'

const counts = (total: number, fresh: number, props = {}) => {
  const menu = { isShown: () => true, total: () => total, fresh: () => fresh, isActive: () => false }
  const link = mount(CalmMenuLink, {
    props: { id: 'http-dump', menu, short: true, counted: true, ...props },
    global: { stubs: { RouterLink: RouterLinkStub } }
  })
  return { said: link.findAll('.calm-item__count').map((n) => n.text()), name: link.attributes('aria-label') }
}

describe('CalmMenuLink', () => {
  it('news stand beside the total, never instead of it', () => {
    expect(counts(131, 0).said).toEqual(['131'])
    expect(counts(132, 1)).toEqual({ said: ['132', '+1'], name: 'HTTP, 1 new, 132 in all' })
    expect(counts(1500, 240).said).toEqual(['999+', '99+'])
  })

  it('without event counts only the news are left', () => {
    expect(counts(132, 1, { counted: false }).said).toEqual(['+1'])
  })

  it('the wide entries have the total alone', () => {
    expect(counts(20, 3, { id: 'errors', short: false }).said).toEqual(['20'])
  })
})
