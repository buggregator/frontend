import { describe, expect, it } from 'vitest'
import { mqttTopic } from '../mocks'
import type { MqttChartData, MqttPoint } from '../types'
import { numberChart } from './number-chart'
import { putTopics } from './put-topics'
import { foldersOf, topicRows } from './topic-tree'
import { countChanges, diffLines, foldSame } from './value-diff'
import { valueLines } from './value-lines'

const named = (...names: string[]) => names.map((name, i) => mqttTopic({ id: i + 1, name, count: 10 }))
const seen = (names: string[], isOpen = (_: string) => true) =>
  topicRows(named(...names), isOpen).map(({ depth, name, isFolder }) => `${'  '.repeat(depth)}${name}${isFolder ? '/' : ''}`)

describe('the tree', () => {
  it('folders by the levels of the names, numbers in their order', () => {
    expect(seen(['g/10/t', 'g/2/t', 'shop'])).toEqual(['g/', '  2/', '    t', '  10/', '    t', 'shop'])
  })
  it('a closed folder says how much is in it', () => {
    const [row, ...rest] = topicRows(named('g/1/t', 'g/2/t'), () => false)
    expect(rest).toEqual([])
    expect(row).toMatchObject({ path: 'g', topics: 2, messages: 20, isOpen: false, topic: null })
  })
  it('a topic with topics below it is both', () => {
    const [row] = topicRows(named('pump', 'pump/state'), () => true)
    expect(row).toMatchObject({ isFolder: true, topics: 2, topic: { name: 'pump' } })
  })
  it('empty levels are levels', () => {
    expect(seen(['/a', 'b/'])).toEqual(['(empty)/', '  a', 'b/', '  (empty)'])
    expect(new Set(topicRows(named('/a', 'b', 'b/'), () => true).map(({ path }) => path)).size).toBe(4)
    expect(foldersOf('/a/b')).toEqual(['', '/a'])
  })
})

it('what came live takes its place; an older record does not; a new one only where all are listed', () => {
  const [a, b] = named('a', 'b')
  const now = { ...b, count: 11 }
  expect(putTopics([a], [now], true)).toEqual([a, now])
  expect(putTopics([a], [now], false)).toEqual([a])
  expect(putTopics([now], [b], true)).toEqual([now])
})

const json = (text: string) => valueLines({ kind: 'json', text, base64: null })
const text = (lines: { text: string; comma: string }[]) => lines.map((l) => l.text + l.comma).join('\n')

describe('a value line by line', () => {
  it.each(['{"a":1,"b":{"c":[1,{"d":"x, y: {"}],"e":{}},"f":[]}', '[]', '{}', '[[1],[]]', '{"a\\"b":"\\\\"}', '"x"', 'null'])('spreads %s as JSON.stringify does', (source) => {
    expect(text(json(source))).toBe(JSON.stringify(JSON.parse(source), null, 2))
  })
  it('a number stays as it was written', () => {
    expect(text(json('{"id":12345678901234567890,"v":1.50}'))).toBe('{\n  "id": 12345678901234567890,\n  "v": 1.50\n}')
  })
  it('names the fields as the server does, and none in a list', () => {
    const fields = json('{"t":1,"in":{"h":2,"l":[3,{"x":4}]},"z":5}').flatMap(({ field }) => (field === null ? [] : [field]))
    expect(fields).toEqual(['t', 'in.h', 'z'])
  })
  it('a plain value, a broken JSON, bytes, nothing', () => {
    expect(valueLines({ kind: 'number', text: '21.5', base64: null })).toEqual([{ text: '21.5', comma: '', field: '' }])
    expect(text(json('{"a":'))).toBe('{"a":')
    expect(text(valueLines({ kind: 'bytes', text: null, base64: btoa('\xff\xd8') }))).toMatch(/^0000 {2}ff d8/)
    expect(valueLines({ kind: 'empty', text: '', base64: null })).toEqual([])
  })
})

