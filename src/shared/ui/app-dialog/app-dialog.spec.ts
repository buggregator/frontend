import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { isModalOpen } from '../../lib/use-keyboard-nav'
import { AppDialog } from '.'

describe('AppDialog', () => {
  let opener: HTMLButtonElement

  beforeEach(() => {
    // jsdom has no modal dialogs.
    HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
      this.setAttribute('open', '')
    }
    HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
      this.removeAttribute('open')
      this.dispatchEvent(new Event('close'))
    }
    opener = document.body.appendChild(document.createElement('button'))
    opener.focus()
  })
  afterEach(() => (document.body.innerHTML = ''))

  const mountIt = (props = {}, slots = {}) =>
    mount(AppDialog, { props: { title: 'Send it', ...props }, slots, attachTo: document.body })

  it('is named by its title', () => {
    const dialog = mountIt()
    const title = document.getElementById(dialog.get('dialog').attributes('aria-labelledby')!)
    expect(title?.textContent?.trim()).toBe('Send it')
  })

  it('puts the focus on the first field, and back on what opened it', async () => {
    const dialog = mountIt({}, { default: '<input data-test="to">' })
    await dialog.vm.open()
    expect(document.activeElement).toBe(dialog.get('input').element)

    await dialog.get('[aria-label="Close"]').trigger('click')
    expect(dialog.get('dialog').attributes('open')).toBeUndefined()
    expect(document.activeElement).toBe(opener)
    expect(dialog.emitted('closed')).toHaveLength(1)
  })

  // Safari does not focus a button that is clicked.
  it('gives the focus back to the button that was clicked', async () => {
    opener.blur()
    const dialog = mountIt()
    opener.addEventListener('click', (event) => dialog.vm.open(event))
    opener.click()
    await nextTick()
    dialog.vm.close()
    expect(document.activeElement).toBe(opener)
  })

  it('bare: no header, named by the title all the same', () => {
    const dialog = mountIt({ bare: true }, { default: 'All of it' })
    expect(dialog.find('header').exists()).toBe(false)
    expect(dialog.get('dialog').attributes('aria-label')).toBe('Send it')
    expect(dialog.get('dialog').attributes('aria-labelledby')).toBeUndefined()
  })

  it('puts the focus on a button when there is no field', async () => {
    const dialog = mountIt({}, { default: 'Only text' })
    await dialog.vm.open()
    expect(document.activeElement).toBe(dialog.get('[aria-label="Close"]').element)
  })

  it('sends its form', async () => {
    const dialog = mountIt({ form: true }, { footer: '<button type="submit">Send</button>' })
    await dialog.get('form').trigger('submit')
    expect(dialog.emitted('submit')).toHaveLength(1)
  })

  it('keeps its keys from the page behind', async () => {
    const dialog = mountIt()
    expect(isModalOpen()).toBe(false)
    await dialog.vm.open()
    expect(isModalOpen()).toBe(true)

    const onKey = vi.fn()
    document.addEventListener('keydown', onKey)
    await dialog.get('button').trigger('keydown', { key: 'Escape' })
    document.removeEventListener('keydown', onKey)
    expect(onKey).not.toHaveBeenCalled()
  })

  it('closes on a click beside it only when it is light', async () => {
    const dialog = mountIt()
    await dialog.vm.open()
    await dialog.get('dialog').trigger('click')
    expect(dialog.emitted('closed')).toBeUndefined()

    await dialog.setProps({ light: true })
    await dialog.get('header').trigger('click')
    expect(dialog.emitted('closed')).toBeUndefined()
    await dialog.get('dialog').trigger('click')
    expect(dialog.emitted('closed')).toHaveLength(1)
  })
})
