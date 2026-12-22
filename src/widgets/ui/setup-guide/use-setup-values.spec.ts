import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { useSettingsStore } from '@/shared/stores'
import { useSetupHost } from './use-setup-prefs'
import { useSetupValues } from './use-setup-values'

describe('useSetupValues, OTLP endpoints', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    useSetupHost().setHost('bugs.local')
  })

  it.each([
    [{ http: 8000, otlp_grpc: 14317, otlp_http: 14318 }, 'http://bugs.local:14317', 'http://bugs.local:14318'],
    [{ http: 8000, otlp_http: 4318 }, '', 'http://bugs.local:4318'],
    [{ http: 8000, otlp_grpc: 4317 }, 'http://bugs.local:4317', ''],
    [{ http: 8000 }, '', ''],
    [null, '', '']
  ])('ports %o: a port that is off has no endpoint', (ports, grpc, http) => {
    useSettingsStore().ports = ports as Record<string, number> | null
    expect(useSetupValues().otlp.value).toEqual({ grpc, http, project: '' })
  })
})
