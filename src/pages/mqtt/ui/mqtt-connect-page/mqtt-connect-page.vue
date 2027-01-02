<script lang="ts" setup>
import { computed, ref } from 'vue'
import { PageFrame, useSetupValues } from '@/widgets/ui'
import { portToUse, useMqttLive } from '@/entities/mqtt'
import { countOf } from '@/shared/lib/formats/count-text'
import { usePaneTitle } from '@/shared/lib/shell'
import { RouteName } from '@/shared/types'
import { AppButton, CodeSnippet, EventNote, SegmentedControl } from '@/shared/ui'
import { useMqttStatus } from '../../lib'
import BrokerNote from '../broker-note.vue'
import MqttTabs from '../mqtt-tabs.vue'
import { composeOf, LANGUAGES, sampleOf, type Language } from './samples'

// How to connect an app: to Buggregator as the broker, or through it to another
// one. The server says which of the two it is now.
usePaneTitle('Connect an MQTT app | Buggregator')

const setup = useSetupValues()
const { status, error, isUnsupported, read, put } = useMqttStatus()
useMqttLive({ clients: read, status: put, changed: read, project: () => undefined })

const upstream = computed(() => status.value?.upstream)
const isUp = computed(() => !!status.value?.listening && upstream.value?.state === 'answers')
// A connection says that something listens there; an app that was let in says it is a broker.
const answers = computed(() => (status.value?.online ? 'Your broker answers' : 'Something answers'))

// Buggregator passes all on to another broker, or was meant to; else it is the broker itself.
const isInFront = computed(
  () => status.value?.way === 'proxy' || status.value?.why_not === 'bad_upstream'
)
const port = computed(() => (status.value ? portToUse(status.value) : 1883))
const login = computed(() => !isInFront.value && !!status.value?.password)

const otherBroker = computed(() => {
  const address =
    status.value?.why_not === 'upstream_is_buggregator' ? null : upstream.value?.address
  // Seen from a container, this machine has another name.
  return (address ?? 'mosquitto:1883').replace(
    /^(127\.0\.0\.1|localhost)(?=:)/,
    'host.docker.internal'
  )
})
const inFront = computed(() => composeOf({ port: port.value, upstream: otherBroker.value }))
const builtIn = computed(() => composeOf({ port: port.value, login: login.value }))

const language = ref<Language>('php')
const sample = computed(() =>
  sampleOf(language.value, { host: setup.values.value.host, port: port.value, login: login.value })
)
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
        <p
          v-if="status"
          class="mqtt-connect__dim"
          data-test="mqtt-way"
        >
          <template v-if="isInFront">
            Buggregator stands in front of your broker. Give the app the address of Buggregator in
            place of the broker's. Nothing else changes in its code: Buggregator passes everything
            on to your broker and keeps a copy.
          </template>
          <template v-else>
            Buggregator is an MQTT broker itself, you need no other. Give the app its address, and
            every message shows up here.
          </template>
        </p>
      </header>

      <EventNote
        v-if="isUnsupported"
        tone="warn"
        data-test="mqtt-unsupported"
      >
        <b>This server does not show MQTT.</b>
        <p>
          It came with a newer Buggregator server, or the module mqtt is switched off. Update the
          server, or switch the module on and restart.
        </p>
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

      <EventNote
        v-if="status?.way === 'broker' && status.listening"
        tone="info"
        icon="check"
        data-test="mqtt-built-in"
      >
        <b>Buggregator is the broker, on port <code>{{ port }}</code>.</b>
        <p v-if="status.password">
          Apps sign in with the login of this server, set in <code>MQTT_USERNAME</code> and
          <code>MQTT_PASSWORD</code>. Put it in place of <code>app</code> and
          <code>secret</code> below.
        </p>
        <p v-else>
          It asks for no login: whoever can reach this port can send messages and read them.
          <code>MQTT_USERNAME</code> and <code>MQTT_PASSWORD</code> set one.
        </p>
      </EventNote>

      <template v-if="status">
        <CodeSnippet
          :code="isInFront ? inFront : builtIn"
          title="docker-compose.yml"
          language="yaml"
        />
        <p
          v-if="isInFront"
          class="mqtt-connect__dim"
        >
          <code>MQTT_UPSTREAM</code> is the address of your broker as Buggregator sees it. In Docker
          <code>127.0.0.1</code> is the container itself: for a broker on your machine write
          <code>host.docker.internal</code>. Without <code>MQTT_UPSTREAM</code> Buggregator is the
          broker itself.
        </p>
        <p
          v-else
          class="mqtt-connect__dim"
        >
          For an app in the same <code>docker-compose.yml</code> the address is
          <code>buggregator:{{ port }}</code>.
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
          v-if="status.listening"
          class="mqtt-connect__wait"
          role="status"
        >
          <template v-if="status.clients">
            {{
              status.online
                ? `${countOf(status.online, 'client')} connected.`
                : 'Nobody is connected now.'
            }}
            <RouterLink :to="{ name: RouteName.MqttConnections }">
              Open {{ status.online ? 'them' : 'those who were' }}
            </RouterLink>
          </template>
          <template v-else>
            Waiting for the first client. This page sees it by itself.
          </template>
        </p>

        <section
          v-if="!isInFront"
          class="mqtt-connect__stack"
          data-test="mqtt-second-way"
        >
          <div>
            <h3 class="mqtt-connect__subtitle">
              You have a broker already?
            </h3>
            <p class="mqtt-connect__dim">
              Put Buggregator in front of it. It then passes everything on to your broker and keeps
              a copy, and every app signs in there with its own login. <code>MQTT_UPSTREAM</code> is
              the address of your broker as Buggregator sees it: for one on your machine, outside
              Docker, write <code>host.docker.internal</code>.
            </p>
          </div>
          <CodeSnippet
            :code="inFront"
            title="docker-compose.yml"
            language="yaml"
          />
        </section>
      </template>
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

.mqtt-connect__subtitle {
  margin-top: 12px;
  font-size: 15px;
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
