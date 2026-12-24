<script lang="ts" setup>
import { ref } from 'vue'
import { IconSvg, type IconName } from '@/shared/ui'
import type { SmtpFinding, FindingSeverity } from '../../lib/use-smtp-analytics'
import type { InsightGroup } from './types'

type Props = {
  groups: InsightGroup[]
}

const props = defineProps<Props>()

const SEVERITY_ICON: Record<FindingSeverity, IconName> = { pass: 'check', info: 'info', warning: 'alert', error: 'error' }

// The first one is open, so it is clear what the others hold.
const openSections = ref<Record<string, boolean>>({ [props.groups[0]?.title]: true })

const toggle = (title: string) => {
  openSections.value[title] = !openSections.value[title]
}

const worstSeverity = (findings: SmtpFinding[]): FindingSeverity => {
  if (findings.some((f) => f.severity === 'error')) return 'error'
  if (findings.some((f) => f.severity === 'warning')) return 'warning'
  if (findings.some((f) => f.severity === 'info')) return 'info'
  return 'pass'
}

const issueCount = (findings: SmtpFinding[]): number =>
  findings.filter((f) => f.severity !== 'pass').length
</script>

<template>
  <div class="insights">
    <div
      v-for="group in groups"
      :key="group.title"
      class="insights__group"
    >
      <button
        type="button"
        class="insights__group-header"
        :aria-expanded="!!openSections[group.title]"
        @click="toggle(group.title)"
      >
        <span
          class="insights__severity-dot"
          :class="`insights__severity-dot--${worstSeverity(group.findings)}`"
        />
        <span class="insights__group-title">{{ group.title }}</span>
        <span
          v-if="issueCount(group.findings) > 0"
          class="insights__group-num"
        >{{ issueCount(group.findings) }}</span>
        <IconSvg
          class="insights__chevron"
          :class="{ 'insights__chevron--open': openSections[group.title] }"
          name="chevron-down"
        />
      </button>

      <div
        v-if="openSections[group.title]"
        class="insights__findings"
      >
        <div
          v-for="(finding, idx) in group.findings"
          :key="idx"
          class="insights__finding"
        >
          <IconSvg
            class="insights__finding-icon"
            :class="`insights__finding-icon--${finding.severity}`"
            :name="SEVERITY_ICON[finding.severity]"
            size="sm"
          />
          <div class="insights__finding-body">
            <span class="insights__finding-title"><span class="sr-only">{{ finding.severity }}:</span> {{ finding.title }}</span>
            <span
              v-if="finding.detail"
              class="insights__finding-detail"
            >{{ finding.detail }}</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
$tones: (pass: --ok, info: --info, warning: --warn, error: --err);

.insights__group + .insights__group {
  border-top: 1px solid var(--edge);
}

.insights__group-header {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 8px 14px;
  font-size: 13px;

  &:hover {
    background: var(--field);
  }

  &:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: -2px;
  }
}

.insights__severity-dot {
  flex: none;
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.insights__group-title {
  flex: 1;
  text-align: left;
}

.insights__group-num {
  @apply font-mono;

  color: var(--text-2);
  font-size: 11.5px;
}

.insights__chevron {
  flex: none;
  width: 14px;
  height: 14px;
  color: var(--text-3);
  transition: transform 0.12s;
}

.insights__chevron--open {
  transform: rotate(180deg);
}

.insights__findings {
  display: grid;
  gap: 8px;
  padding: 2px 14px 10px;
}

.insights__finding {
  display: flex;
  align-items: flex-start;
  gap: 9px;
}

.insights__finding-icon {
  flex: none;
  margin-top: 2px;
}

@each $severity, $tone in $tones {
  .insights__severity-dot--#{$severity} {
    background: var(#{$tone});
  }

  .insights__finding-icon--#{$severity} {
    color: var(#{$tone});
  }
}

.insights__finding-body {
  display: grid;
  min-width: 0;
  font-size: 13px;
  overflow-wrap: anywhere;
}

.insights__finding-title {
  font-weight: 500;
}

.insights__finding-detail {
  color: var(--text-2);
  font-size: 12.5px;
}
</style>
