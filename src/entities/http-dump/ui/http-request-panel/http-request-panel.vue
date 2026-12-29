<script lang="ts" setup>
import { computed, toRef } from 'vue'
import { formFields, isForm } from '@/shared/lib/form-body'
import { languageOfType } from '@/shared/lib/highlight'
import { useAttachments } from '@/shared/lib/io'
import type { NormalizedEvent } from '@/shared/types'
import { FileAttachment, SectionCard } from '@/shared/ui'
import { useHttpDumpEvent } from '../../lib'
import type { HttpDump } from '../../types'
import { CutNote } from '../cut-note'
import { HttpBodyCard } from '../http-body-card'
import { HttpRowsCard } from '../http-rows-card'

type Props = {
  event: NormalizedEvent<HttpDump>
}

const props = defineProps<Props>()

const { calcDownloadLink } = useAttachments('http-dump')

const {
  contentType,
  hasBody,
  bodyCut,
  postCut,
  filesCut,
  hasQuery,
  hasPostData,
  hasHeaders,
  hasCookies,
  hasAttachments
} = useHttpDumpEvent(toRef(props, 'event'))

const request = computed(() => props.event.payload.request)
</script>

<template>
  <div class="grid gap-3">
    <HttpRowsCard
      v-if="hasBody && isForm(contentType)"
      title="Form"
      :fields="formFields(request.body)"
    >
      <template #note>
        <CutNote
          v-if="bodyCut"
          :text="`${bodyCut}: only its start is shown.`"
        />
      </template>
    </HttpRowsCard>
    <HttpBodyCard
      v-else-if="hasBody"
      :body="request.body"
      :language="languageOfType(contentType)"
    >
      <template #note>
        <CutNote
          v-if="bodyCut"
          :text="`${bodyCut}: only its start is shown.`"
        />
      </template>
    </HttpBodyCard>

    <HttpRowsCard
      v-if="hasQuery"
      title="Query"
      :fields="request.query"
    />

    <HttpRowsCard
      v-if="hasPostData"
      title="Form fields"
      :fields="request.post"
    >
      <template #note>
        <CutNote
          v-if="postCut"
          :text="postCut"
        />
      </template>
    </HttpRowsCard>

    <SectionCard
      v-if="hasAttachments"
      title="Files"
      :count="request.files?.length || 0"
    >
      <CutNote
        v-if="filesCut"
        :text="filesCut"
      />
      <div class="flex flex-wrap gap-2">
        <FileAttachment
          v-for="file in request.files"
          :key="file.uuid"
          :event-id="event.id"
          :attachment="file"
          :download-url="calcDownloadLink(event.id, file.uuid)"
        />
      </div>
    </SectionCard>

    <HttpRowsCard
      v-if="hasHeaders"
      title="Headers"
      :fields="request.headers"
    />

    <HttpRowsCard
      v-if="hasCookies"
      title="Cookies"
      :fields="request.cookies"
    />
  </div>
</template>
