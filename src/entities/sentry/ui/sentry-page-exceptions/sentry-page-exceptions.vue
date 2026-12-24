<script lang="ts" setup>
import { IconSvg } from '@/shared/ui'
import type { SentryException as Exception } from '../../types'
import { SentryException } from '../sentry-exception'

// The thrown exception and what caused it, one under another. A message has
// none: the page says so, and where the rest is.
defineProps<{ exceptions: Exception[]; isMessage?: boolean }>()
</script>

<template>
  <div>
    <p
      v-if="!exceptions.length"
      class="exceptions__none"
      data-test="sentry-no-exception"
    >
      <IconSvg
        name="info"
        size="sm"
      />
      <span>
        <b>This event has no exception.</b>
        <template v-if="isMessage">
          It was sent as a message, so there is no stack.
        </template>
        Breadcrumbs and context are in the other tabs.
      </span>
    </p>
    <template
      v-for="(exception, i) in exceptions"
      :key="i"
    >
      <p
        v-if="i > 0"
        class="exceptions__cause"
      >
        <IconSvg
          name="arrow-up"
          size="sm"
        />
        caused by
      </p>
      <SentryException
        :exception="exception"
        :max-frames="250"
        :hide-message="i === 0"
        data-test="sentry-exception"
      />
    </template>
  </div>
</template>

<style lang="scss" scoped>
.exceptions__none {
  display: flex;
  gap: 10px;
  padding: 9px 12px;
  border-radius: 6px;
  background: var(--info-bg);
  font-size: 13px;

  svg {
    flex: none;
    margin-top: 2px;
    color: var(--info);
  }
}

.exceptions__cause {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 14px;
  color: var(--text-2);
  font-size: 13px;
}
</style>
