<script lang="ts" setup>
import { computed, ref, useId, watch } from 'vue'
import { copyTextToClipboard } from '@/shared/lib/clipboard'
import { AppButton, EventNote, IconSvg } from '@/shared/ui'
import { reasonParts } from '../../lib/reason-text'
import { renderReleaseNotes } from '../../lib/release-notes'
import { toUpdateView } from '../../lib/update-view'
import type { UpdateStatus } from '../../types'
import { UpdateCommands } from '../update-commands'
import { UpdateSteps } from '../update-steps'

// Settings › Updates: the server version and everything about
// updating it. Shows what the status says; the page passes the actions on.
type Props = {
  status: UpdateStatus
  // The server version this tab loaded with.
  loadedVersion: string
  checking?: boolean
  checkMessage?: string
  starting?: boolean
  actionError?: string
  restartGaveUp?: boolean
  // For «2 h ago» and the check countdown; the page ticks it.
  now?: number
  // The server version from /api/settings, for a status without one.
  fallbackVersion?: string
  // Until then (ms) the server refuses another check.
  checkAvailableAt?: number
}

const props = withDefaults(defineProps<Props>(), {
  checking: false,
  checkMessage: '',
  starting: false,
  actionError: '',
  restartGaveUp: false,
  now: () => Date.now(),
  fallbackVersion: '',
  checkAvailableAt: 0
})

const emit = defineEmits<{
  check: []
  start: [version: string]
  reload: []
}>()

const view = computed(() =>
  toUpdateView({
    status: props.status,
    loadedVersion: props.loadedVersion,
    checking: props.checking,
    now: props.now,
    fallbackVersion: props.fallbackVersion
  })
)

const offReason = computed(() => reasonParts(view.value.offReason))
const manualText = computed(() => reasonParts(view.value.manual?.text))

// Seconds until the server takes another check; 0 = now.
const checkWait = computed(() =>
  Math.max(0, Math.ceil((props.checkAvailableAt - props.now) / 1000))
)

const requestCheck = () => {
  if (checkWait.value === 0) emit('check')
}

const notesHtml = computed(() => renderReleaseNotes(props.status.notes))

// «What's new» stays folded until asked for; a new title folds it again.
const notesOpen = ref(false)
const notesId = useId()
watch(
  () => view.value.notesTitle,
  () => {
    notesOpen.value = false
  }
)

const logCopied = ref(false)
watch(
  () => props.status.state.log,
  () => {
    logCopied.value = false
  }
)

const copyLog = async () => {
  try {
    await copyTextToClipboard(view.value.log)
    logCopied.value = true
  } catch (e) {
    console.error('Copy failed', e)
  }
}

const offReasonId = `upd-off-${Math.random().toString(36).slice(2, 8)}`

const hasMiddle = computed(() => {
  const v = view.value
  return !!(
    props.actionError ||
    v.memoryWarning ||
    v.hint ||
    v.manual ||
    v.offReason ||
    v.progress ||
    v.failure ||
    v.rollback ||
    v.kind === 'restart_required' ||
    v.kind === 'done'
  )
})
</script>

