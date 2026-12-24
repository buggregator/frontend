<script lang="ts" setup>
import { toRef } from 'vue'
import type { NormalizedEvent } from '@/shared/types'
import { CodeSnippet, CopyButton, EventNote, SectionCard } from '@/shared/ui'
import { useHttpDumpEvent } from '../../lib'
import type { HttpDump } from '../../types'
import { CutNote } from '../cut-note'

const props = defineProps<{ event: NormalizedEvent<HttpDump> }>()

const { curlCommand, rawHttp, copyCut } = useHttpDumpEvent(toRef(props, 'event'))
</script>

<template>
  <div class="grid gap-3">
    <EventNote
      icon="alert"
      tone="warn"
    >
      Tokens, cookies and passwords are in here as they were caught, and in the saved files too.
      Look before you share.
    </EventNote>
    <SectionCard
      v-for="copy in [
        { title: 'cURL', code: curlCommand, language: 'bash' },
        { title: 'Raw request', code: rawHttp, language: 'http' }
      ]"
      :key="copy.title"
      :title="copy.title"
      flush
    >
      <template #actions>
        <CopyButton
          icon-only
          :text="copy.code"
          :label="`Copy: ${copy.title}`"
        />
      </template>
      <CutNote
        v-if="copyCut"
        :text="`${copyCut}: this copy is not the original request.`"
      />
      <CodeSnippet
        :language="copy.language"
        :code="copy.code"
        :copyable="false"
      />
    </SectionCard>
  </div>
</template>
