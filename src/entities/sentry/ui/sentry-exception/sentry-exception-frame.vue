<script lang="ts" setup>
import { computed, ref, reactive, useId } from 'vue'
import { useIdeLink } from '@/shared/lib/helpers/use-ide-link'
import { languageOfFile } from '@/shared/lib/highlight'
import { CodeLines, EditorLink, IconSvg } from '@/shared/ui'
import type { SentryFrame } from '../../types'
import { findVars, formatVarValue } from './frame-vars'

type Props = {
  frame: SentryFrame
  isOpen: boolean
}

const props = defineProps<Props>()
const isFrameOpen = ref(props.isOpen)
const { buildLink } = useIdeLink()

// sentry-go sends only `abs_path`; most SDKs send `filename` (#7098).
const framePath = computed(() => props.frame.filename || props.frame.abs_path || '')

const ideLink = computed(() => buildLink(framePath.value || 'unknown', props.frame.lineno))

// Sentry's node/RewriteFrames integration normalizes server paths to the
// `app://` scheme with an empty authority, which renders as a confusing
// "app:///+page.server.js". Show the clean app-relative path instead. URLs and
// node: builtins are left as-is.
const displayFilename = computed(() => {
  const f = framePath.value
  if (!f) return 'unknown'
  const appScheme = f.match(/^app:\/\/+(.*)$/)
  if (appScheme) return appScheme[1]
  return f
})

const hasBody = computed(() => {
  const f = props.frame
  return Boolean(
    f.context_line ||
      (Array.isArray(f.post_context) && f.post_context.length > 0) ||
      (Array.isArray(f.pre_context) && f.pre_context.length > 0)
  )
})

const hasVars = computed(() => props.frame.vars && Object.keys(props.frame.vars).length > 0)

const varEntries = computed(() =>
  props.frame.vars
    ? Object.entries(props.frame.vars).map(([name, value]) => ({
        name,
        value: formatVarValue(value)
      }))
    : []
)

// Floating tooltip state
const tooltip = reactive({
  visible: false,
  content: '',
  x: 0,
  y: 0
})

let hideTimer: ReturnType<typeof setTimeout> | null = null

const showTooltip = (el: HTMLElement, value: string) => {
  if (hideTimer) {
    clearTimeout(hideTimer)
    hideTimer = null
  }
  const rect = el.getBoundingClientRect()
  tooltip.x = rect.left
  tooltip.y = rect.top - 4
  tooltip.content = value
  tooltip.visible = true
}

const hideTooltip = () => {
  hideTimer = setTimeout(() => {
    tooltip.visible = false
  }, 100)
}

const tooltipMouseEnter = () => {
  if (hideTimer) {
    clearTimeout(hideTimer)
    hideTimer = null
  }
}

const tooltipMouseLeave = () => {
  tooltip.visible = false
}

// The code around the line as one text; a line knows the variables it names.
const codeLines = computed(() => {
  const { pre_context: pre, context_line: line, post_context: post, lineno, vars } = props.frame
  const before = Array.isArray(pre) ? pre : []
  const after = Array.isArray(post) ? post : []
  const texts = [...before, ...(line ? [line] : []), ...after]
  const first = (lineno ?? 0) - before.length
  // Without the line itself the numbers after it still skip it.
  return texts.map((text, i) => ({
    number: first + i + (!line && i >= before.length ? 1 : 0),
    text: text ?? '',
    ...findVars(text ?? '', vars)
  }))
})
const language = computed(() => languageOfFile(framePath.value))

const showVar = ({ line, index, el }: { line: number; index: number; el: HTMLElement }) =>
  showTooltip(el, codeLines.value[line].values[index])

const bodyId = useId()
const toggleLabel = computed(() => {
  const name = displayFilename.value.split('/').pop() || displayFilename.value
  const verb = isFrameOpen.value ? 'Hide' : 'Show'
  return `${verb} code of ${name}${props.frame.lineno ? ` at line ${props.frame.lineno}` : ''}`
})

const toggleOpen = () => {
  if (hasBody.value || hasVars.value) {
    isFrameOpen.value = !isFrameOpen.value
  }
}
</script>

