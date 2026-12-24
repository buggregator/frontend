<script lang="ts" setup>
import { ref } from 'vue'
import { copyTextToClipboard } from '../../lib/clipboard'
import { IconSvg } from '../icon-svg'

type Props = {
  title?: string
  copyValue?: string
}

const props = withDefaults(defineProps<Props>(), {
  title: '',
  copyValue: ''
})

const isCopied = ref(false)

const copyRow = () => {
  if (!props.copyValue) return
  isCopied.value = true
  copyTextToClipboard(props.copyValue).catch(console.error)
  setTimeout(() => {
    isCopied.value = false
  }, 1500)
}
</script>

<template>
  <div class="table-row group">
    <div class="table-row__name">
      <span :title="title">{{ title }}</span>
    </div>
    <div class="table-row__value">
      <slot />
      <button
        v-if="copyValue"
        class="table-row__copy"
        :class="{ 'table-row__copy--active': isCopied }"
        :title="isCopied ? 'Copied!' : 'Copy value'"
        @click.stop="copyRow"
      >
        <IconSvg
          :name="isCopied ? 'check' : 'copy'"
          size="xs"
        />
      </button>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.table-row {
  @apply flex flex-col;
  @apply py-1.5 px-3 text-xs;
  @apply bg-white dark:bg-gray-800;

  &:nth-child(even) {
    @apply bg-gray-50 dark:bg-gray-800/50;
  }
}

.table-row__name {
  @apply font-medium text-gray-500 dark:text-gray-400;
  @apply truncate flex-shrink-0;
}

.table-row__value {
  @apply break-all font-mono text-gray-700 dark:text-gray-200;
  @apply flex items-center gap-1;
}

.table-row__copy {
  @apply flex opacity-0 flex-shrink-0 p-0.5 rounded cursor-pointer;
  @apply text-gray-500 dark:text-gray-400;
  @apply hover:text-gray-600 dark:hover:text-gray-300;
  @apply transition-opacity duration-150;

  .group:hover & {
    @apply opacity-100;
  }
}

.table-row__copy--active {
  @apply opacity-100 text-green-600 dark:text-green-400;
}

@container table-base (min-width: 560px) {
  .table-row {
    @apply flex-row items-center;
  }

  .table-row__name {
    @apply w-1/4 pr-3 border-r border-gray-200 dark:border-gray-700;
  }

  .table-row__value {
    @apply w-3/4 pl-3;
  }
}
</style>
