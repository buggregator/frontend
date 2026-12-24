import { describe, expect, it } from 'vitest'
import type { SentryException, SentryFrame } from '../types'
import { frameFile, frameSnippet, topFrame } from './frames'

const exception = (frames: SentryFrame[]) => ({ type: 'E', value: 'x', stacktrace: { frames } }) as SentryException

describe('topFrame', () => {
  // The protocol lists frames oldest first.
  it('takes the newest frame with source code', () => {
    const frames = [
      { filename: 'index.php', context_line: 'a' },
      { filename: 'Client.php', context_line: 'b' },
      { filename: 'vendor.php' }
    ]
    expect(topFrame(exception(frames))?.filename).toBe('Client.php')
  })

  it('takes the app before a library that threw, when both have source', () => {
    const frames = [
      { filename: 'Repo.php', in_app: true, context_line: 'a' },
      { filename: 'Connection.php', in_app: false, context_line: 'b' }
    ]
    expect(topFrame(exception(frames))?.filename).toBe('Repo.php')
  })

  it('without code: the newest frame of the app, then the newest', () => {
    const frames = [{ filename: 'app.js', in_app: true }, { filename: 'lib.js', in_app: false }]
    expect(topFrame(exception(frames))?.filename).toBe('app.js')
    expect(topFrame(exception([{ filename: 'a.js' }, { filename: 'b.js' }]))?.filename).toBe('b.js')
    expect(topFrame(undefined)).toBeUndefined()
  })
})

describe('frameFile', () => {
  it.each([
    [{ filename: 'app:///+page.server.js' }, '+page.server.js'],
    [{ abs_path: '/go/main.go' }, '/go/main.go'],
    [{}, '']
  ])('%o', (frame, file) => {
    expect(frameFile(frame)).toBe(file)
  })
})

describe('frameSnippet', () => {
  const frame: SentryFrame = {
    filename: 'src/Client.php',
    lineno: 64,
    pre_context: ['60', '61', '62', '63'],
    context_line: 'throw',
    post_context: ['65', '66']
  }

  it('is the line that broke, two before it and one after', () => {
    const snippet = frameSnippet(frame)!
    expect(snippet.lines).toEqual([
      { number: 62, text: '62' },
      { number: 63, text: '63' },
      { number: 64, text: 'throw' },
      { number: 65, text: '65' }
    ])
    expect(snippet).toMatchObject({ active: 64, language: 'php' })
  })

  it('is nothing without the code of the line', () => {
    expect(frameSnippet({ filename: 'a.js', lineno: 3 })).toBeNull()
    expect(frameSnippet(undefined)).toBeNull()
  })
})
