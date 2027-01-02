<script lang="ts" setup>
import { reactive, useTemplateRef } from 'vue'
import { AppButton, SegmentedControl } from '@/shared/ui'
import { createArgsEditor } from '../../lib/args-editor'
import type { McpReply } from '../../list-types'
import type { McpQuestion } from '../../types'
import { ArgsForm } from '../args-form'

// What the server asks in the middle of a call. All open questions are
// answered at once; none at all: it waits to be asked to go on. A new round is
// a new form: give it a key.
const props = defineProps<{ questions: McpQuestion[]; busy: boolean }>()
const emit = defineEmits<{ reply: [replies: Record<string, McpReply>] }>()

const ACTIONS = [
  { value: 'accept' as const, label: 'Answer' },
  { value: 'decline' as const, label: 'Decline' },
  { value: 'cancel' as const, label: 'Close' }
]
const asks = props.questions.map(({ key, text, schema }) => ({
  key, text,
  // A question without a schema is a plain yes or no.
  editor: createArgsEditor(() => schema ?? { type: 'object', properties: {} }),
  choice: reactive({ action: 'accept' as McpReply['action'] })
}))

const forms = useTemplateRef<InstanceType<typeof ArgsForm>[]>('forms')
const send = () => {
  if (props.busy) return
  const replies = asks.map(({ key, editor, choice: { action } }) => {
    const content = action === 'accept' ? editor.read() : undefined
    return [key, content === null ? null : { action, ...(content && { content }) }] as const
  })
  if (replies.some(([, reply]) => !reply)) {
    forms.value?.forEach((form) => form.focusWrong())
    return
  }
  emit('reply', Object.fromEntries(replies) as Record<string, McpReply>)
}
</script>

<template>
  <form
    class="question-form"
    novalidate
    data-test="mcp-question"
    @submit.prevent="send"
  >
    <p v-if="!asks.length">
      The server waits to be asked to go on.
    </p>
    <div
      v-for="ask in asks"
      :key="ask.key"
      class="question-form__one"
    >
      <p role="status">
        The server asks: <b>{{ ask.text }}</b>
      </p>
      <SegmentedControl
        v-model="ask.choice.action"
        :options="ACTIONS"
        label="What to tell the server"
        size="sm"
        test-prefix="mcp-reply-"
      />
      <ArgsForm
        v-if="ask.choice.action === 'accept'"
        ref="forms"
        :editor="ask.editor"
        what="question"
        label="Your answer"
      />
    </div>
    <div>
      <AppButton
        type="submit"
        variant="primary"
        :busy="busy"
        data-test="mcp-reply"
      >
        {{ asks.length ? 'Send the answer' : 'Continue' }}
      </AppButton>
    </div>
  </form>
</template>

<style lang="scss" scoped>
.question-form,
.question-form__one {
  display: flex;
  flex-direction: column;
  gap: 12px;
  align-items: stretch;
  overflow-wrap: anywhere;
}

.question-form__one > .ui-seg {
  align-self: flex-start;
}
</style>
