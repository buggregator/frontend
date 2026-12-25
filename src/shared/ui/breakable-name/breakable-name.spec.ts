import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { BreakableName } from '.'

const html = (name: string) => mount({ components: { BreakableName }, setup: () => ({ name }), template: '<p><BreakableName :name="name" /></p>' })

describe('BreakableName', () => {
  it('may break after each backslash, and copies as it was', () => {
    const name = 'Illuminate\\Database\\QueryException'
    const w = html(name)
    expect(w.element.innerHTML).toBe('Illuminate\\<wbr>Database\\<wbr>QueryException')
    expect(w.text()).toBe(name)
  })

  it('a plain name has nothing in it', () => {
    expect(html('PaymentDeclined').element.innerHTML).toBe('PaymentDeclined')
    expect(html('').element.textContent).toBe('')
  })
})
