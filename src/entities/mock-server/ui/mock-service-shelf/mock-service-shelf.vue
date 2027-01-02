<script lang="ts" setup>
import { computed } from 'vue'
import { countOf } from '@/shared/lib/formats/count-text'
import { AppButton } from '@/shared/ui'
import type { useMockServices } from '../../lib/use-mock-services'
import type { MockService } from '../../types'
import MockServiceFailure from './mock-service-failure.vue'

// The services by name: one press makes the mock. One that is here already
// opens its methods. Below: what is being fetched, or why it could not be.
type Props = {
  services: MockService[]
  // stored rules of a service, by its id
  sizes: Map<string, number>
  step: ReturnType<typeof useMockServices>['step']['value']
}
const props = defineProps<Props>()
const emit = defineEmits<{
  press: [service: MockService]
  methods: [service: MockService, event: Event]
  own: [event: Event]
  file: [service: MockService, event: Event]
  cancel: []
}>()

const loading = computed(() => (props.step.kind === 'loading' ? props.step.service : null))

const choose = (service: MockService, event: Event) => {
  if (props.sizes.has(service.id)) emit('methods', service, event)
  else emit('press', service)
}
</script>

<template>
  <div class="mock-service-shelf">
    <div class="mock-service-shelf__row">
      <AppButton
        v-for="s in services"
        :key="s.id"
        size="form"
        :icon="sizes.has(s.id) ? 'check' : 'plus'"
        :title="s.description"
        :busy="loading?.id === s.id"
        :disabled="!!loading && loading.id !== s.id"
        :data-test="`mock-service-${s.id}`"
        @click="choose(s, $event)"
      >
        {{ s.name }}
        <span
          v-if="sizes.has(s.id)"
          class="mock-service-shelf__here"
        >{{ countOf(sizes.get(s.id)!, 'rule') }}</span>
      </AppButton>
      <AppButton
        size="form"
        variant="quiet"
        :disabled="!!loading"
        data-test="mock-service-own"
        @click="emit('own', $event)"
      >
        Your own API
      </AppButton>
    </div>

    <div
      v-if="loading"
      class="mock-service-shelf__loading"
    >
      <p role="status">
        Getting {{ loading.name }}. Then {{ countOf(loading.operations.length, 'rule') }}
        {{ loading.operations.length === 1 ? 'is' : 'are' }} made.
      </p>
      <div
        class="mock-service-shelf__bar"
        aria-hidden="true"
      />
      <AppButton @click="emit('cancel')">
        Cancel
      </AppButton>
    </div>

    <MockServiceFailure
      v-else-if="step.kind === 'failed'"
      :service="step.service"
      :failure="step.failure"
      @retry="emit('press', step.service)"
      @file="emit('file', step.service, $event)"
      @methods="emit('methods', step.service, $event)"
      @close="emit('cancel')"
    />
  </div>
</template>

<style lang="scss" scoped>
.mock-service-shelf {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.mock-service-shelf__row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.mock-service-shelf__here {
  color: var(--ok);
  font-size: 12px;
  font-weight: 400;
}

.mock-service-shelf__loading {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 10px;
  color: var(--text-2);
  font-size: 13px;
}

.mock-service-shelf__bar {
  position: relative;
  align-self: stretch;
  height: 6px;
  overflow: hidden;
  border-radius: 3px;
  background: var(--field);

  &::after {
    content: '';
    position: absolute;
    inset: 0 60% 0 0;
    border-radius: 3px;
    background: rgb(var(--blue-600));
    animation: mock-service-bar 1.4s ease-in-out infinite alternate;
  }

  @media (prefers-reduced-motion: reduce) {
    &::after {
      animation: none;
    }
  }
}

@keyframes mock-service-bar {
  to {
    transform: translateX(150%);
  }
}
</style>
