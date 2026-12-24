import { computed, type MaybeRefOrGetter } from 'vue'
import type { NormalizedEvent } from '@/shared/types'
import type { EventSection } from '@/shared/ui'
import { useDump } from '../../lib/use-dump'
import type { VarDump } from '../../types'
import VarDumpPageValue from './var-dump-page-value.vue'
import VarDumpPageWhere from './var-dump-page-where.vue'

// The parts of a dump, for any page that shows one.
export const useVarDumpSections = (event: MaybeRefOrGetter<NormalizedEvent<VarDump>>) => {
  const { value, label, source, context, text } = useDump(event)

  // The file, the method and the address stand in the head.
  const where = computed(() => {
    const { request, cli } = context.value ?? {}
    return [
      { label: 'Controller', value: request?.controller },
      { label: 'Request', value: request?.identifier },
      { label: 'Command', value: cli?.command_line },
      { label: 'Process', value: cli?.identifier }
    ]
  })

  const sections = computed<EventSection[]>(() => {
    const place = 'main' as const
    const parts: EventSection[] = [
      { id: 'value', label: 'Value', component: VarDumpPageValue, props: { value: value.value, text: text.value }, place }
    ]
    if (where.value.some((row) => row.value)) {
      parts.push({ id: 'where', label: 'Where', component: VarDumpPageWhere, props: { rows: where.value }, place })
    }
    return parts
  })

  return { sections, value, label, source, context }
}
