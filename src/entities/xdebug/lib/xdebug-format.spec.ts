import { describe, expect, it } from 'vitest'
import type { XdebugSession, XdebugVar } from '../types'
import {
  changedNames,
  closedReasonText,
  closedTitle,
  flattenValues,
  foldFrames,
  isFinished,
  isLive,
  isNormalEnd,
  sessionTitle,
  shortFile,
  splitPath,
  varSummary
} from './xdebug-format'

const session = (over: Partial<XdebugSession> = {}): XdebugSession => ({
  id: '1',
  state: 'break',
  ide_connected: true,
  agent_calls: 0,
  ...over
})

describe('xdebug-format', () => {
  it('drops the file:// scheme and keeps the name', () => {
    expect(shortFile('file:///app/src/CartService.php')).toBe('CartService.php')
    expect(splitPath('file:///app/src/CartService.php')).toEqual({ dir: '/app/src/', name: 'CartService.php' })
    expect(shortFile(undefined)).toBe('')
  })

  it('titles a session by its target, else the entry file, else its id', () => {
    expect(sessionTitle(session({ target: 'GET /checkout?step=2' }))).toBe('GET /checkout?step=2')
    expect(sessionTitle(session({ entry_file: 'file:///app/t.php' }))).toBe('t.php')
    expect(sessionTitle(session())).toBe('Session #1')
  })

  it('tells a live session from a tombstone', () => {
    expect(isLive(session({ state: 'running' }))).toBe(true)
    expect(isLive(session({ state: 'detached', closed_reason: 'ide_closed' }))).toBe(false)
    expect(isLive(session({ state: 'stopped' }))).toBe(false)
  })

  it('explains every close reason with the IDE address', () => {
    expect(closedReasonText('ide_unreachable', '127.0.0.1:9004')).toContain('127.0.0.1:9004')
    expect(closedReasonText('ide_closed', 'x')).toMatch(/IDE/)
    expect(closedReasonText('engine_closed', 'x')).toBe('Xdebug closed the connection before the script reported its end.')
    expect(closedReasonText('stopped', 'x')).toMatch(/stopped/i)
    expect(closedReasonText('finished', 'x')).toBe('The script ran to the end.')
    expect(closedReasonText('detached', 'x')).toBe('The script runs on to the end without pausing again.')
    expect(closedReasonText('idle_detached', 'x', 600)).toBe('Released after 10 minutes without a command. The script ran on to the end.')
    expect(closedReasonText('idle_detached', 'x', 90)).toMatch(/^Released after 90 seconds without a command/)
    expect(closedReasonText('idle_detached', 'x')).toMatch(/^Released after a while without a command/)
  })

  it('titles a normal finish apart from a stop (servers before «finished» send «stopped» for both)', () => {
    expect(closedTitle(session({ state: 'stopped', closed_reason: 'finished' }))).toBe('Finished.')
    expect(isFinished(session({ state: 'stopped', closed_reason: 'finished' }))).toBe(true)
    expect(closedTitle(session({ state: 'stopped', closed_reason: 'stopped' }))).toBe('Ended.')
    expect(isFinished(session({ state: 'stopped', closed_reason: 'stopped' }))).toBe(false)
    expect(isFinished(session({ state: 'stopped' }))).toBe(false)
  })

  it.each([
    ['finished', true],
    ['detached', true],
    ['idle_detached', false],
    ['stopped', false],
    ['ide_unreachable', false],
    ['ide_closed', false],
    ['engine_closed', false]
  ] as const)('%s: a normal end is %s', (closed_reason, normal) => {
    expect(isNormalEnd(session({ state: 'stopped', closed_reason }))).toBe(normal)
  })

  it('folds runs of vendor frames, keeping the selected one visible', () => {
    const f = (level: number, vendor: boolean) => ({ level, where: `f${level}`, file: '', line: 1, vendor })
    const frames = [f(0, false), f(1, true), f(2, true), f(3, false), f(4, true)]

    expect(foldFrames(frames, 0, new Set()).map((r) => (r.kind === 'group' ? `g${r.count}` : r.frame.level)))
      .toEqual([0, 'g2', 3, 'g1'])
    expect(foldFrames(frames, 2, new Set()).map((r) => (r.kind === 'group' ? `g${r.count}` : r.frame.level)))
      .toEqual([0, 1, 2, 3, 'g1'])
    expect(foldFrames(frames, 0, new Set([1])).map((r) => (r.kind === 'group' ? `g${r.count}` : r.frame.level)))
      .toEqual([0, 1, 2, 3, 'g1'])
  })

  it('summarises a variable for its row', () => {
    const v = (over: Partial<XdebugVar>): XdebugVar => ({ name: '$a', fullname: '$a', type: 'int', ...over })
    expect(varSummary(v({ type: 'object', class: 'App\\Cart', numchildren: 4 }))).toEqual({ text: 'Cart', count: '{4}' })
    expect(varSummary(v({ type: 'array', numchildren: 3 }))).toEqual({ text: 'array', count: '(3)' })
    expect(varSummary(v({ type: 'string', value: 'hi' }))).toEqual({ text: '"hi"', count: '' })
    expect(varSummary(v({ type: 'null' }))).toEqual({ text: 'null', count: '' })
    expect(varSummary(v({ type: 'uninitialized' }))).toEqual({ text: 'uninitialized', count: '' })
    expect(varSummary(v({ type: 'bool', value: '1' }))).toEqual({ text: 'true', count: '' })
  })

  it('finds values that changed since the previous pause', () => {
    const before = flattenValues([
      { name: '$a', fullname: '$a', type: 'int', value: '1' },
      { name: '$b', fullname: '$b', type: 'string', value: 'x' }
    ])
    const after = flattenValues([
      { name: '$a', fullname: '$a', type: 'int', value: '2' },
      { name: '$b', fullname: '$b', type: 'string', value: 'x' },
      { name: '$c', fullname: '$c', type: 'int', value: '3' }
    ])
    expect([...changedNames(before, after)].sort()).toEqual(['$a', '$c'])
    expect(changedNames(null, after).size).toBe(0)
  })

  it('marks a new child only when all children were known before', () => {
    const list = (numchildren: number, shown: number) => flattenValues([{
      name: '$l', fullname: '$l', type: 'array', numchildren,
      children: Array.from({ length: shown }, (_, i) => ({ name: `${i}`, fullname: `$l[${i}]`, type: 'int', value: '1' }))
    }])
    expect([...changedNames(list(1, 1), list(2, 2))]).toEqual(['$l', '$l[1]'])
    expect(changedNames(list(2, 0), list(2, 2)).size).toBe(0)
    expect(changedNames(list(3, 1), list(3, 2)).size).toBe(0)
  })
})

describe('closedTitle', () => {
  const t = (over: Partial<XdebugSession>) => closedTitle({ id: '1', state: 'detached', ide_connected: false, agent_calls: 0, ...over })

  it('names a released session apart from one the IDE dropped', () => {
    expect(t({ closed_reason: 'detached' })).toBe('Released.')
    expect(t({ closed_reason: 'idle_detached' })).toBe('Released.')
    expect(t({ closed_reason: 'ide_closed' })).toBe('Detached.')
    expect(t({ state: 'stopped', closed_reason: 'stopped' })).toBe('Ended.')
  })
})
