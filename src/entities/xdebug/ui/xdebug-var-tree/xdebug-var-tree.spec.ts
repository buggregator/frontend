import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import type { XdebugVar } from '../../types'
import XdebugVarTree from './xdebug-var-tree.vue'

const items = (qty: string): XdebugVar[] => [{
  name: '$items', fullname: '$items', type: 'array', numchildren: 1,
  children: [{
    name: '0', fullname: '$items[0]', type: 'array', numchildren: 1,
    children: [{ name: 'qty', fullname: '$items[0][qty]', type: 'int', value: qty }]
  }]
}]

const row = (w: ReturnType<typeof mount>, key: string) => w.find(`[data-key="${key}"]`)

describe('XdebugVarTree', () => {
  it('keeps nested rows, their marks and the focus when new values come', async () => {
    const w = mount(XdebugVarTree, {
      attachTo: document.body,
      props: { vars: items('1'), open: new Set(['$items', '$items[0]']) }
    })
    const leaf = row(w, '$items[0][qty]').element as HTMLElement
    leaf.focus()

    await w.setProps({ vars: items('2'), changed: new Set(['$items[0][qty]']) })

    expect(row(w, '$items[0]').attributes('aria-expanded')).toBe('true')
    expect(row(w, '$items[0][qty]').text()).toContain('changed')
    expect(document.activeElement).toBe(leaf)
    w.unmount()
  })

  it('asks to open and close a row by click and by arrows', async () => {
    const w = mount(XdebugVarTree, { props: { vars: items('1'), open: new Set<string>() } })
    await row(w, '$items').trigger('click')
    await row(w, '$items').trigger('keydown', { key: 'ArrowRight' })
    await w.setProps({ open: new Set(['$items']) })
    await row(w, '$items').trigger('keydown', { key: 'ArrowLeft' })

    expect(w.emitted('toggle')).toEqual([['$items'], ['$items'], ['$items']])
  })
})
