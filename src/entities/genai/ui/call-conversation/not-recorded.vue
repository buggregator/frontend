<script lang="ts" setup>
import { CodeSnippet } from '@/shared/ui'

// A span without its messages: SDKs send the messages when told to.
defineProps<{ service?: string; isChat?: boolean }>()

const SETUP = `# OpenTelemetry
export OTEL_INSTRUMENTATION_GENAI_CAPTURE_MESSAGE_CONTENT=span_only

# Sentry Python, SDK 2.x (3.x sends them by default)
sentry_sdk.init(
    send_default_pii=True,
)`
</script>

<template>
  <section class="not-recorded">
    <h3>Prompts were not recorded</h3>
    <p>
      {{ isChat ? 'These calls' : 'This call' }} came as <code>gen_ai</code> spans from
      <b>{{ service || 'an SDK' }}</b> without messages. SDKs send them only when told to.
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