<template>
  <div
    class="upd"
    data-test="update-panel"
  >
    <div class="upd__top">
      <div class="upd__head">
        <p
          class="upd__title"
          :class="`upd__title--${view.badge.tone}`"
          role="status"
          data-test="update-badge"
        >
          <span
            v-if="view.badge.icon === 'spinner'"
            class="upd__spinner"
            aria-hidden="true"
          />
          <IconSvg
            v-else
            :name="view.badge.icon"
            size="sm"
            class="upd__title-icon"
          />
          {{ view.badge.text }}
        </p>
        <p class="upd__meta">
          <span>This server runs <span
            class="upd__version"
            data-test="update-version"
          >{{ view.version }}</span>.</span>
          <span v-if="view.meta">{{ view.meta }}.</span>
          <template v-if="view.canCheck">
            <span
              v-if="checking"
              data-test="update-checking"
            >Checking…</span>
            <button
              v-else
              type="button"
              class="upd__link-btn"
              :class="{ 'upd__link-btn--waiting': checkWait > 0 }"
              :aria-disabled="checkWait > 0 ? 'true' : undefined"
              data-test="update-check"
              @click="requestCheck"
            >
              {{ checkWait > 0 ? `Check now (${checkWait} s)` : 'Check now' }}
            </button>
          </template>
        </p>
        <p
          v-if="checkMessage"
          class="upd__check-message"
          role="status"
          data-test="update-check-message"
        >
          {{ checkMessage }}
        </p>
      </div>

      <div
        class="upd__actions"
        :class="{ 'upd__actions--manual': view.manual }"
        data-test="update-actions"
      >
        <template
          v-for="action in view.actions"
          :key="action.kind"
        >
          <AppButton
            v-if="action.kind === 'release-notes'"
            size="form"
            :href="action.href"
            target="_blank"
            rel="noopener noreferrer"
          >
            Release notes<span class="sr-only"> (opens in a new tab)</span>
            <IconSvg
              name="external"
              size="md"
            />
          </AppButton>
          <AppButton
            v-else-if="action.kind === 'update'"
            size="form"
            :variant="action.danger ? 'danger-fill' : 'primary'"
            data-test="update-start"
            :disabled="starting"
            :busy="starting"
            @click="emit('start', action.version)"
          >
            {{ action.label }}
          </AppButton>
          <AppButton
            v-else-if="action.kind === 'locked'"
            variant="primary"
            size="form"
            icon="lock"
            aria-disabled="true"
            title="Updating from here is off"
            :aria-describedby="offReasonId"
            data-test="update-locked"
          >
            {{ action.label }}
          </AppButton>
          <AppButton
            v-else-if="action.kind === 'retry'"
            size="form"
            icon="refresh"
            :variant="action.danger ? 'danger-fill' : 'primary'"
            data-test="update-retry"
            :disabled="starting"
            @click="emit('start', action.version)"
          >
            Try again
          </AppButton>
          <AppButton
            v-else-if="action.kind === 'copy-log'"
            size="form"
            :icon="logCopied ? 'check' : 'copy'"
            data-test="update-copy-log"
            @click="copyLog"
          >
            {{ logCopied ? 'Log copied' : 'Copy log' }}
          </AppButton>
          <AppButton
            v-else-if="action.kind === 'report'"
            variant="primary"
            size="form"
            :href="action.href"
            target="_blank"
            rel="noopener noreferrer"
          >
            Report the problem<span class="sr-only"> (opens in a new tab)</span>
            <IconSvg
              name="external"
              size="md"
            />
          </AppButton>
        </template>
      </div>
      <span
        class="sr-only"
        aria-live="polite"
      >{{ logCopied ? 'Log copied' : '' }}</span>
    </div>

    <div
      v-if="hasMiddle"
      class="upd__mid"
    >
      <EventNote
        v-if="actionError"
        tone="err"
        icon="alert"
        role="alert"
        data-test="update-action-error"
      >
        <span>{{ actionError }}</span>
      </EventNote>

      <EventNote
        v-if="view.memoryWarning"
        tone="err"
        icon="alert"
        data-test="update-memory-warning"
      >
        <span><b>Updating deletes all events.</b> The database is in memory (<code>:memory:</code>) and
          the update restarts the server. Use a database file to keep events across updates.</span>
      </EventNote>

      <p
        v-if="view.hint"
        class="upd__hint"
      >
        {{ view.hint }}
      </p>

      <div
        v-if="view.manual"
        class="upd__manual"
      >
        <p
          class="upd__text"
          data-test="update-manual-text"
        >
          <template
            v-for="(part, index) in manualText"
            :key="index"
          >
            <code v-if="part.code">{{ part.text }}</code><template v-else>
              {{ part.text }}
            </template>
          </template>
        </p>
        <UpdateCommands
          v-if="view.manual.commands.length"
          :commands="view.manual.commands"
        />
        <a
          v-if="status.url"
          class="upd__manual-notes"
          :href="status.url"
          target="_blank"
          rel="noopener noreferrer"
          data-test="update-manual-notes"
        >Release notes<span class="sr-only"> (opens in a new tab)</span></a>
      </div>

      <EventNote
        v-if="view.offReason"
        :id="offReasonId"
        tone="info"
        icon="lock"
        data-test="update-off-reason"
      >
        <span><template
          v-for="(part, index) in offReason"
          :key="index"
        ><code v-if="part.code">{{ part.text }}</code><template v-else>{{ part.text }}</template></template></span>
      </EventNote>

      <div
        v-if="view.progress"
        class="upd__progress"
      >
        <div>
          <div class="upd__line">
            {{ view.progress.line }}
          </div>
          <div
            class="upd__bar"
            :class="{ 'upd__bar--indeterminate': view.progress.percent === null }"
            role="progressbar"
            aria-label="Update progress"
            :aria-valuemin="view.progress.percent === null ? undefined : 0"
            :aria-valuemax="view.progress.percent === null ? undefined : 100"
            :aria-valuenow="view.progress.percent ?? undefined"
          >
            <i :style="{ width: `${view.progress.percent ?? 30}%` }" />
          </div>

          <EventNote
            v-if="restartGaveUp"
            tone="err"
            icon="alert"
            role="alert"
            data-test="update-gave-up"
          >
            <span class="upd__callout-body">
              <span><b>The server has not answered for 90 seconds.</b> Check the window or the log
                where Buggregator runs; if it stopped, start it again. Then reload this page.</span>
              <AppButton
                size="form"
                icon="refresh"
                @click="emit('reload')"
              >
                Reload
              </AppButton>
            </span>
          </EventNote>
          <EventNote
            v-else-if="view.progress.restarting"
            tone="info"
            icon="plug"
          >
            <span>The server is away for a few seconds; events sent now are not received. This page
              reloads by itself when {{ view.target }} answers.</span>
          </EventNote>
          <p
            v-else
            class="upd__hint"
          >
            You can leave this page; the update goes on in the server.
          </p>
        </div>
        <UpdateSteps :steps="view.steps" />
      </div>

      <div
        v-if="view.failure"
        class="upd__progress"
      >
        <EventNote
          tone="err"
          icon="error"
          role="alert"
          data-test="update-failure"
        >
          <span><b>{{ view.failure.step || 'The update' }} failed.</b>
            <template v-if="view.failure.error">
              Error: <code>{{ view.failure.error }}</code>.</template>
            Nothing was changed; {{ view.failure.previous }} keeps running.</span>
        </EventNote>
        <UpdateSteps :steps="view.steps" />
      </div>

      <div
        v-if="view.rollback"
        class="upd__progress"
      >
        <EventNote
          tone="warn"
          icon="undo"
          role="alert"
          data-test="update-rollback"
        >
          <span><b>{{ view.rollback.target }} did not start, {{ view.rollback.previous }} is back.</b>
            <template v-if="view.rollback.error">
              Error: <code>{{ view.rollback.error }}</code>.</template>
            {{
              status.memory_db
                ? 'The restarts deleted all events: the database is in memory.'
                : 'Your events are kept.'
            }}
            «Copy log» copies what {{ view.rollback.target }} printed, for a report.</span>
        </EventNote>
        <UpdateSteps :steps="view.steps" />
      </div>

      <EventNote
        v-if="view.kind === 'restart_required'"
        tone="warn"
        icon="terminal"
        role="status"
        data-test="update-restart-required"
      >
        <div>
          <b>{{ view.target }} is installed — restart it yourself.</b>
          Buggregator runs in a console window, so it cannot restart itself.
          {{ view.previous }} runs until then.
          <template v-if="status.memory_db">
            Restarting deletes all events: the database is in memory.
          </template>
          <ol class="upd__how">
            <li>Press <kbd>Ctrl</kbd>+<kbd>C</kbd> in the window where Buggregator runs.</li>
            <li>Start it again the same way.</li>
          </ol>
        </div>
      </EventNote>

      <p
        v-if="view.kind === 'done'"
        class="upd__hint"
        role="status"
        data-test="update-done"
      >
        <b>Updated to {{ view.version }}.</b> {{ view.previous }} is kept as a backup until the next
        update.
        {{ status.memory_db ? 'The restart deleted all events: the database is in memory.' : '' }}
      </p>
    </div>

    <section
      v-if="view.notesTitle"
      class="upd__notes"
      data-test="update-notes"
      :aria-label="view.notesTitle"
    >
      <h3 class="upd__notes-title">
        <button
          type="button"
          class="upd__notes-toggle"
          :aria-expanded="notesOpen"
          :aria-controls="notesId"
          @click="notesOpen = !notesOpen"
        >
          <IconSvg
            class="upd__notes-chevron"
            :class="{ 'upd__notes-chevron--open': notesOpen }"
            name="chevron-down"
          />
          {{ view.notesTitle }}
        </button>
      </h3>
      <div
        v-if="notesOpen"
        :id="notesId"
        class="upd__notes-content"
        data-test="update-notes-body"
      >
        <!-- Built from escaped text by renderReleaseNotes: no markup of the release body survives. -->
        <!-- eslint-disable vue/no-v-html -->
        <div
          v-if="notesHtml"
          class="upd__notes-body"
          v-html="notesHtml"
        />
        <!-- eslint-enable vue/no-v-html -->
        <p
          v-if="status.url"
          class="upd__notes-link"
        >
          <a
            :href="status.url"
            target="_blank"
            rel="noopener noreferrer"
          >Full release notes on GitHub<span class="sr-only"> (opens in a new tab)</span></a>
        </p>
      </div>
    </section>
  </div>
