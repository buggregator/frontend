import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import CopyButton from './copy-button.vue'

const writeText = vi.fn()

const click = async (iconOnly = false) => {
  const w = mount(CopyButton, { props: { text: 'abc', label: 'Copy URL', iconOnly } })
  await w.get('button').trigger('click')
  await flushPromises()
  return w
}

describe('CopyButton', () => {
  beforeEach(() => {
    writeText.mockReset().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { clipboard: { writeText } })
  })
  afterEach(() => vi.unstubAllGlobals())

  it('copies the text and says so, aloud too', async () => {
    const w = await click()
    expect(writeText).toHaveBeenCalledWith('abc')
    expect(w.get('button').text()).toBe('Copied')
    expect(w.get('[aria-live]').text()).toBe('Copied')
  })

  it('an icon alone keeps a name', async () => {
    const w = await click(true)
    expect(w.get('button').attributes('aria-label')).toBe('Copied')
  })

  it('a refusal of the browser is not «Copied»', async () => {
    writeText.mockRejectedValue(new Error('no'))
    expect((await click()).get('button').text()).toBe('Copy failed')
  })
})
