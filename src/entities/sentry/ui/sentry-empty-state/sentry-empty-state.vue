<script lang="ts" setup>
import { computed } from 'vue'
import { CodeSnippet, IconSvg } from '@/shared/ui'

type Props = {
  type: 'exceptions' | 'traces' | 'logs' | 'metrics' | 'feedback'
}

const props = defineProps<Props>()

const content = computed(() => {
  switch (props.type) {
    case 'exceptions':
      return {
        title: 'Waiting for exceptions',
        description: "Send your app's Sentry DSN to Buggregator and exceptions will appear here.",
        snippets: [{ title: '.env', language: 'dotenv', code: 'SENTRY_DSN=http://sentry@127.0.0.1:8000/1' }],
        docsUrl: ''
      }
    case 'traces':
      return {
        title: 'No traces yet',
        description: 'Enable performance tracing in your Sentry SDK to see transactions and spans.',
        snippets: [
          { title: 'Laravel / PHP: .env', language: 'dotenv', code: 'SENTRY_TRACES_SAMPLE_RATE=1.0' },
          { title: 'Python', language: 'python', code: 'traces_sample_rate=1.0' },
          { title: 'JavaScript', language: 'javascript', code: 'tracesSampleRate: 1.0' }
        ],
        docsUrl: 'https://docs.sentry.io/platforms/php/performance/'
      }
    case 'logs':
      return {
        title: 'No Sentry logs yet',
        description: 'Sentry logs (distinct from Monolog) require enable_logs in your SDK.',
        snippets: [
          { title: 'PHP SDK >= 4.10', language: 'php', code: "'enable_logs' => true," },
          {
            title: 'JavaScript SDK',
            language: 'javascript',
            code: 'Sentry.init({\n  _experiments: { enableLogs: true }\n})'
          }
        ],
        docsUrl: 'https://develop.sentry.dev/sdk/telemetry/logs/'
      }
    case 'metrics':
      return {
        title: 'No Sentry metrics yet',
        description: 'Counters, gauges and distributions recorded with the Sentry metrics API appear here.',
        snippets: [
          {
            title: 'PHP SDK',
            language: 'php',
            code: "\\Sentry\\traceMetrics()->count('orders.created', 1);"
          },
          {
            title: 'JavaScript SDK',
            language: 'javascript',
            code: "Sentry.metrics.count('orders.created', 1)"
          }
        ],
        docsUrl: ''
      }
    case 'feedback':
      return {
        title: 'No user feedback yet',
        description:
          'What people send with the Sentry feedback widget or Sentry.captureFeedback() appears here and on its error.',
        snippets: [
          {
            title: 'JavaScript SDK',
            language: 'javascript',
            code: `Sentry.init({\n  integrations: [Sentry.feedbackIntegration()]\n})\n\n// or from your own form\nSentry.captureFeedback({ message: 'The button does nothing' })`
          }
        ],
        docsUrl: 'https://docs.sentry.io/platforms/javascript/user-feedback/'
      }
    default:
      return {
        title: 'No data yet',
        description: '',
        snippets: [],
        docsUrl: ''
      }
  }
})
</script>

<template>
  <div class="sentry-empty">
    <div class="sentry-empty__hero">
      <!-- Icon -->
      <div class="sentry-empty__icon">
        <svg
          class="sentry-empty__svg"
          viewBox="0 0 48 48"
          fill="none"
          aria-hidden="true"
        >
          <circle
            cx="24"
            cy="24"
            r="20"
            stroke="currentColor"
            stroke-width="1.5"
            stroke-dasharray="4 3"
          />
          <path
            d="M24 16v10M24 30v2"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
          />
        </svg>
      </div>

      <h2 class="sentry-empty__title">
        {{ content.title }}
      </h2>
      <p class="sentry-empty__desc">
        {{ content.description }}
      </p>
    </div>

    <CodeSnippet
      v-for="snippet in content.snippets"
      :key="snippet.title"
      class="sentry-empty__snippet"
      :title="snippet.title"
      :language="snippet.language"
      :code="snippet.code"
      wrap
    />

    <a
      v-if="content.docsUrl"
      :href="content.docsUrl"
      target="_blank"
      rel="noopener noreferrer"
      class="sentry-empty__link"
    >
      Read the docs <IconSvg
        name="external"
        size="xs"
      />
    </a>
  </div>
</template>

<style lang="scss" scoped>
.sentry-empty {
  @apply flex flex-col items-center justify-center py-16 px-8 text-center;
}

.sentry-empty__hero {
  @apply flex flex-col items-center text-center mb-6;
}

.sentry-empty__icon {
  @apply mb-4;
}

.sentry-empty__svg {
  @apply w-12 h-12 text-gray-300 dark:text-gray-400;
}

.sentry-empty__title {
  @apply text-sm font-semibold mb-2;
  @apply text-gray-700 dark:text-gray-200;
}

.sentry-empty__desc {
  @apply text-xs text-gray-500 dark:text-gray-400 max-w-md leading-relaxed;
}

.sentry-empty__snippet {
  @apply w-full max-w-lg mb-4 text-left;
}

.sentry-empty__link {
  @apply text-xs font-medium px-3 py-1.5 rounded;
  @apply text-blue-600 dark:text-blue-400;
  @apply bg-blue-50 dark:bg-blue-500/10;
  @apply hover:bg-blue-100 dark:hover:bg-blue-500/20;
  @apply transition-colors duration-100;
}
</style>
