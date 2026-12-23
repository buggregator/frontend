<script lang="ts" setup>
import { CodeSnippet } from '@/shared/ui'

// A span with tokens and timing only: SDKs send the messages when told to.
defineProps<{ service?: string }>()

const SETUP = `# OpenTelemetry
export OTEL_INSTRUMENTATION_GENAI_CAPTURE_MESSAGE_CONTENT=true

# Sentry Python
sentry_sdk.init(
    send_default_pii=True,
    integrations=[OpenAIIntegration(include_prompts=True)],
)`
</script>

<template>
  <section class="not-recorded">
    <h3>Prompts were not recorded</h3>
    <p>
      This call came as a <code>gen_ai</code> span from <b>{{ service || 'an SDK' }}</b> with tokens
      and timing only. SDKs send the messages only when told to.
    </p>
    <p>Turn it on in your app, or send the calls through the HTTP proxy to keep the whole exchange:</p>
    <CodeSnippet
      :code="SETUP"
      language="bash"
    />
  </section>
</template>

<style lang="scss" scoped>
@use '../genai' as g;

.not-recorded {
  @include g.tokens;

  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 12px 14px;
  border: 1px solid var(--g-line);
  border-radius: 6px;
  background: var(--g-sub);
  font-size: 13px;

  h3 {
    font-size: 14px;
    font-weight: 600;
    color: var(--g-strong);
  }
}
</style>
