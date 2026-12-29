<script lang="ts" setup>
import { computed } from 'vue'
import { AppButton, IconSvg } from '@/shared/ui'
import type { MockFailure } from '../../lib/mock-services'
import type { MockService } from '../../types'

// Why a service gave no methods, and what to do about it.
type Props = { service: MockService; failure: MockFailure }
const props = defineProps<Props>()
const emit = defineEmits<{ retry: []; file: [event: Event]; methods: [event: Event]; close: [] }>()

const host = computed(() => new URL(props.service.url).host)
const title = computed(
  () =>
    ({
      offline: 'No way out to the internet',
      silent: `${props.service.name} did not answer`,
      off: 'Downloads are off on this server',
      full: `No room for ${props.service.name}`,
      other: `Could not get ${props.service.name}`
    })[props.failure.kind]
)
// A closed network and a server that must not download: the file still works.
const needsFile = computed(() => props.failure.kind === 'offline' || props.failure.kind === 'off')
</script>

<template>
  <div
    class="mock-service-failure"
    role="alert"
  >
    <IconSvg
      :name="failure.kind === 'offline' ? 'plug-off' : 'alert'"
      size="sm"
    />
    <div class="mock-service-failure__text">
      <b>{{ title }}</b>
      <p v-if="failure.kind === 'offline'">
        Buggregator could not reach <code>{{ host }}</code>, where {{ service.name }} keeps its
        list of methods. Your rules are as they were.
      </p>
      <p v-else-if="failure.kind === 'silent'">
        <code>{{ host }}</code> gave no answer in 30 seconds. The other services may still work.
      </p>
      <p v-else-if="failure.kind === 'off'">
        <code>mocks_openapi_fetch</code> is <code>off</code>, so Buggregator does not download the
        list of methods from {{ service.name }}.
      </p>
      <p v-else>
        {{ failure.message }}
      </p>
      <p
        v-if="needsFile"
        class="mock-service-failure__small"
      >
        Download the file on a machine that can reach it and load it here:
        <code>{{ service.url }}</code>
      </p>
      <div class="mock-service-failure__row">
        <AppButton
          v-if="failure.kind === 'full'"
          variant="primary"
          @click="emit('methods', $event)"
        >
          Choose methods
        </AppButton>
        <AppButton
          v-else-if="failure.kind !== 'off'"
          variant="primary"
          @click="emit('retry')"
        >
          Try again
        </AppButton>
        <AppButton
          v-if="needsFile"
          icon="file"
          @click="emit('file', $event)"
        >
          Load the file
        </AppButton>
        <AppButton
          variant="quiet"
          @click="emit('close')"
        >
          Close
        </AppButton>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.mock-service-failure {
  display: flex;
  gap: 10px;
  max-width: 760px;
  padding: 11px 12px;
  border-radius: var(--card-r);
  background: var(--err-bg);
  color: var(--text);
  font-size: 13px;
  line-height: 1.45;

  > .icon-svg {
    flex: none;
    margin-top: 1px;
    color: var(--err);
  }

  code {
    @apply font-mono;

    font-size: 12px;
  }
}

.mock-service-failure__text {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  overflow-wrap: anywhere;
}

.mock-service-failure__small {
  color: var(--text-2);
  font-size: 12.5px;
}

.mock-service-failure__row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
</style>
