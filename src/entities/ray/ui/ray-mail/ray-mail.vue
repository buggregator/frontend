<script lang="ts" setup>
import { computed } from 'vue'
import { KeyValues } from '@/shared/ui'
import type { RayContentMail, RayUser } from '../../types'
import { RayBox } from '../ray-box'
import { RayHtml } from '../ray-html'

const props = defineProps<{ content: RayContentMail }>()

const people = (users?: RayUser[]) =>
  (users ?? []).map(({ name, email }) => (name ? `${name} <${email}>` : email)).join(', ')

const rows = computed(() => [
  { label: 'Subject', value: props.content.subject },
  { label: 'Class', value: props.content.mailable_class },
  { label: 'From', value: people(props.content.from) },
  { label: 'To', value: people(props.content.to) },
  { label: 'Cc', value: people(props.content.cc) },
  { label: 'Bcc', value: people(props.content.bcc) },
  { label: 'Reply to', value: people(props.content.reply_to) }
])
</script>

<template>
  <div class="grid gap-2">
    <RayHtml
      v-if="content.html"
      :html="content.html"
      title="Mail"
    />
    <RayBox v-if="rows.some((row) => row.value)">
      <KeyValues :rows="rows" />
    </RayBox>
  </div>
</template>
