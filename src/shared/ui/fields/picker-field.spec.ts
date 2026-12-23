import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { mockPopoverGeometry, placedAt } from '../../mocks/popover-geometry'
import PickerField from './picker-field.vue'
import { MultiSelect, SelectField } from './index'

// The list of a field is a chunk of its own, fetched before the click.
beforeAll(() => import('./field-list.vue'))

const options = [
  { value: 'app', count: 12 },
  { value: 'payments', count: 1400 },
  { value: 'mail' }
]
const many = Array.from({ length: 12 }, (_, i) => ({ value: `queue-${i}` }))

const list = () => document.querySelector<HTMLElement>('[data-test="field-list"]')
const rows = () => Array.from(list()?.querySelectorAll<HTMLElement>('[role="option"]') ?? [])
const marked = () => list()?.querySelector<HTMLElement>('[data-active="true"]')?.dataset.value
const press = async (key: string, init: KeyboardEventInit = {}) => {
  document.activeElement!.dispatchEvent(
    new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
  )
  await flushPromises()
}

beforeEach(() => setActivePinia(createPinia()))
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

const multi = async (props: Record<string, unknown> = {}) => {
  const w = mount(MultiSelect, { props: { label: 'Channel', options, ...props }, attachTo: document.body })
  await w.get('[data-test="picker-field"]').trigger('click')
  await flushPromises()
  return w
}

describe('SelectField', () => {
  it('opens on ↓ at the picked value, picks with Enter and gives the focus back', async () => {
    const w = mount(SelectField, {
      props: { label: 'Sort', options, modelValue: 'payments' },
      attachTo: document.body
    })
    const button = w.get('[data-test="picker-field"]')
    ;(button.element as HTMLElement).focus()
    await press('ArrowDown')
    expect(button.attributes('aria-expanded')).toBe('true')
    expect(marked()).toBe('payments')

    await press('ArrowDown')
    await press('Enter')
    expect(w.emitted('update:modelValue')).toEqual([['mail']])
    expect(list()).toBeNull()
    expect(document.activeElement).toBe(button.element)
  })

  it('a letter, Home, End and a turn round the end move the mark; Esc closes', async () => {
    const w = mount(SelectField, { props: { label: 'Sort', options }, attachTo: document.body })
    await w.get('button').trigger('click')
    await flushPromises()
    await press('m')
    expect(marked()).toBe('mail')
    await press('ArrowDown')
    expect(marked()).toBe('app')
    await press('End')
    expect(marked()).toBe('mail')
    await press('Home')
    expect(marked()).toBe('app')
    await press('Escape')
    expect(list()).toBeNull()
    expect(document.activeElement).toBe(w.get('button').element)
  })

  it('as a filter it is on with a value and × turns it off; as a sort it has no ×', async () => {
    const props = { label: 'Slower than', options, modelValue: 'app', anyLabel: 'Any' }
    const w = mount(SelectField, { props: { ...props, filter: true } })
    await w.get('[data-test="picker-field-clear"]').trigger('click')
    expect(w.emitted('update:modelValue')).toEqual([['']])
    expect(mount(SelectField, { props }).find('[data-test="picker-field-clear"]').exists()).toBe(false)
  })
})

describe('PickerField', () => {
  it('↓ on a field is not seen by the page (the feed moves its selection on it)', async () => {
    const onPage = vi.fn()
    document.addEventListener('keydown', onPage)
    const w = mount(PickerField, {
      props: { label: 'Type', options: [{ value: 'a' }], picked: [] },
      attachTo: document.body
    })
    await w.get('button').trigger('keydown', { key: 'ArrowDown' })
    document.removeEventListener('keydown', onPage)
    expect(onPage).not.toHaveBeenCalled()
  })
})

