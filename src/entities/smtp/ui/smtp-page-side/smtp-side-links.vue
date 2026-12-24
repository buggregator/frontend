<script lang="ts" setup>
import { SectionCard } from '@/shared/ui'
import type { SmtpLink } from '../../lib/use-smtp-analytics'

defineProps<{ links: SmtpLink[] }>()

// The mail is untrusted: only a web address or a mailto is opened.
const isSafe = (href: string) => /^(https?:\/\/|mailto:)/i.test(href)
</script>

<template>
  <SectionCard
    title="Links"
    :count="links.length"
    flush
  >
    <div
      v-for="(link, i) in links"
      :key="i"
      class="mail-link"
    >
      <span>{{ link.text }}</span>
      <a
        v-if="isSafe(link.href)"
        :href="link.href"
        target="_blank"
        rel="noopener noreferrer"
        class="mail-link__href"
        :class="{ 'mail-link__href--http': link.isHttp }"
      >{{ link.href }}</a>
      <span
        v-else
        class="mail-link__href mail-link__href--none"
      >{{ link.href || 'no address' }}</span>
    </div>
  </SectionCard>
</template>

<style lang="scss" scoped>
.mail-link {
  display: grid;
  padding: 6px 14px;
  font-size: 13px;
  overflow-wrap: anywhere;

  & + & {
    border-top: 1px solid var(--edge);
  }
}

.mail-link__href {
  @apply font-mono;

  color: var(--link);
  font-size: 11.5px;
}

a.mail-link__href:hover {
  text-decoration: underline;
}

.mail-link__href--http {
  color: var(--warn);
}

.mail-link__href--none {
  color: var(--err);
}
</style>
