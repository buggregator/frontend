<script lang="ts" setup>
import { computed } from 'vue'
import { EmailHtmlFrame, IconSvg } from '@/shared/ui'
import { watchDocument, type WatchMail } from '../../lib/mail-watch'

// The mail opened on the watch: its first screen, or scrolled to its end. The
// mail is untrusted and stays in the sandboxed frame, without scripts.
const props = defineProps<{ mail: WatchMail; atEnd?: boolean; title: string }>()

const html = computed(() => watchDocument(props.mail, props.atEnd))
</script>

<template>
  <div class="watch-letter">
    <EmailHtmlFrame
      class="watch-letter__frame"
      :html="html"
      :title="title"
    />
    <div
      class="watch-letter__bar"
      aria-hidden="true"
    >
      <span class="watch-letter__back"><IconSvg
        name="chevron-left"
        size="md"
      /></span>
      <span>{{ mail.time }}</span>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.watch-letter {
  position: relative;
  height: 100%;

  &::after {
    position: absolute;
    right: 0;
    bottom: 0;
    left: 0;
    height: 34px;
    background: linear-gradient(transparent, #000 78%);
    content: '';
    pointer-events: none;
  }
}

.watch-letter__frame {
  display: block;
  width: 100%;
  height: 100%;
  min-height: 0;
  border: 0;
}

.watch-letter__bar {
  position: absolute;
  top: 0;
  right: 0;
  left: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 46px;
  padding: 9px 25px 0 14px;
  background: linear-gradient(#000 70%, transparent);
  font-weight: 600;
  pointer-events: none;
}

.watch-letter__back {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: #26282d;
}
</style>
