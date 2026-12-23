import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { ServiceChain } from '.'

const chain = (services?: string[]) => mount(ServiceChain, { props: { services } })

describe('ServiceChain', () => {
  it('an arrow between the services, read as «to»', () => {
    const w = chain(['shop-web', 'checkout-api'])
    expect(w.text()).toBe('shop-web to checkout-api')
    expect(w.findAll('[data-icon="arrow-right"]')).toHaveLength(1)
  })

  it('cuts a long chain in the middle; the tooltip has all of it', () => {
    const w = chain(['a', 'b', 'c', 'd', 'e'])
    expect(w.text()).toBe('a to b to … to e')
    expect(w.attributes('title')).toBe('a, b, c, d, e')
  })

  it('nothing without services', () => {
    expect(chain().text()).toBe('')
  })
})