describe('the difference', () => {
  const diff = (was: string, now: string) => diffLines(json(was), json(now))
  const marks = (was: string, now: string) => diff(was, now).flatMap(({ is, text: t }) => (is ? `${is} ${t.trim()}` : []))
  it('the line that changed, before and after', () => {
    expect(marks('{"t":21,"h":60}', '{"t":22,"h":60}')).toEqual(['was "t": 21', 'now "t": 22'])
  })
  it('a field that came at the end does not change the line before it', () => {
    expect(marks('{"t":21}', '{"t":21,"h":60}')).toEqual(['now "h": 60'])
  })
  it('a line put in the middle moves the others and does not change them', () => {
    expect(marks('{"a":1,"b":2,"c":3}', '{"a":1,"x":0,"b":2,"c":4}')).toEqual(['now "x": 0', 'was "c": 3', 'now "c": 4'])
  })
  it('is the shortest one, and what was and what is can be read from it', () => {
    // A reference that is slow and plain: the table of common parts.
    const shortest = (a: string[], b: string[]) => {
      const t = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0))
      a.forEach((x, i) => b.forEach((y, j) => (t[i + 1][j + 1] = x === y ? t[i][j] + 1 : Math.max(t[i][j + 1], t[i + 1][j]))))
      return a.length + b.length - 2 * t[a.length][b.length]
    }
    let seed = 7
    const any = (n: number) => (seed = (seed * 1103515245 + 12345) % 2147483648) % n
    for (let round = 0; round < 300; round++) {
      const [a, b] = [0, 0].map(() => Array.from({ length: any(12) }, () => 'abcd'[any(4)]))
      const said = (rows: string[]) => rows.map((t) => ({ text: t, comma: '', field: null }))
      const out = diffLines(said(a), said(b))
      expect(out.filter(({ is }) => is !== 'now').map((l) => l.text)).toEqual(a)
      expect(out.filter(({ is }) => is !== 'was').map((l) => l.text)).toEqual(b)
      expect(out.filter(({ is }) => is)).toHaveLength(shortest(a, b))
    }
  })
  it('a long value with small changes all over: only those, and the rest folded', () => {
    const items = (n: number) => JSON.stringify(Array.from({ length: 1000 }, (_, i) => ({ sku: i, stock: i % 100 === 0 ? n : 5 })))
    const lines = diff(items(1), items(2))
    expect(countChanges(lines)).toEqual({ added: 10, removed: 10 })
    const folded = foldSame(lines)
    expect(folded.length).toBeLessThan(120)
    expect(folded.filter(({ is }) => is)).toHaveLength(20)
    expect(folded.some(({ text: t }) => t === '… 393 lines are the same')).toBe(true)
  })
  it('the same: nothing; long and all different: in a moment', () => {
    expect(countChanges(diff('[1,2]', '[1,2]'))).toEqual({ added: 0, removed: 0 })
    const long = (n: number) => JSON.stringify(Array.from({ length: 5000 }, (_, i) => i + n))
    expect(countChanges(diff(long(0), long(9000)))).toEqual({ added: 5000, removed: 5000 })
  })
})

describe('the chart', () => {
  const T = 1_800_000_000
  const answer = (mode: 'line' | 'step', ...points: MqttPoint[]): MqttChartData => ({
    from: new Date((T - 300) * 1000).toISOString(), until: new Date(T * 1000).toISOString(), step_s: 1,
    data: [{ mode, lines: [{ topic: 'a', points }] }]
  })
  it('a number: the values at their seconds, one line', () => {
    const chart = numberChart(answer('line', [T - 900, 1, 1, 1, null], [T - 300, 20, 20, 20, null], [T, 22, 21, 23, null]), 300, 't')!
    expect(chart).toMatchObject({ kind: 'line', from: T - 300, steps: 301, isJoined: true })
    expect(chart.series[0].points.flatMap((v, i) => (v === null ? [] : [[i, v]]))).toEqual([[0, 20], [300, 22]])
    expect(chart.band?.high[300]).toBe(23)
    expect(chart.words).toBeUndefined()
  })
  it('words: what was before still holds, and is called as it was sent', () => {
    const chart = numberChart(answer('step', [T - 900, 1, 1, 1, 'OPEN'], [T - 100, 0, 0, 0, 'closed']), 300, 'door')!
    expect([0, 199, 200, 300].map((i) => chart.series[0].points[i])).toEqual([1, 1, 0, 0])
    expect(chart.words).toEqual(['closed', 'OPEN'])
    expect(numberChart(answer('step', [T - 100, 1, 1, 1, 'open']), 300, 'door')!.words).toEqual(['', 'open'])
  })
  it('nothing in the period, or no such field: no chart', () => {
    expect(numberChart(answer('line', [T - 900, 1, 1, 1, null]), 300, 't')).toBeNull()
    expect(numberChart({ ...answer('line'), data: [{ mode: 'line', lines: [] }] }, 300, 't')).toBeNull()
  })
})
