import { computed, onScopeDispose, ref, watch, type Ref } from 'vue'
import type { XdebugCommand, XdebugSession } from '../types'
import { XdebugApiError, type XdebugRequests } from './use-xdebug-requests'

export const COMMAND_LABEL: Record<XdebugCommand, string> = {
  run: 'Continue',
  'step-over': 'Step over',
  'step-into': 'Step into',
  'step-out': 'Step out',
  detach: 'Release',
  stop: 'Stop'
}

const ENDED = ['stopping', 'stopped', 'detached']

const failureText = (command: XdebugCommand, e: unknown) => {
  const what = `${COMMAND_LABEL[command]} failed`
  if (e instanceof XdebugApiError && e.code === 'ide_attached') return `${what}: an IDE drives this session. Step in your IDE.`
  if (e instanceof XdebugApiError && e.code === 'not_paused') {
    return ENDED.includes(e.state ?? '')
      ? `${what}: the script already ended (Xdebug closed the connection).`
      : `${what}: the script is not paused.`
  }
  return `${what}: ${e instanceof Error ? e.message : String(e)}`
}

// m:ss until the deadline, never below zero. Rounded: up, a server clock a
// moment ahead would add a second to the limit.
const countdown = (deadline: string, now: number) => {
  const left = Math.max(0, Math.round((Date.parse(deadline) - now) / 1000))
  return `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`
}

// After a reply, how long a command stays pending if no status event comes.
export const PENDING_FALLBACK_MS = 5000

// Controls of the selected session when Buggregator drives it (no IDE):
// continue, steps, stop and release. One command at a time. The session's
// state comes only from `session.status`: the HTTP reply (state `running`) can
// arrive after the event of the next pause, so it is not applied. A command
// stays pending until the state leaves `break`, it fails, or the fallback ends.
// `now` ticks the idle countdown.
export const useXdebugControl = (
  api: Pick<XdebugRequests, 'control'>,
  session: Ref<XdebugSession | null>,
  now: Ref<number>
) => {
  const pending = ref<XdebugCommand | null>(null)
  // The last command sent from here, kept after it settles (banner text).
  const lastCommand = ref<XdebugCommand | null>(null)
  // The session `lastCommand` went to: a step from another tab names no command.
  const lastCommandFor = ref<string | null>(null)
  const error = ref('')
  let fallback: ReturnType<typeof setTimeout> | undefined

  const settle = () => {
    clearTimeout(fallback)
    pending.value = null
  }

  const drivenHere = computed(() => session.value?.driver === 'here')
  const drivenByIde = computed(() => session.value?.driver === 'ide')
  const canControl = computed(() => drivenHere.value && session.value?.state === 'break' && !pending.value)

  const send = async (command: XdebugCommand) => {
    const s = session.value
    if (!s || !canControl.value) return
    pending.value = command
    lastCommand.value = command
    lastCommandFor.value = s.id
    error.value = ''
    try {
      await api.control(s.id, command)
      if (pending.value === command) {
        clearTimeout(fallback)
        fallback = setTimeout(settle, PENDING_FALLBACK_MS)
      }
    } catch (e) {
      if (session.value?.id === s.id) error.value = failureText(command, e)
      settle()
    }
  }

  const dismissError = () => {
    error.value = ''
  }

  watch(() => session.value?.id, () => {
    dismissError()
    settle()
  })
  watch(() => session.value?.state, (state, before) => {
    // Resumed without a command from here: another tab, an agent or the IDE stepped.
    if (before === 'break' && state !== 'break' && !pending.value) lastCommandFor.value = null
    if (state !== 'break') settle()
    // A new pause: a refusal from the last one is old news.
    else if (before && before !== 'break') dismissError()
  })
  onScopeDispose(() => clearTimeout(fallback))

  const idleLeft = computed(() => {
    const deadline = session.value?.idle_deadline
    // A new deadline comes between two ticks: `now` is then up to a second old.
    return deadline ? countdown(deadline, Math.max(now.value, Date.now())) : ''
  })

  const lastBy = computed(() => {
    const s = session.value
    // `ui` is any browser tab, not only this one.
    if (s?.last_continuation_by === 'ui') {
      return lastCommand.value && lastCommandFor.value === s.id ? COMMAND_LABEL[lastCommand.value].toLowerCase() : 'the UI'
    }
    if (s?.last_continuation_by === 'agent') return s.last_continuation_agent ? `agent ${s.last_continuation_agent}` : 'an agent'
    return ''
  })

  return { pending, lastCommand, error, drivenHere, drivenByIde, canControl, send, dismissError, idleLeft, lastBy }
}

export type XdebugControl = ReturnType<typeof useXdebugControl>
