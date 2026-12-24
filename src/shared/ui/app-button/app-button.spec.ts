import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { AppButton } from '.'

describe('AppButton', () => {
  it('is a button that does not send a form, unless asked to', () => {
    expect(mount(AppButton, { slots: { default: 'Save' } }).attributes('type')).toBe('button')
    expect(mount(AppButton, { props: { type: 'submit' } }).attributes('type')).toBe('submit')
  })

  it('names an icon alone', () => {
    const button = mount(AppButton, { props: { icon: 'times', iconOnly: true, label: 'Close' } })
    expect(button.attributes()).toMatchObject({ 'aria-label': 'Close', title: 'Close' })
    expect(button.text()).toBe('')
  })

  it('says it is pressed only when it can be', () => {
    expect(mount(AppButton).attributes('aria-pressed')).toBeUndefined()
    expect(mount(AppButton, { props: { pressed: false } }).attributes('aria-pressed')).toBe('false')
    expect(mount(AppButton, { props: { pressed: true } }).attributes('aria-pressed')).toBe('true')
  })

  it('takes no click while busy, and keeps its place in the Tab order', async () => {
    const onClick = vi.fn()
    const button = mount(AppButton, { props: { busy: true }, attrs: { onClick } })
    await button.trigger('click')
    expect(onClick).not.toHaveBeenCalled()
    expect(button.attributes('aria-busy')).toBe('true')
    expect(button.attributes('disabled')).toBeUndefined()

    await button.setProps({ busy: false })
    await button.trigger('click')
    expect(onClick).toHaveBeenCalledOnce()
  })

  it('does not send a form twice', async () => {
    const onSubmit = vi.fn((event: Event) => event.preventDefault())
    const form = mount(
      {
        components: { AppButton },
        props: { busy: Boolean },
        setup: () => ({ onSubmit }),
        template: '<form @submit="onSubmit"><AppButton type="submit" :busy="busy">Send</AppButton></form>'
      },
      { props: { busy: true }, attachTo: document.body }
    )
    form.get('button').element.click()
    expect(onSubmit).not.toHaveBeenCalled()
    await form.setProps({ busy: false })
    form.get('button').element.click()
    expect(onSubmit).toHaveBeenCalledOnce()
    form.unmount()
  })

  it('is a link with an address', () => {
    const link = mount(AppButton, { props: { href: '/api/file' }, attrs: { target: '_blank' } })
    expect(link.element.tagName).toBe('A')
    expect(link.attributes()).toMatchObject({ href: '/api/file', target: '_blank' })
    expect(link.attributes('type')).toBeUndefined()
    expect(link.attributes('is')).toBeUndefined()

    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/logs', component: {} }] })
    const inside = mount(AppButton, { props: { to: '/logs' }, global: { plugins: [router] } })
    expect(inside.attributes('href')).toBe('/logs')
  })

  it('goes nowhere as a link that is off, and says so', async () => {
    const onClick = vi.fn()
    const link = mount(AppButton, { props: { href: '#there', disabled: true }, attrs: { onClick } })
    expect(link.attributes('aria-disabled')).toBe('true')
    const click = new MouseEvent('click', { cancelable: true })
    link.element.dispatchEvent(click)
    expect(click.defaultPrevented).toBe(true)
    expect(onClick).not.toHaveBeenCalled()
  })

  it('takes the focus by its ref', () => {
    const button = mount(AppButton, { attachTo: document.body })
    button.vm.focus()
    expect(document.activeElement).toBe(button.element)
    button.unmount()
  })
})
