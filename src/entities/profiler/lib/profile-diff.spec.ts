import { describe, expect, it } from 'vitest'
import { changePercent, diffFunctions } from './profile-diff'

const fn = (name: string, wt: [number, number], ct: [number, number] = [1, 1]) => ({
  function: name, base_excl_wt: wt[0], compare_excl_wt: wt[1], base_ct: ct[0], compare_ct: ct[1]
})

describe('diffFunctions', () => {
  const functions = [fn('same', [100, 101]), fn('faster', [500, 10], [40, 1]), fn('slower', [10, 60])]
  const totals = [{ wt: 1000 }, { wt: 400 }]

  it('puts the biggest change first and takes a tiny one for noise', () => {
    const diff = diffFunctions(functions, 'wt', totals)
    expect(diff.map((d) => [d.name, d.delta, d.isChanged])).toEqual([
      ['faster', -490, true],
      ['slower', 50, true],
      ['same', 1, false]
    ])
    expect(diff[0].calls).toEqual([40, 1])
  })

  it('counts every call', () => {
    const diff = diffFunctions(functions, 'ct', totals)
    expect(diff.filter((d) => d.isChanged).map((d) => [d.name, d.before, d.after])).toEqual([['faster', 40, 1]])
  })

  it('works without the totals, which older servers do not send', () => {
    expect(diffFunctions(functions, 'wt', [undefined, undefined]).every((d) => d.isChanged)).toBe(true)
  })
})

describe('changePercent', () => {
  it.each([
    [242.6, 99.8, '−59%'],
    [100, 103.2, '+3.2%'],
    [100, 100.01, ''],
    [0, 5, 'new'],
    [0, 0, '']
  ])('%d to %d is «%s»', (before, after, text) => {
    expect(changePercent(before, after)).toBe(text)
  })
})
