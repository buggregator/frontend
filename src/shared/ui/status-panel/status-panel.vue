<script lang="ts" setup>
import { useTemplateRef } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import { AppButton } from '../app-button'
import { BugPattern } from '../bug-pattern'
import { IconSvg, type IconName } from '../icon-svg'
import { usePageRoom } from './use-page-room'
import { useRetriedFocus } from './use-retried-focus'

// One place for "this list could not load" and "nothing here, and why".
// An error is announced (role="alert"); an empty state is not.
type Props = {
  tone?: 'error' | 'empty'
  title: string
  text?: string
  actionLabel?: string
  // An icon before the label, when the action adds something.
  actionIcon?: IconName
  // The action goes to a page: a link.
  actionTo?: RouteLocationRaw
  // Over other content (a list that is still shown): less room, no pattern.
  compact?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  tone: 'empty',
  text: '',
  actionLabel: '',
  actionIcon: undefined,
  actionTo: undefined
})

const emit = defineEmits<{ action: [] }>()

const panel = useTemplateRef<HTMLElement>('panel')
const room = usePageRoom(panel, () => !props.compact)
const { hold } = useRetriedFocus(panel, () => props.title)
const act = () => {
  hold()
  emit('action')
}
</script>

<template>
  <section
    ref="panel"
    class="status-panel"
    :style="room"
    :class="[`status-panel--${props.tone}`, { 'status-panel--compact': props.compact }]"
    :role="props.tone === 'error' ? 'alert' : undefined"
  >
    <div
      v-if="!props.compact"
      class="status-panel__art"
    >
      <BugPattern />
    </div>
    <div class="status-panel__say">
      <!-- The tile of the type an empty list is for. -->
      <slot name="mark">
        <span
          v-if="props.tone === 'error' && !props.compact"
          class="status-panel__mark"
        >
          <IconSvg name="plug-off" />
        </span>
      </slot>
      <h2 class="status-panel__title">
        {{ props.title }}
      </h2>
      <p
        v-if="props.text"
        class="status-panel__text"
      >
        {{ props.text }}
      </p>
      <slot />
      <AppButton
        v-if="props.actionLabel"
        class="status-panel__action"
        variant="primary"
        :size="props.compact ? 'md' : 'lg'"
        :icon="props.actionIcon"
        :to="props.actionTo"
        @click="act"
      >
        {{ props.actionLabel }}
      </AppButton>
    </div>
  </section>
</template>

<style lang="scss" scoped>
// It fills the place it stands in and asks for that place's width, not the
// window's: the same panel is a whole page and a narrow pane beside a list.
.status-panel {
  container-type: inline-size;
  position: relative;
  display: flex;
  flex: 1 0 auto;
  align-items: center;
  justify-content: center;
  width: 100%;
  min-height: 100%;
  padding: 64px 16px;
}

// Over the padding of the page around it (usePageRoom).
.status-panel__art {
  position: absolute;
  inset: var(--art-inset, 0);
  overflow: hidden;
  pointer-events: none;
}

.status-panel--compact {
  flex: none;
  min-height: 0;
  padding-block: 16px;
}

.status-panel__say {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  max-width: 460px;
  text-align: center;
}

.status-panel__mark {
  display: grid;
  place-items: center;
  width: 54px;
  height: 54px;
  border-radius: 14px;
  background: var(--err-bg);
  color: var(--err);

  .icon-svg {
    width: 28px;
    height: 28px;
  }
}

.status-panel__title {
  color: var(--text);
  font-size: 17px;
  font-weight: 600;
  line-height: 1.3;
  overflow-wrap: anywhere;
}

.status-panel--compact .status-panel__title {
  font-size: 15px;
}

.status-panel--compact.status-panel--error .status-panel__title {
  color: var(--err);
}

.status-panel__text {
  color: var(--text-2);
  font-size: 14px;
  line-height: 1.5;
  overflow-wrap: anywhere;
}

@container (min-width: 560px) {
  .status-panel:not(.status-panel--compact) .status-panel__title {
    font-size: 26px;
    font-weight: 700;
    line-height: 1.15;
    letter-spacing: -0.03em;
  }
}

@media (max-width: 700px) {
  .status-panel:not(.status-panel--compact) .status-panel__say {
    margin-top: 110px;
  }

  // The pattern is behind the words here.
  .status-panel__text {
    color: var(--text);
  }
}

// A narrow pane has no room for it. A phone has: the orange beetle stands
// above the words there.
@media (min-width: 701px) {
  @container (max-width: 699px) {
    .status-panel__art {
      display: none;
    }
  }
}
</style>
