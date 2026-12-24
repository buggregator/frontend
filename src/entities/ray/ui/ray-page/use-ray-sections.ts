import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useIdeLink } from '@/shared/lib/helpers/use-ide-link'
import type { NormalizedEvent } from '@/shared/types'
import type { EventSection } from '@/shared/ui'
import type { RayDump, RayDumpMeta } from '../../types'
import { RayPayloads } from '../ray-payloads'
import RayPageWhere from './ray-page-where.vue'

// Shown by a name of their own; a number that repeats the version is not shown.
const NAMED = ['project_name', 'php_version', 'php_version_id', 'laravel_version', 'symfony_version', 'ray_package_version']

// «node_ray_package_version» is «Node ray».
const nameOf = (key: string) => {
  const name = key.replace(/(_package)?_version$/, '').replace(/_/g, ' ')
  return name.charAt(0).toUpperCase() + name.slice(1)
}

// The parts of a Ray dump, for any page that shows one.
export const useRaySections = (source: MaybeRefOrGetter<NormalizedEvent<RayDump, RayDumpMeta>>) => {
  const { buildLink } = useIdeLink()
  const payload = computed(() => toValue(source).payload)
  const origin = computed(() => (payload.value.payloads ?? []).find((p) => p.origin)?.origin)

  const where = computed(() => {
    const { file, line_number: line, hostname } = origin.value ?? {}
    const { meta } = payload.value
    return [
      { label: 'File', value: file && line ? `${file}:${line}` : file },
      { label: 'Host', value: hostname },
      { label: 'Project', value: meta?.project_name },
      { label: 'PHP', value: meta?.php_version },
      { label: 'Laravel', value: meta?.laravel_version },
      { label: 'Symfony', value: meta?.symfony_version },
      { label: 'Ray', value: meta?.ray_package_version },
      // Every client has versions of its own.
      ...Object.entries(meta ?? {})
        .filter(([key, value]) => !NAMED.includes(key) && ['string', 'number'].includes(typeof value))
        .map(([key, value]) => ({ label: nameOf(key), value: value as string }))
    ]
  })

  const sections = computed<EventSection[]>(() => {
    const parts: EventSection[] = [
      { id: 'payloads', label: 'Dump', component: RayPayloads, props: { payloads: payload.value.payloads }, place: 'main' }
    ]
    if (where.value.some((row) => row.value)) {
      const { file, line_number: line } = origin.value ?? {}
      const link = file ? buildLink(file, line) : null
      parts.push({ id: 'where', label: 'Where it was called', component: RayPageWhere, props: { rows: where.value, link }, place: 'side' })
    }
    return parts
  })

  return { sections }
}
