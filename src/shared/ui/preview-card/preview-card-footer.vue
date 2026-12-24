<script lang="ts" setup>
import { withDefaults, defineProps, computed, type ComputedRef } from 'vue'
import { useIdeLink } from '../../lib/helpers/use-ide-link'
import { EditorLink } from '../editor-link'
import { HighlightText } from '../highlight-text'
import { IconSvg } from '../icon-svg'

const KEY_MAP: { [key: string]: string } = {
  php_version: 'php',
  laravel_version: 'laravel',
  symfony_version: 'symfony',
  line_number: 'line',
  hostname: 'host',
  environment: 'env'
}

type Props = {
  serverName?: string
  originConfig?: {
    [key: string]: string
  } | null
}

const props = withDefaults(defineProps<Props>(), {
  serverName: '',
  originConfig: null
})

const { buildLink } = useIdeLink()

const mappedOrigins: ComputedRef<Record<string, string>> = computed(() =>
  Object.entries(props.originConfig || {}).reduce(
    (acc, [key, value]) => {
      const fileName = props.originConfig?.file || ''

      if (key === 'name' && fileName.includes(value, fileName.length - value.length)) {
        return acc
      }

      if (!value || value === 'undefined') {
        return acc
      }

      const mappedKey = KEY_MAP[key] || key
      acc[mappedKey] = value

      return acc
    },
    {} as { [key: string]: string }
  )
)

// The file and its line are one fact, a link to the editor.
const file = computed(() => {
  const { file: path, line } = mappedOrigins.value
  if (!path || path === 'unknown') return null
  return {
    text: line ? `${path}:${line}` : path,
    href: buildLink(path, line ? parseInt(line, 10) : undefined)
  }
})

const facts = computed(() =>
  Object.entries({ ...mappedOrigins.value, ...(props.serverName ? { host: props.serverName } : {}) })
    .filter(([key]) => !(file.value && (key === 'file' || key === 'line')))
    .map(([name, value]) => ({ name, value }))
)
</script>

<template>
  <div class="pc-footer">
    <span
      v-for="fact in facts"
      :key="fact.name"
    >{{ fact.name }} <b><HighlightText :text="fact.value" /></b></span>

    <EditorLink
      v-if="file?.href"
      :href="file.href"
      class="pc-footer__file"
      title="Open in the editor"
    >
      <IconSvg
        name="external"
        size="xs"
      />
      <HighlightText :text="file.text" />
    </EditorLink>
    <span v-else-if="file"><HighlightText :text="file.text" /></span>

    <slot />
  </div>
</template>

<style lang="scss" scoped>
.pc-footer {
  @apply font-mono;

  display: flex;
  flex-wrap: wrap;
  gap: 2px 14px;
  margin-top: 7px;
  color: var(--text-3);
  font-size: 12px;
  line-height: 18px;
  overflow-wrap: anywhere;

  :deep(b) {
    color: var(--text-2);
    font-weight: 500;
  }
}

.pc-footer__file {
  display: inline-flex;
  align-items: center;
  gap: 4px;

  &:hover {
    color: var(--link);
  }
}
</style>