describe('MultiSelect', () => {
  it('stays open for several values and shows only real counts', async () => {
    const w = await multi({ modelValue: ['app'] })
    expect(rows().map((r) => r.querySelector('.field-list__count')?.textContent ?? '')).toEqual(['12', '1,400', ''])
    rows()[1].click()
    rows()[0].click()
    await flushPromises()
    expect(w.emitted('update:modelValue')).toEqual([[['app', 'payments']], [[]]])
    expect(list()).not.toBeNull()
  })

  it('single: a new pick replaces the old one', async () => {
    const w = await multi({ modelValue: ['app'], single: true })
    rows()[2].click()
    expect(w.emitted('update:modelValue')).toEqual([[['mail']]])
  })

  it('«not» excludes: with its button and with Shift+Enter, never both ways at once', async () => {
    const w = await multi({ modelValue: ['app'], canExclude: true })
    rows()[0].querySelector<HTMLElement>('.field-list__not')!.click()
    expect(w.emitted('change')!.at(-1)).toEqual([{ value: [], not: ['app'] }])
    await press('End')
    await press('Enter', { shiftKey: true })
    expect(w.emitted('change')!.at(-1)).toEqual([{ value: ['app'], not: ['mail'] }])
  })

  it('says on the button what is picked and excluded', async () => {
    const w = await multi({ modelValue: ['app'], excluded: ['old'], canExclude: true })
    expect(w.get('[data-test="picker-field"]').attributes('aria-label')).toBe('Channel: app, not old')
    // A value the counts lost can still be unpicked.
    expect(rows().map((r) => r.dataset.value)).toContain('old')
  })

  it('from 10 values there is a search box', async () => {
    await multi({ options: many })
    const search = list()!.querySelector<HTMLInputElement>('input')!
    expect(document.activeElement).toBe(search)
    search.value = 'queue-1'
    search.dispatchEvent(new Event('input'))
    await flushPromises()
    expect(rows().map((r) => r.dataset.value)).toEqual(['queue-1', 'queue-10', 'queue-11'])
    search.value = 'nope'
    search.dispatchEvent(new Event('input'))
    await flushPromises()
    expect(list()!.textContent).toContain('Nothing found')
  })

  it('canType: a value nobody sent yet can be used', async () => {
    const w = await multi({ canType: true })
    const search = list()!.querySelector<HTMLInputElement>('input')!
    search.value = 'web-9'
    search.dispatchEvent(new Event('input'))
    await flushPromises()
    await press('Enter')
    expect(w.emitted('update:modelValue')).toEqual([[['web-9']]])
  })

  it('canType: Enter takes the typed text, not the first value that has it inside', async () => {
    const hosts = ['web-0', 'web-1', 'my-web', 'web-10'].map((value) => ({ value }))
    const w = await multi({ options: hosts, canType: true })
    const search = list()!.querySelector<HTMLInputElement>('input')!
    const type = async (text: string) => {
      search.value = text
      search.dispatchEvent(new Event('input'))
      await flushPromises()
    }
    await type('web')
    await press('Enter')
    expect(w.emitted('update:modelValue')!.at(-1)).toEqual([['web']])
    // A value that is there is taken itself, wherever it stands.
    await type('web-1')
    expect(rows().map((r) => r.dataset.value)).toEqual(['web-1', 'web-10'])
    await type('my-web')
    expect(marked()).toBe('my-web')
  })

  it('loading, failed with a retry, empty', async () => {
    const w = await multi({ options: [], status: 'loading' })
    expect(list()!.querySelector('[role="status"]')).not.toBeNull()
    await w.setProps({ status: 'error' })
    const alert = list()!.querySelector('[role="alert"]')!
    expect(alert.textContent).toContain('Could not load the values')
    alert.querySelector('button')!.click()
    expect(w.emitted('load')).toHaveLength(2)
    await w.setProps({ status: 'ready' })
    expect(list()!.textContent).toContain('No values yet')
  })

  it('a click outside closes it and leaves the focus alone', async () => {
    const w = await multi()
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    await flushPromises()
    expect(list()).toBeNull()
    expect(document.activeElement).not.toBe(w.get('button').element)
  })

  it('phone: a modal sheet in the body, closed once by Esc', async () => {
    vi.stubGlobal('matchMedia', (media: string) => ({
      matches: media.includes('max-width: 639px'),
      media,
      addEventListener: () => {},
      removeEventListener: () => {}
    }))
    const w = await multi()
    expect(list()!.parentElement).toBe(document.body)
    expect(list()!.getAttribute('aria-modal')).toBe('true')
    expect(list()!.contains(document.activeElement)).toBe(true)
    await press('Escape')
    expect(list()).toBeNull()
    expect(document.activeElement).toBe(w.get('[data-test="picker-field"]').element)
  })

  it('«Try again» keeps the focus in the list', async () => {
    const w = await multi({ options: [], status: 'error' })
    const again = list()!.querySelector<HTMLButtonElement>('[role="alert"] button')!
    again.focus()
    again.click()
    await w.setProps({ status: 'loading' })
    expect(list()!.contains(document.activeElement)).toBe(true)
  })

  it('phone: a tap beside the sheet is the scrim\'s, not of what is under it', async () => {
    vi.stubGlobal('matchMedia', (media: string) => ({
      matches: media.includes('max-width: 639px'),
      media,
      addEventListener: () => {},
      removeEventListener: () => {}
    }))
    const w = await multi()
    const scrim = document.querySelector<HTMLElement>('[data-test="field-list-scrim"]')!
    scrim.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    await flushPromises()
    expect(list()).not.toBeNull()
    scrim.click()
    await flushPromises()
    expect(list()).toBeNull()
    expect(document.activeElement).toBe(w.get('[data-test="picker-field"]').element)
  })
})

