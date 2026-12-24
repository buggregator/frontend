<script lang="ts" setup>
import { computed, ref } from 'vue'
import { SearchField, SectionCard } from '@/shared/ui'

type Props = {
  modules: Record<string, string>
  platform?: string
}

const props = defineProps<Props>()

const search = ref('')

const moduleList = computed(() => {
  const mods = Object.entries(props.modules)
    .map(([name, version]) => ({ name, version }))
    .sort((a, b) => a.name.localeCompare(b.name))

  if (!search.value) return mods

  const q = search.value.toLowerCase()
  return mods.filter((m) => m.name.toLowerCase().includes(q) || m.version.toLowerCase().includes(q))
})

const totalCount = computed(() => Object.keys(props.modules).length)

const getPackageUrl = (name: string) => {
  if (name.includes('/')) {
    return `https://packagist.org/packages/${name}`
  }
  if (props.platform === 'python') {
    return `https://pypi.org/project/${name}/`
  }
  return null
}
</script>

<template>
  <SectionCard
    title="Modules"
    :count="totalCount"
    flush
  >
    <template #actions>
      <SearchField
        v-model="search"
        :shortcut="false"
        placeholder="Search modules"
        label="Search modules"
      />
    </template>

    <table class="modules">
      <thead>
        <tr>
          <th>Package</th>
          <th>Version</th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="mod in moduleList"
          :key="mod.name"
        >
          <td>
            <a
              v-if="getPackageUrl(mod.name)"
              :href="getPackageUrl(mod.name) as string"
              target="_blank"
              rel="noopener noreferrer"
              class="modules__link"
            >{{ mod.name }}</a>
            <template v-else>
              {{ mod.name }}
            </template>
          </td>
          <td>{{ mod.version }}</td>
        </tr>
      </tbody>
    </table>
    <p
      v-if="!moduleList.length"
      class="modules__empty"
    >
      No modules match «{{ search }}»
    </p>
  </SectionCard>
</template>

<style lang="scss" scoped>
.modules {
  width: 100%;
  font-size: 12.5px;

  th {
    padding: 7px 14px;
    color: var(--text-3);
    font-size: 12px;
    font-weight: 500;
    text-align: left;
  }

  td {
    @apply font-mono;

    padding: 4px 14px;
    border-top: 1px solid var(--edge);
    overflow-wrap: anywhere;
  }

  th:last-child,
  td:last-child {
    text-align: right;
  }

  tbody tr:hover {
    background: var(--field);
  }
}

.modules__link {
  color: var(--link);

  &:hover {
    text-decoration: underline;
  }
}

.modules__empty {
  padding: 18px 14px;
  border-top: 1px solid var(--edge);
  color: var(--text-2);
  text-align: center;
}
</style>
