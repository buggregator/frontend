<script lang="ts" setup>
import { nextTick, ref, watch } from 'vue'
import { AppButton, IconSvg, type IconName } from '@/shared/ui'
import { COMMAND_LABEL } from '../../lib/use-xdebug-control'
import type { XdebugCommand } from '../../types'

// The row above the code when Buggregator drives the session (#4526 §3).
// Buttons are `aria-disabled`, not `disabled`, while the script runs: a step
// pressed from the keyboard keeps focus on its button for the next one. The
// reason is always written on the right side, not only in a tooltip.
const props = defineProps<{
  canControl: boolean
  pending: XdebugCommand | null
  drivenByIde: boolean
  running: boolean
  agentDriving: boolean
  idleLeft: string
  // «You» or «agent <name>»: who sent the last continuation.
  lastBy: string
}>()
const emit = defineEmits<{ command: [command: XdebugCommand] }>()

const steps: { command: XdebugCommand; icon: IconName }[] = [
  { command: 'step-over', icon: 'step-over' },
  { command: 'step-into', icon: 'step-into' },
  { command: 'step-out', icon: 'step-out' }
]

const confirming = ref(false)
const stopButton = ref<InstanceType<typeof AppButton> | null>(null)
const cancelButton = ref<InstanceType<typeof AppButton> | null>(null)

const openConfirm = async () => {
  if (!props.canControl) return
  confirming.value = true
  await nextTick()
  cancelButton.value?.focus()
}

const closeConfirm = async (command?: XdebugCommand) => {
  confirming.value = false
  if (command) emit('command', command)
  await nextTick()
  stopButton.value?.focus()
}

// The script moved on (agent, idle guard, another tab): a confirm opened for
// that pause must not stop a later one.
watch(() => props.canControl, (can) => {
  if (!can) confirming.value = false
})

const send = (command: XdebugCommand) => {
  if (props.canControl) emit('command', command)
}
</script>

<template>
  <div
    class="xdebug-ctl"
    @keydown.esc="confirming && closeConfirm()"
  >
    <div
      class="xdebug-ctl__bar"
      role="toolbar"
      aria-label="Debugger controls"
    >
      <template v-if="!drivenByIde">
        <AppButton
          variant="primary"
          icon="play"
          :aria-disabled="!canControl"
          aria-label="Continue"
          title="Continue to the next breakpoint"
          @click="send('run')"
        >
          <span class="xdebug-ctl__label">Continue</span>
        </AppButton>
        <AppButton
          v-for="s in steps"
          :key="s.command"
          :icon="s.icon"
          icon-only
          :aria-disabled="!canControl"
          :label="COMMAND_LABEL[s.command]"
          @click="send(s.command)"
        />
        <span
          class="xdebug-ctl__sep"
          aria-hidden="true"
        />
        <AppButton
          variant="quiet"
          icon="external"
          :aria-disabled="!canControl"
          aria-label="Release"
          title="Let the script run to the end without stopping again"
          @click="send('detach')"
        >
          <span class="xdebug-ctl__label">Release</span>
        </AppButton>
        <AppButton
          ref="stopButton"
          variant="danger"
          icon="stop"
          :aria-disabled="!canControl"
          aria-label="Stop"
          title="Stop the request"
          :aria-expanded="confirming"
          aria-haspopup="dialog"
          @click="openConfirm"
        >
          <span class="xdebug-ctl__label">Stop</span>
        </AppButton>
      </template>

      <span class="xdebug-ctl__who">
        <span
          v-if="drivenByIde"
          class="xdebug-ctl__chip xdebug-ctl__chip--ide"
          title="An IDE is attached to this session. Two drivers would disagree, so stepping stays in the IDE."
        ><IconSvg
          name="lock"
          size="xs"
        /><span class="xdebug-ctl__long">Driven by your IDE</span><span class="xdebug-ctl__short">IDE drives</span></span>
        <span
          v-else-if="agentDriving"
          class="xdebug-ctl__chip xdebug-ctl__chip--agent"
        ><IconSvg
          name="agent"
          size="xs"
        />Agent is driving</span>
        <span
          v-else-if="running || pending"
          class="xdebug-ctl__running"
          role="status"
        ><span
          class="xdebug-ctl__spin"
          aria-hidden="true"
        />Running…</span>
        <span
          v-if="lastBy && !drivenByIde && !running && !pending"
          class="xdebug-ctl__last"
        >Last step: {{ lastBy }}</span>
        <span
          v-if="idleLeft && !drivenByIde && !agentDriving && !running && !pending"
          class="xdebug-ctl__idle"
          title="A paused script holds a PHP worker, the session file and any open transaction. Buggregator releases it after this long without a command."
        ><IconSvg
          name="clock"
          size="xs"
        /><span class="xdebug-ctl__idle-label">auto-release in</span>{{ idleLeft }}</span>
      </span>
    </div>

    <div
      v-if="confirming"
      class="xdebug-ctl__confirm"
      role="alertdialog"
      aria-modal="false"
      aria-labelledby="xdebug-stop-title"
      aria-describedby="xdebug-stop-text"
    >
      <h4 id="xdebug-stop-title">
        Stop this request?
      </h4>
      <p id="xdebug-stop-text">
        The script ends here: an open transaction rolls back, a file may stay half written, and the client gets no full
        response. To let the script finish without pausing again, use Release.
      </p>
      <div class="xdebug-ctl__acts">
        <AppButton
          ref="cancelButton"
          variant="quiet"
          size="form"
          @click="closeConfirm()"
        >
          Cancel
        </AppButton>
        <AppButton
          size="form"
          @click="closeConfirm('detach')"
        >
          Release instead
        </AppButton>
        <AppButton
          variant="danger-fill"
          size="form"
          @click="closeConfirm('stop')"
        >
          Stop request
        </AppButton>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.xdebug-ctl {
  container-type: inline-size;
  // Over the code: the question of «Stop» opens onto it.
  @apply relative z-[3] flex-none;

  @media (max-width: 767px) {
    @apply sticky top-0;
  }
}

