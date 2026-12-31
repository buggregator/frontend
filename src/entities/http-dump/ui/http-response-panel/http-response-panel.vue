<script lang="ts" setup>
import { computed, toRef } from 'vue'
import type { NormalizedEvent } from '@/shared/types'
import { EventNote, SectionCard } from '@/shared/ui'
import { cutReason, useHttpDumpEvent } from '../../lib'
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

const cut = computed(() => response.value?.cut)
const noBody = computed(() =>
  cut.value ? 'Nothing of the body had arrived.' : 'The answer came without a body.'
)
</script>

<template>
  <div class="grid gap-3">
    <EventNote
      v-if="cut"
      icon="cut"
      :tone="cut.by === 'client' ? 'warn' : 'err'"
      data-test="http-cut-answer"
    >
      <b>The answer is not whole.</b> {{ cutReason(cut) }}
      <template v-if="response?.body && !isBinaryResponse">
        Below is the part that had arrived.
      </template>
      <code
        v-if="cut.error"
        class="http-response__why"
      >{{ cut.error }}</code>
    </EventNote>
    <SectionCard
      v-if="isBinaryResponse || !response?.body"
      title="Body"
    >
      <p class="http-response__none">
        {{
          response?.body
            ? `${responseContentType}, ${responseBodySize}: not text, so it is not shown.`
            : noBody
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
.http-response__why {
  display: block;
  color: var(--text-2);
}

.http-response__none {
  color: var(--text-2);
  font-size: 13px;
}
</style>