</template>

<style lang="scss" scoped>
// The card around it is the section of Settings.
.upd {
  color: var(--text);
  font-size: 13px;
  line-height: 1.5;
}

.upd__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 2px 14px 14px;

  @media (max-width: 767px) {
    flex-direction: column;
    align-items: stretch;
  }
}

.upd__head {
  min-width: 0;
}

.upd__title {
  display: flex;
  align-items: center;
  gap: 7px;
  font-weight: 600;
  overflow-wrap: anywhere;
}

.upd__title-icon {
  flex: none;
}

.upd__title--ok .upd__title-icon {
  color: var(--ok);
}

.upd__title--new .upd__title-icon,
.upd__title--new .upd__spinner {
  color: var(--link);
}

.upd__title--warn .upd__title-icon {
  color: var(--warn);
}

.upd__title--muted .upd__title-icon {
  color: var(--text-3);
}

.upd__title--bad {
  color: var(--err);
}

.upd__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 0 5px;
  margin-top: 2px;
  color: var(--text-2);
}

.upd__version {
  @apply font-mono;

  font-size: 12.5px;
}

.upd__link-btn {
  border-radius: 3px;
  color: var(--link);

  &:hover {
    text-decoration: underline;
  }

  // 44 px touch target on phones without moving the text.
  @media (max-width: 639px) {
    padding: 13px 6px;
    margin: -13px -6px;
  }
}

