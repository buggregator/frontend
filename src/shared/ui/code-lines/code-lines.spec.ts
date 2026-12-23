import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { CodeLines } from './index'

const lines = [
  { number: 11, text: '/* sum' },
  { number: 12, text: 'done */ return $total;', marks: [{ start: 15, end: 21 }] }
]

describe('CodeLines', () => {
  it('numbers the lines, marks the active one and highlights them as one text', async () => {
    const w = mount(CodeLines, { props: { lines, language: 'php', active: 12 } })

    expect(w.findAll('.code-lines__number').map((n) => n.text())).toEqual(['11', '12'])
    expect(w.get('.code-lines__line--active').text()).toContain('return $total;')
    await vi.waitFor(() => expect(w.findAll('.hljs-comment').map((c) => c.text())).toEqual(['/* sum', 'done */']))
  })

  it('tells which marked part the pointer is on, and when it leaves', async () => {
    const w = mount(CodeLines, { props: { lines, language: 'php' } })
    await vi.waitFor(() => expect(w.find('.hljs-comment').exists()).toBe(true))
    const mark = w.get('.code-mark')
    expect(mark.text()).toBe('$total')

    await mark.trigger('mouseover')
    expect(w.emitted('mark-enter')?.[0]).toEqual([{ line: 1, index: 0, el: mark.element }])
    await mark.trigger('mouseout')
    expect(w.emitted('mark-leave')).toHaveLength(1)

    await w.get('.code-lines__text').trigger('mouseover')
    expect(w.emitted('mark-enter')).toHaveLength(1)
  })

  it('shows source with markup as text', () => {
    const w = mount(CodeLines, { props: { lines: [{ number: 1, text: '<img src=x>' }], language: 'plaintext' } })
    expect(w.find('img').exists()).toBe(false)
    expect(w.text()).toContain('<img src=x>')
  })
})
