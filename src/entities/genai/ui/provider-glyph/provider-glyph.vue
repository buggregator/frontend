<script lang="ts" setup>
// A plain shape per provider, not a logo; the name is always next to it.
// Compatible servers and unknown providers: a dashed square.
defineProps<{ provider: string }>()
</script>

<template>
  <svg
    class="provider-glyph"
    viewBox="0 0 12 12"
    fill="none"
    stroke="currentColor"
    stroke-width="1.5"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <circle
      v-if="provider === 'openai' || provider === 'azure'"
      cx="6"
      cy="6"
      r="4.6"
    />
    <path
      v-else-if="provider === 'anthropic'"
      d="M6 1.4 10.8 10H1.2z"
    />
    <path
      v-else-if="provider === 'gemini'"
      d="M6 1 11 6 6 11 1 6z"
    />
    <rect
      v-else
      x="1.6"
      y="1.6"
      width="8.8"
      height="8.8"
      rx="1"
      :stroke-dasharray="provider === 'ollama' ? undefined : '2 1.6'"
    />
  </svg>
</template>

<style lang="scss" scoped>
.provider-glyph {
  flex: none;
  width: 12px;
  height: 12px;
}
</style>
