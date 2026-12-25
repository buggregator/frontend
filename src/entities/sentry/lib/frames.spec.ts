import { describe, expect, it } from 'vitest'
import type { SentryException, SentryFrame } from '../types'
import { frameFile, frameSnippet, ownFrames, topFrame } from './frames'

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
  const lines = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => String(from + i))
  const frame: SentryFrame = {
    filename: 'src/Client.php',
    lineno: 64,
    pre_context: lines(57, 63),
    context_line: 'throw',
    post_context: lines(65, 71)
  }

  it('is the line that broke with five lines on each side', () => {
    const snippet = frameSnippet(frame)!
    expect(snippet.lines.map((l) => l.number)).toEqual(lines(59, 69).map(Number))
    expect(snippet.lines[0]).toEqual({ number: 59, text: '59' })
    expect(snippet.lines[5]).toEqual({ number: 64, text: 'throw' })
    expect(snippet).toMatchObject({ active: 64, language: 'php' })
  })

  it('is what the SDK sent when that is less: the end of a file', () => {
    const snippet = frameSnippet({ ...frame, pre_context: ['63'], post_context: undefined })!
    expect(snippet.lines).toEqual([
      { number: 63, text: '63' },
      { number: 64, text: 'throw' }
    ])
  })

  it('is the line alone for a row', () => {
    expect(frameSnippet(frame, 0, 0)!.lines).toEqual([{ number: 64, text: 'throw' }])
  })

  it('is nothing without the code of the line', () => {
    expect(frameSnippet({ filename: 'a.js', lineno: 3 })).toBeNull()
    expect(frameSnippet(undefined)).toBeNull()
  })
})

describe('ownFrames', () => {
  const names = (frames: SentryFrame[]) => ownFrames(exception(frames)).map((f) => f.filename)

  it('is the place of the error and the app frames that led to it, three in all', () => {
    const frames = [
      { filename: 'index.php', in_app: true },
      { filename: 'Kernel.php', in_app: true },
      { filename: 'Router.php', in_app: false },
      { filename: 'Controller.php', in_app: true },
      { filename: 'Client.php', in_app: true, context_line: 'throw' },
      { filename: 'Guzzle.php', in_app: false }
    ]
    expect(names(frames)).toEqual(['Client.php', 'Controller.php', 'Kernel.php'])
  })

  it('takes every frame for the app when the SDK does not say whose it is', () => {
    expect(names([{ filename: 'a.js' }, { filename: 'b.js' }])).toEqual(['b.js', 'a.js'])
  })

  it('is nothing without a stack', () => {
    expect(ownFrames(undefined)).toEqual([])
    expect(names([])).toEqual([])
  })
})
