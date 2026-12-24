import { describe, expect, it } from 'vitest'
import type { Profiler } from '../types'
import { profileFacts, profileTitle } from './profile-facts'

const profile = (over: object) => ({ tags: {}, app_name: 'northwind', peaks: { wt: 2000, cpu: 1000, mu: 2048, pmu: 4096, ct: 1 }, ...over }) as Profiler
const text = (p: Profiler) => profileFacts(p).map((f) => `${f.label} ${f.value}`)

describe('profileFacts', () => {
  it('says what was measured, and no count of one', () => {
    expect(text(profile({}))).toEqual(['Wall time 2 ms', 'CPU 1 ms', 'Memory 2 KB', 'Peak memory 4 KB'])
  })

  it('counts samples; a profile of counts only has just them', () => {
    const peaks = { wt: 99_373, cpu: 0, mu: 0, pmu: 0, ct: 9 }
    expect(text(profile({ sampled: true, peaks }))).toEqual(['Wall time 99.4 ms', 'Samples 9'])
    expect(text(profile({ metrics: [], count_type: 'alloc_objects', peaks }))).toEqual(['Alloc objects 9'])
  })
})

describe('profileTitle', () => {
  it('is the address, else the app', () => {
    expect(profileTitle(profile({ tags: { url: '/reports' } }))).toBe('/reports')
    expect(profileTitle(profile({}))).toBe('northwind')
    expect(profileTitle(profile({ app_name: '' }))).toBe('Profile')
  })
})
