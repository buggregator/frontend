import { describe, expect, it } from 'vitest'
import { EventTypes } from '@/shared/types'
import { dumpSourceOptions } from './dump-sources'

const both = [EventTypes.RayDump, EventTypes.VarDump, EventTypes.Smtp]
const count = (type: string) => ({ ray: 2, 'var-dump': 0 })[type] ?? 0

// Menu variant B (#9246): Dumps is one kind; Ray and VarDumper are its sources.
describe('dumpSourceOptions', () => {
  it('Ray and VarDumper with their counts on a dumps page', () => {
    expect(dumpSourceOptions(EventTypes.VarDump, both, count)).toEqual([
      { value: 'ray', label: 'Ray', count: 2 },
      { value: 'var-dump', label: 'VarDumper', count: 0 }
    ])
  })

  it('nothing to switch on another page, or with one source', () => {
    expect(dumpSourceOptions(EventTypes.Smtp, both, count)).toEqual([])
    expect(dumpSourceOptions(EventTypes.RayDump, [EventTypes.RayDump], count)).toEqual([])
  })
})
