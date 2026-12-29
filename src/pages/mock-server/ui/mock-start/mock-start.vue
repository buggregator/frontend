<script lang="ts" setup>
import { MockAgentNote, MockServiceShelf, type MockService, type useMockServices } from '@/entities/mock-server'
import { AppButton } from '@/shared/ui'

// «Mock a service in one press»: the whole page of a newcomer, or the bar over
// the requests.
type Props = {
  mocks: ReturnType<typeof useMockServices>
  variant?: 'page' | 'bar'
  // the bar: the note about the AI agent is open under it
  isAgent?: boolean
}
const props = withDefaults(defineProps<Props>(), { variant: 'bar' })
const emit = defineEmits<{
  press: [service: MockService]
  methods: [service: MockService, event: Event]
  own: [event: Event]
  file: [service: MockService, event: Event]
  'by-hand': []
  agent: []
}>()

// One object for the life of the page.
const { services, isUnlisted, sizes, step, reset, load } = props.mocks
</script>

<template>
  <div :class="`mock-start mock-start--${variant}`">
    <div v-if="variant === 'page'">
      <h2>Which API does your app call?</h2>
      <p>
        Press its name. Buggregator takes the methods an integration usually calls and answers in
        its place at once. You add or take off methods later.
      </p>
    </div>
    <div
      v-else
      class="mock-start__head"
    >
      <h2>Mock a service in one press</h2>
      <button
        type="button"
        class="mock-start__link"
        :aria-expanded="isAgent"
        @click="emit('agent')"
      >
        Ask your AI agent
      </button>
    </div>

    <p
      v-if="isUnlisted"
      class="mock-start__unlisted"
      role="alert"
    >
      Could not load the list of services.
      <AppButton @click="load">
        Try again
      </AppButton>
    </p>
    <MockServiceShelf
      :services="services"
      :sizes="sizes"
      :step="step"
      @press="emit('press', $event)"
      @methods="(service, event) => emit('methods', service, event)"
      @own="emit('own', $event)"
      @file="(service, event) => emit('file', service, event)"
      @cancel="reset"
    />

    <template v-if="variant === 'page'">
      <button
        type="button"
        class="mock-start__link"
        @click="emit('by-hand')"
      >
        Write a rule by hand
      </button>
      <MockAgentNote title="Or let your AI agent do it" />
    </template>
  </div>
</template>

<style lang="scss" scoped>
.mock-start {
  display: flex;
  flex-direction: column;
}

.mock-start--page {
  gap: 20px;
  max-width: 732px;
  margin: 0 auto;
  padding: 48px 16px 32px;

  h2 {
    font-size: 22px;
    font-weight: 600;
    letter-spacing: -0.01em;
    text-wrap: balance;
  }

  p {
    margin-top: 8px;
    color: var(--text-2);
    line-height: 1.5;
  }

  @media (max-width: 639px) {
    padding: 20px 14px 28px;

    h2 {
      font-size: 20px;
    }
  }
}

.mock-start--bar {
  flex: none;
  gap: 9px;
  margin-bottom: 14px;
  padding: 12px 16px 14px;
  border-bottom: 1px solid var(--edge);

  h2 {
    font-size: 13px;
    font-weight: 600;
  }

  @media (max-width: 1023px) {
    padding: 0 12px 14px;
  }
}

.mock-start__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0 8px;
}

.mock-start__unlisted {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.mock-start__link {
  align-self: flex-start;
  padding: 4px 0;
  color: var(--link);
  font-weight: 500;

  &:hover {
    text-decoration: underline;
  }

  &:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: 2px;
    border-radius: 6px;
  }
}
</style>
