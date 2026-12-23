<script lang="ts" setup>
import { REST_API_URL } from '@/shared/lib/io'
import { CodeSnippet } from '@/shared/ui'

// HTTPS through the proxy: the certificate to trust.
// The command asks http://127.0.0.1:8000 unless told otherwise.
const page = new URL(REST_API_URL || window.location.origin, window.location.origin).origin
const isDefault = /^http:\/\/(127\.0\.0\.1|localhost):8000$/.test(page)
const trust = `buggregator proxy trust${isDefault ? '' : ` --url ${page}`}`
const certificate = `${REST_API_URL}/api/proxy/ca.crt`
</script>

<template>
  <div
    class="proxy-setup"
    data-test="proxy-setup"
  >
    <h3 class="proxy-setup__title">
      For HTTPS, trust the proxy's certificate
    </h3>
    <p>
      The proxy opens HTTPS calls with its own certificate, so the app has to trust it. This command
      saves the certificate and shows how to trust it in curl, PHP, Node.js, Python and Go:
    </p>
    <CodeSnippet
      title="Terminal"
      language="bash"
      :code="trust"
    />
    <a
      class="rule-link"
      :href="certificate"
      download="buggregator-proxy-ca.crt"
      data-test="proxy-ca"
    >Or download the certificate</a>
  </div>
</template>

<style lang="scss" scoped>
@use 'src/shared/ui/rule-kit/rule-kit' as *;

.proxy-setup {
  @apply flex flex-col gap-3 w-full min-w-0 text-left text-xs text-gray-600 dark:text-gray-300;

  code {
    @apply font-mono;
  }
}

.proxy-setup__title {
  @apply text-sm font-semibold text-gray-900 dark:text-white;
}
</style>
