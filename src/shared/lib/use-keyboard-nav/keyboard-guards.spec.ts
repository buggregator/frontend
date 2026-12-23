import { afterEach, describe, expect, it } from 'vitest'
import { isControlFocused, isTextFieldFocused } from './keyboard-guards'

const focus = (html: string) => {
  document.body.innerHTML = html
  document.body.querySelector<HTMLElement>('*')!.focus()
}
afterEach(() => (document.body.innerHTML = ''))

describe('what has the focus', () => {
  it.each([
    ['a text input', '<input>', true, false],
    ['a text area', '<textarea></textarea>', true, false],
    // The arrow keys are its own.
    ['a radio', '<input type="radio">', true, false],
    // Takes no letters: single keys go on working after a click on a switch.
    ['a switch', '<input type="checkbox" role="switch">', false, true],
    ['a button', '<button></button>', false, true]
  ])('%s', (_, html, isText, isControl) => {
    focus(html)
    // jsdom has no isContentEditable: undefined there.
    expect([!!isTextFieldFocused(), isControlFocused()]).toEqual([isText, isControl])
  })
})
