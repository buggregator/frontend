import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { setShell } from '@/shared/lib/shell'
import { HeaderToolbarPortal } from '@/shared/ui'
import { PageFrame } from './index'

describe('PageFrame', () => {
  beforeEach(() => setActivePinia(createPinia()))
  afterEach(() => {
    setShell(null)
    document.body.innerHTML = ''
  })

  it('hands the page to the shell in use, and to another one at once when it changes', async () => {
    const shell = (name: string) => ({
      component: {
        props: ['title', 'count'],
        template: `<section class="${name}">{{ title }} {{ count.shown }}<slot name="controls" /><slot /></section>`
      }
    })
    setShell(shell('one'))
    const w = mount(PageFrame, {
      props: { title: 'Logs', count: { shown: 3 } },
      slots: { controls: '<b>Clear</b>', default: '<p>lines</p>' }
    })
    expect(w.get('.one').text()).toBe('Logs 3Clearlines')

    setShell(shell('two'))
    await nextTick()
    expect(w.find('.one').exists()).toBe(false)
    expect(w.get('.two').text()).toBe('Logs 3Clearlines')
  })

  it('without a shell the page still has its title, actions and content', () => {
    const w = mount(PageFrame, {
      props: { title: 'Logs' },
      slots: { controls: '<b>Clear</b>', default: '<p>lines</p>' }
    })
    expect(w.get('h1').text()).toBe('Logs')
    expect(w.get('header').text()).toContain('Clear')
    expect(w.get('main').text()).toBe('lines')
  })

  it('a part of the page fills the second row only while the header has one', async () => {
    const toolbar = ref(true)
    const Page = defineComponent(
      () => () =>
        h(PageFrame, { title: 'Event', toolbar: toolbar.value }, () =>
          h(HeaderToolbarPortal, () => h('i', { class: 'tabs' }))
        )
    )
    const w = mount(Page, { attachTo: document.body })
    await nextTick()
    expect(document.querySelector('#app-header-toolbar .tabs')).not.toBeNull()

    toolbar.value = false
    await nextTick()
    expect(document.querySelector('main .tabs')).not.toBeNull()
    w.unmount()
  })
})
