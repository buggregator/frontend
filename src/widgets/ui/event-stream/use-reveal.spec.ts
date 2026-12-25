import { afterEach, expect, it, vi } from 'vitest'
import { useReveal } from './use-reveal'

const row = (id: string, tops: number[]) => {
  const el = document.createElement('div')
  el.id = id
  el.scrollIntoView = vi.fn()
  el.getBoundingClientRect = () => ({ top: tops.length > 1 ? tops.shift() : tops[0] }) as DOMRect
  document.body.append(el)
  return el
}
afterEach(() => document.body.replaceChildren())

it('follows a row that is not drawn yet until it rests', async () => {
  let el: HTMLElement | undefined
  const jump = vi.fn(async () => {
    if (jump.mock.calls.length === 2) el = row('far', [900, 940, 700])
  })
  await useReveal(jump).reveal('far')
  expect(jump).toHaveBeenCalledTimes(2)
  // Two places it passed, then the same one until it is sure.
  expect(el!.scrollIntoView).toHaveBeenCalledTimes(6)
})

it('a drawn row is shown at once, and ends the way to another', async () => {
  const jump = vi.fn(async () => {})
  const { reveal, revealAtOnce } = useReveal(jump)
  const far = reveal('far')
  const near = row('near', [10])
  await revealAtOnce('near')
  await far
  expect(near.scrollIntoView).toHaveBeenCalledOnce()
  expect(jump).toHaveBeenCalledOnce()
})
