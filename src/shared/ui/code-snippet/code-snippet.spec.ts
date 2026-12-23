import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CodeSnippet } from './index'

describe('CodeSnippet', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('shows Copy by default and prints objects as JSON', () => {
    const wrapper = mount(CodeSnippet, { props: { code: { a: 1 }, language: 'json' } })

    expect(wrapper.find('.code-snippet__copy').exists()).toBe(true)
    expect(wrapper.text()).toContain('"a": 1')
  })

  it('hides Copy when not copyable', () => {
    const wrapper = mount(CodeSnippet, { props: { code: 'x', copyable: false } })

    expect(wrapper.find('.code-snippet__copy').exists()).toBe(false)
  })

  it('caps the height so long code scrolls inside', () => {
    const wrapper = mount(CodeSnippet, { props: { code: 'x', maxHeight: '420px' } })
    const style = wrapper.find('pre').attributes('style') ?? ''

    expect(style).toContain('max-height: 420px')
    expect(style).toContain('overflow: auto')
  })

  it('wraps long lines only when asked', () => {
    expect(mount(CodeSnippet, { props: { code: 'x' } }).find('pre').attributes('style')).toBeUndefined()
    const style = mount(CodeSnippet, { props: { code: 'x', wrap: true } }).find('pre').attributes('style') ?? ''
    expect(style).toContain('white-space: pre-wrap')
  })

  it('names the file in a bar above the code', () => {
    const wrapper = mount(CodeSnippet, { props: { code: 'x', title: '.env' } })
    expect(wrapper.get('.code-snippet__bar').text()).toBe('.envCopy')
    // The visible word names the button.
    expect(wrapper.get('.code-snippet__copy').attributes('aria-label')).toBeUndefined()

    const noCopy = mount(CodeSnippet, { props: { code: 'x', title: '.env', copyable: false } })
    expect(noCopy.get('.code-snippet__bar').text()).toBe('.env')
  })

  it('underlines the marked parts inside the highlighted code', async () => {
    const wrapper = mount(CodeSnippet, {
      props: { code: 'APP_HOST=localhost', language: 'dotenv', marks: [{ start: 9, end: 18 }] }
    })
    await vi.waitFor(() => expect(wrapper.find('.hljs-string .code-mark').exists()).toBe(true))
    expect(wrapper.get('.code-mark').text()).toBe('localhost')
    expect(wrapper.get('code').text()).toBe('APP_HOST=localhost')
  })

  it('copies the text as shown, says so, and goes back after two seconds', async () => {
    vi.useFakeTimers()
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    const wrapper = mount(CodeSnippet, { props: { code: 'a <b>', title: 'f', marks: [{ start: 0, end: 1 }] } })

    await wrapper.get('.code-snippet__copy').trigger('click')
    await flushPromises()
    expect(writeText).toHaveBeenCalledWith('a <b>')
    expect(wrapper.get('.code-snippet__copy').text()).toBe('Copied')
    expect(wrapper.get('[aria-live]').text()).toBe('Copied to clipboard')

    await vi.advanceTimersByTimeAsync(2000)
    expect(wrapper.get('.code-snippet__copy').text()).toBe('Copy')
  })

  it('a refused copy selects the code and says how to copy it by hand; new code clears that', async () => {
    vi.stubGlobal('navigator', { clipboard: { writeText: vi.fn().mockRejectedValue(new Error('no')) } })
    const wrapper = mount(CodeSnippet, { props: { code: 'select me' }, attachTo: document.body })

    await wrapper.get('.code-snippet__copy').trigger('click')
    await flushPromises()
    const button = wrapper.get('.code-snippet__copy')
    expect(button.text()).toBe('Copy failed')
    expect(wrapper.get(`[id="${button.attributes('aria-describedby')}"]`).text()).toContain('press Ctrl+C')
    expect(window.getSelection()?.toString()).toBe('select me')

    await wrapper.setProps({ code: 'other' })
    expect(button.text()).toBe('Copy')
    wrapper.unmount()
  })
})