.upd__link-btn--waiting,
.upd__link-btn--waiting:hover {
  color: var(--text-3);
  text-decoration: none;
  cursor: not-allowed;
}

.upd__check-message {
  margin-top: 2px;
  color: var(--warn);
}

.upd__actions {
  display: flex;
  flex: none;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;

  // Never narrower than its words: the row wraps instead.
  @media (max-width: 767px) {
    & > .app-button {
      flex: 1 0 auto;
    }
  }

  &:empty {
    display: none;
  }
}

// Phones, manual mode: the commands come first, the notes link after them.
.upd__actions--manual {
  @media (max-width: 639px) {
    display: none;
  }
}

.upd__manual-notes {
  display: none;
  color: var(--link);

  @media (max-width: 639px) {
    display: inline-block;
    padding: 12px 0;
  }
}

.upd__mid,
.upd__progress {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.upd__mid {
  padding: 0 14px 14px;
}

.upd__hint {
  color: var(--text-2);

  b {
    color: var(--text);
    font-weight: 600;
  }
}

.upd__text {
  margin-bottom: 10px;
}

.upd__text code,
.upd kbd {
  @apply font-mono;

  padding: 0 4px;
  border-radius: 4px;
  background: var(--field);
  font-size: 12px;
  overflow-wrap: anywhere;
}

.upd__bar + * {
  margin-top: 12px;
}

.upd__callout-body {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
}

.upd__how {
  margin-top: 6px;
  padding-left: 20px;
  list-style: decimal;
}

.upd__line {
  margin-bottom: 8px;
  font-weight: 500;
}

.upd__bar {
  height: 8px;
  border-radius: 4px;
  overflow: hidden;
  background: var(--field);

  i {
    display: block;
    height: 100%;
    border-radius: 4px;
    background: var(--focus);
    transition: width 0.3s;
  }
}

.upd__bar--indeterminate i {
  animation: upd-indeterminate 1.4s ease-in-out infinite alternate;
}

.upd__spinner {
  flex: none;
  width: 14px;
  height: 14px;
  border: 2px solid currentColor;
  border-top-color: transparent;
  border-radius: 50%;
  animation: upd-spin 0.9s linear infinite;
}

.upd__notes {
  padding: 10px 14px 12px;
  border-top: 1px solid var(--edge);
}

.upd__notes-title {
  font-size: 13px;
  font-weight: 500;
}

.upd__notes-toggle {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  border-radius: 4px;
  color: var(--link);
  font-weight: 500;
  text-align: left;

  // Phones: a 44 px tap area.
  @media (max-width: 639px) {
    padding: 12px 0;
    margin: -12px 0;
  }
}

.upd__notes-chevron {
  flex: none;
  width: 14px;
  height: 14px;
  transform: rotate(-90deg);
  transition: transform 0.15s ease;
}

.upd__notes-chevron--open {
  transform: none;
}

.upd__notes-content {
  margin-top: 8px;
}

.upd__notes-body {
  color: var(--text-2);

  :deep(h4) {
    margin: 10px 0 3px;
    color: var(--text);
    font-size: 12.5px;
    font-weight: 600;
  }

  :deep(h4:first-child) {
    margin-top: 0;
  }

  :deep(ul) {
    padding-left: 18px;
    list-style: disc;
  }

  :deep(li) {
    margin: 2px 0;
  }

  :deep(li)::marker {
    color: var(--text-3);
  }

  :deep(p) {
    margin: 6px 0;
  }

  :deep(b) {
    color: var(--text);
    font-weight: 500;
  }

  :deep(code) {
    @apply font-mono;

    font-size: 12px;
  }

  :deep(a) {
    color: var(--link);
    text-decoration: underline;
  }
}

.upd__notes-link {
  margin-top: 10px;

  a {
    color: var(--link);

    &:hover {
      text-decoration: underline;
    }

    // Phones: a 44 px tap area around the one-line link.
    @media (max-width: 639px) {
      display: inline-block;
      padding: 12px 0;
      margin: -12px 0;
    }
  }
}

.upd__link-btn,
.upd__notes-toggle,
.upd a {
  &:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: 2px;
  }
}

@keyframes upd-spin {
  to {
    transform: rotate(360deg);
  }
}

@keyframes upd-indeterminate {
  to {
    transform: translateX(234%);
  }
}

@media (prefers-reduced-motion: reduce) {
  .upd__spinner,
  .upd__bar--indeterminate i {
    animation: none;
  }

  .upd__bar i {
    transition: none;
  }
}
</style>
