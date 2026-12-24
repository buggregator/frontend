<script lang="ts" setup>
import { toRef } from 'vue'
import type { NormalizedEvent } from '@/shared/types'
import { SectionCard } from '@/shared/ui'
import { useHttpDumpEvent } from '../../lib'
import type { HttpDump } from '../../types'
import { CutNote } from '../cut-note'
import { HttpBodyCard } from '../http-body-card'
import { HttpRowsCard } from '../http-rows-card'

type Props = {
  event: NormalizedEvent<HttpDump>
}

const props = defineProps<Props>()

const {
  response,
  responseContentType,
  responseBodyLanguage,
  isBinaryResponse,
  responseBodySize,
  responseCut,
  hasResponseHeaders
} = useHttpDumpEvent(toRef(props, 'event'))
</script>

<template>
  <div class="grid gap-3">
    <SectionCard
      v-if="isBinaryResponse || !response?.body"
      title="Body"
    >
      <p class="http-response__none">
        {{
          response?.body
            ? `${responseContentType}, ${responseBodySize}: not text, so it is not shown.`
            : 'The answer came without a body.'
        }}
      </p>
    </SectionCard>
    <HttpBodyCard
      v-else
      :body="response.body"
      :language="responseBodyLanguage"
    >
      <template #note>
        <CutNote
          v-if="responseCut"
          :text="`${responseCut}: only its start is shown.`"
        />
      </template>
    </HttpBodyCard>

    <HttpRowsCard
      v-if="hasResponseHeaders"
      title="Headers"
      :fields="response!.headers"
    />
  </div>
</template>

<style lang="scss" scoped>
.http-response__none {
  color: var(--text-2);
  font-size: 13px;
}
</style>
