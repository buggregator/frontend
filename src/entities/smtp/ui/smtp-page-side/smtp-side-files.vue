<script lang="ts" setup>
import { useFormats } from '@/shared/lib/formats'
import { attachmentIcon, IconSvg, SectionCard } from '@/shared/ui'
import type { MailFile } from '../../lib/use-mail-files'

defineProps<{ files: MailFile[] }>()

const { formatFileSize } = useFormats()
</script>

<template>
  <SectionCard
    title="Files"
    :count="files.length"
    flush
  >
    <a
      v-for="file in files"
      :key="file.uuid"
      :href="file.url"
      target="_blank"
      class="mail-file"
      data-test="smtp-file"
    >
      <IconSvg
        :name="attachmentIcon(file.name, file.mime)"
        size="sm"
      />
      <span class="mail-file__name">{{ file.name }}</span>
      <span class="mail-file__size">{{ formatFileSize(file.size || 0) }}</span>
      <IconSvg
        name="download"
        size="sm"
      />
    </a>
  </SectionCard>
</template>

<style lang="scss" scoped>
.mail-file {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 14px;
  font-size: 13px;

  & + & {
    border-top: 1px solid var(--edge);
  }

  &:hover {
    background: var(--field);
  }

  &:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: -2px;
  }
}

.mail-file__name {
  flex: 1;
  min-width: 0;
  color: var(--link);
  font-weight: 500;
  overflow-wrap: anywhere;
}

.mail-file__size {
  color: var(--text-3);
  font-size: 12px;
}
</style>
