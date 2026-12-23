import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { ref } from 'vue'
import { FilterBar, type BarFilter, type BarPatch } from './index'

export default { title: 'Shared/Fields/FilterBar', component: FilterBar } as Meta<typeof FilterBar>

const values = (...names: string[]) => names.map((value, i) => ({ value, count: 120 - i * 37 }))
const FILTERS: BarFilter[] = [
  { id: 'source', label: 'Source', kind: 'source', allCount: 203, value: [], options: values('Monolog', 'Sentry') },
  { id: 'level', label: 'Level', kind: 'choice', value: [], options: values('Info', 'Warning', 'Error') },
  { id: 'host', label: 'Host', kind: 'multi', canExclude: true, canType: true, value: [], options: values('web-1', 'web-2') },
  { id: 'user', label: 'User', kind: 'multi', rare: true, hint: 'Sentry', value: [], options: values('anna', 'max') }
]

const page = (start: BarFilter[], text = ''): StoryObj => ({
  render: () => ({
    components: { FilterBar },
    setup: () => {
      const filters = ref(start)
      const search = ref(text)
      const apply = (patch: BarPatch) => {
        if (patch.search !== undefined) search.value = patch.search
        filters.value = filters.value.map((f) => ({ ...f, ...patch.filters[f.id] }))
      }
      return { filters, search, apply }
    },
    template: `
      <div style="min-height: 320px; padding: 12px">
        <FilterBar v-model:search="search" label="lines" :filters="filters" copy-link @apply="apply" />
      </div>`
  })
})

export const Nothing = page(FILTERS)
export const SomeOn = page(
  FILTERS.map((f) => ({
    ...f,
    value: { level: ['Error'], host: ['web-1'] }[f.id] ?? [],
    not: f.id === 'user' ? ['max'] : []
  })),
  'order'
)
export const OneFilter = page([FILTERS[0]])
