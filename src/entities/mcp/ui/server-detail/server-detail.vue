<script lang="ts" setup>
import { computed, ref, watch } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import { formatDate } from '@/shared/lib/formats'
import { countOf } from '@/shared/lib/formats/count-text'
import { AppButton, CodeSnippet, EventNote, KeyValues, SectionCard } from '@/shared/ui'
import { StateWord } from '@/shared/ui/state-word'
import { serverState, startFailure, transportText } from '../../lib/server-words'
import type { McpServerDetail } from '../../types'
import ProgramOutput from './program-output.vue'
import StartList from './start-list.vue'

// One server: how it is, why it did not start, what it says about itself.
type Props = {
  server: McpServerDetail
  callsTo: RouteLocationRaw
  toolsTo: RouteLocationRaw
  // The start to show first; without it the newest.
  startId?: string
}
const props = withDefaults(defineProps<Props>(), { startId: '' })
const emit = defineEmits<{ change: []; remove: [] }>()

const isProgram = computed(() => props.server.transport === 'stdio')
const failure = computed(() => startFailure(props.server.starts))

// The newest run, until the person picks another one.
const pickedStart = ref(props.startId)
watch([() => props.server.id, () => props.startId], () => (pickedStart.value = props.startId))
const start = computed(() => props.server.starts.find(({ id }) => id === pickedStart.value) ?? props.server.starts[0])

const also = computed(() => {
  const { resources, prompts } = props.server.counts
  return [resources && countOf(resources, 'resource'), prompts && countOf(prompts, 'ready-made prompt')]
    .filter(Boolean)
    .join(', ')
})
const rows = computed(() => {
  const { server } = props
  return [
    { label: 'Says about itself', value: [server.info.title, server.info.version].filter(Boolean).join(' ') },
    { label: isProgram.value ? 'Command' : 'Address', value: server.target },
    { label: 'Address for the agent', value: server.address },
    { label: 'Connection', value: transportText(server.transport) },
    { label: 'Protocol', value: server.protocol },
    { label: 'Talks to', value: server.clients.join(', ') },
    { label: 'Tells the model', value: server.instructions },
    { label: 'Tools', value: server.tools },
    { label: 'Also has', value: also.value },
    { label: 'Last seen', value: server.last_seen && formatDate(server.last_seen, 'DD.MM.YYYY HH:mm:ss') },
    { label: 'Project', value: server.project }
  ]
})
</script>

<template>
  <article class="server-detail">
    <header class="server-detail__head">
      <h2>{{ server.name }}</h2>
      <StateWord :word="serverState(server.state)" />
      <div class="server-detail__does">
        <AppButton
          v-if="server.calls"
          icon="arrow-right"
          :to="callsTo"
          data-test="mcp-server-calls"
        >
          {{ countOf(server.calls, 'call') }}
        </AppButton>
        <AppButton
          icon="tool"
          :to="toolsTo"
          data-test="mcp-server-tools"
        >
          {{ server.tools ? countOf(server.tools, 'tool') : 'Tools' }}
        </AppButton>
        <template v-if="!server.read_only">
          <AppButton
            v-if="!isProgram"
            icon="edit"
            data-test="mcp-server-change"
            @click="emit('change')"
          >
            Change
          </AppButton>
          <AppButton
            icon="trash-bin"
            variant="danger"
            data-test="mcp-server-remove"
            @click="emit('remove')"
          >
            Remove
          </AppButton>
        </template>
      </div>
    </header>

    <EventNote
      v-if="failure"
      tone="err"
      icon="plug-off"
      data-test="mcp-start-failure"
    >
      <b>{{ failure.title }}</b>
      <p
        v-if="failure.said"
        class="server-detail__said"
      >
        {{ failure.said }}
      </p>
      <p>{{ [failure.how, failure.again].filter(Boolean).join(' ') }}</p>
    </EventNote>
    <EventNote
      v-else-if="server.state === 'unreachable'"
      tone="err"
      icon="plug-off"
    >
      <b>The last request got no answer.</b>
      <p>
        Is the server running, and can Buggregator reach this address? From Docker, a server on your machine is at
        <code>host.docker.internal</code>.
      </p>
    </EventNote>
    <EventNote
      v-else-if="server.state === 'needs_key'"
      tone="warn"
      icon="lock"
    >
      <b>The server asks for a key.</b>
      <p>It answered 401. The key stays in the settings of the agent: Buggregator passes it on and does not keep it.</p>
    </EventNote>
    <SectionCard
      v-if="server.state === 'never_called' && server.address"
      title="Give your agent this address"
    >
      <CodeSnippet
        :code="server.address"
        title="instead of the server's own"
        language="plaintext"
      />
      <p class="server-detail__dim">
        The first call shows up by itself.
      </p>
    </SectionCard>

    <template v-if="start">
      <ProgramOutput :start="start" />
      <StartList
        :starts="server.starts"
        :picked-id="start.id"
        @pick="pickedStart = $event"
      />
    </template>

    <SectionCard
      title="Server"
      flush
    >
      <KeyValues :rows="rows" />
      <p
        v-if="server.read_only"
        class="server-detail__dim server-detail__foot"
      >
        It is set in <code>buggregator.yaml</code>, so it is changed and removed there.
      </p>
      <p
        v-else-if="!isProgram && !server.address"
        class="server-detail__dim server-detail__foot"
      >
        It is no longer set up, only its calls are left.
      </p>
    </SectionCard>
  </article>
</template>

<style lang="scss" scoped>
.server-detail {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;

  code {
    @apply font-mono;

    font-size: 12px;
  }
}

.server-detail__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 12px;

  h2 {
    @apply font-mono;

    min-width: 0;
    font-size: 17px;
    font-weight: 600;
    overflow-wrap: anywhere;
  }
}

.server-detail__does {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-left: auto;
}

.server-detail__said {
  @apply font-mono;

  margin: 2px 0;
  font-size: 12.5px;
  overflow-wrap: anywhere;
}

.server-detail__dim {
  margin-top: 8px;
  color: var(--text-3);
  font-size: 12.5px;
}

.server-detail__foot {
  margin: 0;
  padding: 8px 14px 10px;
  border-top: 1px solid var(--edge);
}
</style>