.xdebug-ctl__bar {
  @apply flex flex-wrap items-center gap-1 min-h-[40px] px-2 min-w-0;

  border-bottom: 1px solid var(--edge);
  background: var(--page);

  // Where the bar itself is narrow the state goes under the buttons.
  @media (max-width: 767px) {
    @apply min-h-[52px] gap-1.5 py-1;
  }
}

// Labels show from 1180 px; below, the buttons are icon-only with aria-labels.
.xdebug-ctl__label {
  @media (max-width: 1179px) {
    @apply sr-only;
  }
}

.xdebug-ctl__sep {
  @apply w-px h-[18px] mx-1.5 flex-none bg-gray-200 dark:bg-gray-700;

  @media (max-width: 767px) {
    @apply hidden;
  }
}

.xdebug-ctl__who {
  @apply ml-auto inline-flex items-center min-w-0 text-2xs font-semibold text-gray-600 dark:text-gray-300;

  .icon-svg {
    @apply w-3 h-3;
  }

  // A row of its own, there also while it is empty: the code under the bar
  // must not jump at every step.
  @container (max-width: 479px) {
    @apply h-[26px] basis-full justify-end;
  }
}

.xdebug-ctl__chip {
  @apply inline-flex items-center gap-1.5 h-[26px] px-2.5 rounded-full whitespace-nowrap;
}

.xdebug-ctl__chip--ide {
  @apply border border-dashed border-gray-300 text-gray-700 dark:border-gray-600 dark:text-gray-200;
}

.xdebug-ctl__chip--agent {
  @apply bg-violet-100 text-violet-800 dark:bg-violet-500/15 dark:text-violet-300;
}

.xdebug-ctl__short {
  @apply hidden;
}

.xdebug-ctl__long {
  @media (max-width: 767px) {
    @apply hidden;
  }
}

.xdebug-ctl__chip--ide .xdebug-ctl__short {
  @media (max-width: 767px) {
    @apply inline;
  }
}

.xdebug-ctl__idle {
  @apply inline-flex items-center gap-1 font-normal whitespace-nowrap text-gray-600 dark:text-gray-300;

  // Below 1440 only the clock and m:ss show; the words stay for screen readers.
  .xdebug-ctl__idle-label {
    @apply mr-0.5;

    @media (max-width: 1439px) {
      @apply sr-only;
    }
  }
}

.xdebug-ctl__last {
  @apply mr-2.5 font-normal whitespace-nowrap truncate;

  @media (max-width: 1179px) {
    @apply hidden;
  }
}

.xdebug-ctl__running {
  @apply inline-flex items-center gap-1.5 whitespace-nowrap;
}

.xdebug-ctl__spin {
  @apply inline-block w-2.5 h-2.5 rounded-full border-[1.5px] border-green-700 border-r-transparent animate-spin;
  @apply dark:border-green-400 dark:border-r-transparent motion-reduce:animate-none;
}

.xdebug-ctl__confirm {
  @apply absolute z-30 top-full left-2 mt-1 w-[340px] max-w-[calc(100cqw-16px)] p-3.5 rounded-lg border shadow-xl text-xs;

  // Below `sm`: the content column's full width, 8 px from each edge
  // (the app sidebar stays at the left of the screen).
  @media (max-width: 639px) {
    @apply left-2 right-2 w-auto max-w-none;
  }
  @apply border-gray-200 bg-white text-gray-700 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200;

  h4 {
    @apply mb-1.5 text-sm font-semibold text-gray-900 dark:text-white;
  }

  p {
    @apply mb-2.5 leading-normal;
  }
}

.xdebug-ctl__acts {
  @apply flex flex-wrap justify-end gap-1.5;

  // Phones: stacked, «Stop request» last.
  @media (max-width: 639px) {
    @apply flex-col items-stretch;
  }
}
</style>