describe('text typed before the values are in', () => {
  const late = async (keys: string[]) => {
    const w = await multi({ label: 'Host', options: [], canType: true, status: 'loading' })
    const search = list()!.querySelector('input')!
    search.value = 'web'
    search.dispatchEvent(new Event('input'))
    await flushPromises()
    await w.setProps({ status: 'ready', options: ['my-web', 'web-0', 'web'].map((value) => ({ value })) })
    await flushPromises()
    for (const key of keys) await press(key)
    return w.emitted('update:modelValue')?.at(-1)
  }

  it('Enter still takes what was typed', async () => {
    expect(await late(['Enter'])).toEqual([['web']])
  })

  it('new counts do not take the mark from a row the person moved to', async () => {
    const w = await multi({ options: many, canType: true })
    const search = list()!.querySelector('input')!
    search.value = 'queue-1'
    search.dispatchEvent(new Event('input'))
    await flushPromises()
    await press('ArrowDown')
    const mark = marked()
    expect(mark).not.toBe('queue-1')
    await w.setProps({ options: many.map((o) => ({ ...o, count: 3 })) })
    await flushPromises()
    expect(marked()).toBe(mark)
  })
})

describe('the place of the list', () => {
  it.each([
    ['by the right edge', { left: 900, top: 50 }, { left: 1000 - 8 - 280, top: 82 }],
    ['low on the page', { left: 100, top: 700 }, { left: 100, top: 700 - 4 - 300 }]
  ])('%s: whole inside the window', async (_, at, expected) => {
    mockPopoverGeometry({
      window: [1000, 800],
      anchor: ['.picker-field', { ...at, width: 90, height: 28 }],
      panel: ['.field-list', [280, 300]]
    })
    await multi()
    // jsdom counts a fixed box from the field around it, not from the window.
    const { left, top } = placedAt(list()!)
    expect({ left: left + at.left, top: top + at.top }).toEqual(expected)
  })

  it('opened upwards it keeps its height, so the search does not move while typing', async () => {
    mockPopoverGeometry({
      window: [1000, 800],
      anchor: ['.picker-field', { left: 100, top: 700, width: 90, height: 28 }],
      panel: ['.field-list', [280, 300]]
    })
    await multi({ options: Array.from({ length: 30 }, (_, i) => ({ value: `web-${i}` })) })
    expect((list() as HTMLElement).style.minHeight).toBe('')
    const search = list()!.querySelector('input')!
    search.value = 'web-29'
    search.dispatchEvent(new Event('input'))
    await flushPromises()
    expect((list() as HTMLElement).style.minHeight).toBe('min(300px, var(--popover-room))')
  })
})
