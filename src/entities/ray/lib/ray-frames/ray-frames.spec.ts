import { describe, expect, it } from 'vitest'
import { rayExceptionMock } from '../../mocks'
import type { RayContentException, RayFrame } from '../../types'
import { RAY_VISIBLE_FRAMES, rayFrameTitle, visibleRayFrames } from './ray-frames'

// The frames as spatie/ray sends them: innermost first, "[top]" (the entry script) last.
const frames = (rayExceptionMock.payload.payloads[0].content as RayContentException).frames as RayFrame[]

describe('visibleRayFrames', () => {
  it('starts at the throwing line and keeps the order Ray sent', () => {
    const shown = visibleRayFrames(frames, RAY_VISIBLE_FRAMES, false)
    expect(shown).toHaveLength(RAY_VISIBLE_FRAMES)
    expect(shown[0]).toMatchObject({ method: 'rayException', line_number: 254 })
    expect(shown).toEqual(frames.slice(0, RAY_VISIBLE_FRAMES))
  })

  it('returns every frame when all are asked for or there is no limit', () => {
    expect(visibleRayFrames(frames, RAY_VISIBLE_FRAMES, true)).toEqual(frames)
    expect(visibleRayFrames(frames, 0, false)).toEqual(frames)
  })
})

describe('rayFrameTitle', () => {
  it('shows class and method', () => {
    expect(rayFrameTitle(frames[0])).toBe('App\\Http\\Controllers\\CallAction:rayException')
  })

  it('shows just the function for a frame without a class', () => {
    expect(rayFrameTitle(frames[1])).toBe('call_user_func')
  })

  it('shows file:line for the entry script, never "null"', () => {
    const top = frames[frames.length - 1]
    expect(top.method).toBe('[top]')
    expect(rayFrameTitle(top)).toBe('/server.php:21')
  })

  it('shows file:line for an origin with no class or method', () => {
    expect(rayFrameTitle({ class: null, method: '', file_name: '/app/a.php', line_number: 7 })).toBe('/app/a.php:7')
  })
})