<template>
  <div
    class="frame"
    :class="{ 'frame--empty': !hasBody && !hasVars }"
  >
    <div
      class="frame__head"
      @click="toggleOpen"
    >
      <div class="frame__title">
        <EditorLink
          v-if="ideLink"
          :href="ideLink"
          class="frame__fn frame__fn--link"
        >{{
          displayFilename
        }}</EditorLink>
        <span
          v-else
          class="frame__fn"
        >{{ displayFilename }}</span>
        <span
          v-if="frame.function"
          class="frame__meta"
        >
          in {{ frame.function }} at line {{ frame.lineno
          }}{{ frame.colno ? ':' + frame.colno : '' }}
        </span>
      </div>

      <div class="frame__head-right">
        <span
          v-if="hasVars"
          class="frame__vars-hint"
        >{{ Object.keys(frame.vars!).length }} vars</span>

        <button
          v-if="hasBody || hasVars"
          type="button"
          class="frame__toggle"
          :aria-expanded="isFrameOpen"
          :aria-controls="bodyId"
          :aria-label="toggleLabel"
          @click.stop="toggleOpen"
        >
          <IconSvg
            class="frame__chevron"
            :class="{ 'frame__chevron--open': isFrameOpen }"
            name="chevron-down"
          />
        </button>
      </div>
    </div>

    <div
      v-if="isFrameOpen && (hasBody || hasVars)"
      :id="bodyId"
      class="frame__body"
    >
      <CodeLines
        v-if="hasBody"
        :lines="codeLines"
        :language="language"
        :active="frame.context_line ? frame.lineno : undefined"
        @mark-enter="showVar"
        @mark-leave="hideTooltip"
      />

      <!-- Vars fallback: shown when the frame has no source context lines.
           When source IS available, vars are highlighted inline above. -->
      <dl
        v-if="hasVars && !hasBody"
        class="frame__vars"
      >
        <template
          v-for="entry in varEntries"
          :key="entry.name"
        >
          <dt class="frame__var-name">
            {{ entry.name }}
          </dt>
          <dd class="frame__var-value">
            <pre>{{ entry.value }}</pre>
          </dd>
        </template>
      </dl>
    </div>

    <!-- Fixed-position tooltip (teleported outside overflow) -->
    <Teleport to="body">
      <div
        v-if="tooltip.visible"
        class="frame-tooltip"
        :style="{ left: tooltip.x + 'px', top: tooltip.y + 'px' }"
        @mouseenter="tooltipMouseEnter"
        @mouseleave="tooltipMouseLeave"
      >
        <pre class="frame-tooltip__content">{{ tooltip.content }}</pre>
      </div>
    </Teleport>
  </div>
</template>

<style lang="scss" scoped>
.frame {
  border-bottom: 1px solid var(--edge);

  &:last-child {
    border-bottom: 0;
  }
}

.frame__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 14px;
  cursor: pointer;

  &:hover {
    background: var(--field);
  }

  .frame--empty & {
    cursor: default;
  }
}

.frame__title {
  @apply font-mono;

  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0 10px;
  min-width: 0;
}

.frame__fn {
  color: var(--text-2);
  font-size: 12.5px;
  font-weight: 500;
  line-height: 1.5;
  overflow-wrap: anywhere;
}

.frame__fn--link {
  color: var(--link);

  &:hover {
    text-decoration: underline;
  }
}

.frame__meta,
.frame__vars-hint {
  color: var(--text-3);
  font-size: 12px;
  overflow-wrap: anywhere;
}

.frame__head-right {
  display: flex;
  flex: none;
  align-items: center;
  gap: 8px;
}

.frame__toggle {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  margin: -4px -6px -4px 0;
  border-radius: 6px;
  color: var(--text-3);

  &:focus-visible {
    outline: 2px solid var(--focus);
  }
}

.frame__chevron {
  width: 14px;
  height: 14px;
  transition: transform 0.12s;
}

.frame__chevron--open {
  transform: rotate(180deg);
}

.frame__body {
  border-top: 1px solid var(--edge);
}

/* The variables of a frame without code around the line. */
.frame__vars {
  @apply font-mono;

  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  gap: 4px 12px;
  padding: 10px 14px;
  background: var(--code-bg);
  color: var(--code-text);
  font-size: 12px;
}

.frame__var-name {
  color: var(--text-3);
}

.frame__var-value pre {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
</style>

<!-- Global styles for teleported tooltip -->
<style lang="scss">
.frame-tooltip {
  position: fixed;
  z-index: var(--z-popover);
  transform: translateY(-100%);
  min-width: 180px;
  max-width: 420px;
  max-height: 280px;
  overflow: auto;
  border-radius: 6px;
  box-shadow: 0 8px 30px rgba(0, 0, 0, 0.3);
  border: 1px solid theme('colors.gray.600');
  background: theme('colors.gray.800');
  pointer-events: auto;
}

.frame-tooltip__content {
  font-family: ui-monospace, monospace;
  font-size: 11px;
  padding: 8px 10px;
  white-space: pre-wrap;
  word-break: break-all;
  color: theme('colors.gray.200');
}
</style>
