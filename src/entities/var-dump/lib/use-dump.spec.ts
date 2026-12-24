import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { NormalizedEvent } from '@/shared/types'
import type { VarDump } from '../types'
import { useDump } from './use-dump'

const dump = (payload: object) =>
  useDump({ payload: { payload, context: { source: { file: '/app/a.php', line: 0 } } } } as unknown as NormalizedEvent<VarDump>)

describe('useDump', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    setActivePinia(createPinia())
  })

  it('copies the text of a dump, not the markup of the dumper', () => {
    const markup = '<script>x()</script><pre class=sf-dump id=sf-dump-1>App\\Cart {<a class=sf-dump-ref>#4</a>}</pre>'
    expect(dump({ type: 'App\\Cart', value: markup }).text.value).toBe('App\\Cart {#4}')
    expect(dump({ type: 'string', value: 'a <b>' }).text.value).toBe('a <b>')
    const page = 'page <b>x</b> <pre class=sf-dump>q</pre>'
    expect(dump({ type: 'string', value: page }).text.value).toBe(page)
    expect(dump({ type: 'code', value: page }).text.value).toBe(page)
  })

  it('a source without a line has no «:0»; an empty value stays empty', () => {
    const { source, value } = dump({ type: 'string', value: '' })
    expect(source.value?.text).toBe('/app/a.php')
    expect(value.value.value).toBe('')
  })
})
