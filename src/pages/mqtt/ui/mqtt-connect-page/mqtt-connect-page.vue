<script lang="ts" setup>
import { computed, ref } from 'vue'
import { PageFrame, useSetupValues } from '@/widgets/ui'
import { useMqttLive } from '@/entities/mqtt'
import { countOf } from '@/shared/lib/formats/count-text'
import { usePaneTitle } from '@/shared/lib/shell'
import { RouteName } from '@/shared/types'
import { AppButton, CodeSnippet, EventNote, SegmentedControl } from '@/shared/ui'
import { useMqttStatus } from '../../lib'
import BrokerNote from '../broker-note.vue'
import MqttTabs from '../mqtt-tabs.vue'
import { LANGUAGES, sampleOf, type Language } from './samples'

// How to send an app through Buggregator to its broker. Only what this server
// can do: a broker of our own comes later.
usePaneTitle('Connect an MQTT app | Buggregator')

const setup = useSetupValues()
const { status, error, isUnsupported, read, put } = useMqttStatus()
useMqttLive({ clients: read, status: put, changed: read, project: () => undefined })

const upstream = computed(() => status.value?.upstream)
const isUp = computed(() => !!status.value?.listening && upstream.value?.state === 'answers')
// A connection says that something listens there; an app that was let in says it is a broker.
const answers = computed(() => (status.value?.online ? 'Your broker answers' : 'Something answers'))

const port = computed(() => status.value?.address.port ?? 1883)
// Seen from a container, this machine has another name.
const broker = computed(() => (upstream.value?.address ?? 'mosquitto:1883').replace(/^(127\.0\.0\.1|localhost)(?=:)/, 'host.docker.internal'))
const compose = computed(() => `services:
  buggregator:
    image: ghcr.io/buggregator/server:latest
    ports: ["8000:8000", "${port.value}:${port.value}"]
    environment:${port.value === 1883 ? '' : `\n      MQTT_ADDR: ":${port.value}"`}
      MQTT_UPSTREAM: ${broker.value}`)

const language = ref<Language>('php')
const sample = computed(() => sampleOf(language.value, setup.values.value.host, port.value))
</script>

<template>
  <PageFrame
    title="MQTT"
    heading="Connect an MQTT app"
  >
    <template #tabs>
      <MqttTabs :current="RouteName.MqttConnect" />
    </template>

    <div class="mqtt-connect">
      <header>
        <h2 class="mqtt-connect__title">
          Connect your app
        </h2>
        <p class="mqtt-connect__dim">
          Give the app the address of Buggregator in place of the broker's. Nothing else changes in its code: Buggregator
          passes everything on to your broker and keeps a copy.
        </p>
      </header>

      <EventNote
        v-if="isUnsupported"
        tone="warn"
        data-test="mqtt-unsupported"
      >
        <b>This server does not show MQTT.</b>
        <p>It came with a newer Buggregator server, or the module mqtt is switched off.</p>
      </EventNote>
      <EventNote
        v-else-if="error && !status"
        tone="err"
        data-test="mqtt-no-status"
      >
        <b>Could not ask the server how MQTT is set up.</b>
        <p>{{ error }}</p>
        <AppButton @click="read">
          Try again
        </AppButton>
      </EventNote>
      <BrokerNote
        v-else
        :status="status"
      >
        This page sees it by itself when the broker is back.
      </BrokerNote>
      <EventNote
        v-if="isUp"
        tone="info"
        icon="check"
        data-test="mqtt-broker-up"
      >
        <b>{{ answers }}: <code>{{ upstream?.address }}</code>.</b>
        <p>Every app signs in there with its own login. Passwords are not kept.</p>
      </EventNote>

      <CodeSnippet
        :code="compose"
        title="docker-compose.yml"
        language="yaml"
      />
      <p class="mqtt-connect__dim">
        <code>MQTT_UPSTREAM</code> is the address of your broker as Buggregator sees it. In Docker <code>127.0.0.1</code>
        is the container itself: for a broker on your machine write <code>host.docker.internal</code>.
      </p>

      <div class="mqtt-connect__stack">
        <SegmentedControl
          v-model="language"
          :options="LANGUAGES"
          label="Language"
          test-prefix="mqtt-lang-"
        />
        <CodeSnippet
          :code="sample.code"
          :title="sample.title"
          :language="sample.language"
        />
      </div>

      <p
        v-if="status?.listening"
        class="mqtt-connect__wait"
        role="status"
      >
        <template v-if="status.clients">
          {{ status.online ? `${countOf(status.online, 'client')} connected.` : 'Nobody is connected now.' }}
          <RouterLink :to="{ name: RouteName.MqttConnections }">
            Open {{ status.online ? 'them' : 'those who were' }}
          </RouterLink>
        </template>
        <template v-else>
          Waiting for the first client. This page sees it by itself.
        </template>
      </p>
    </div>
  </PageFrame>
</template>

<style lang="scss" scoped>
.mqtt-connect {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
  max-width: 820px;
  margin: 0 auto;
  padding: 14px 16px 28px;
  color: var(--text);
  font-size: 13px;

  code {
    @apply font-mono;

    font-size: 12px;
  }

  a {
    color: var(--link);

    @media (max-width: 767px) {
      display: inline-flex;
      align-items: center;
      min-height: 40px;
    }

    &:hover {
      text-decoration: underline;
    }
  }

  @media (max-width: 767px) {
    padding: 12px 12px 20px;
  }
}

.mqtt-connect__title {
  font-size: 20px;
  font-weight: 600;
}

.mqtt-connect__dim,
.mqtt-connect__wait {
  color: var(--text-2);
  font-size: 12.5px;
}

.mqtt-connect__stack {
  display: flex;
  flex-direction: column;
  gap: 12px;
  align-items: stretch;
  min-width: 0;

  :deep(.ui-seg) {
    align-self: flex-start;
    max-width: 100%;
  }
}
</style>
