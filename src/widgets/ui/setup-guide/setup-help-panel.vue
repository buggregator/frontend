<script lang="ts" setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { AppDialog, IconSvg } from '@/shared/ui'
import SetupGuide from './setup-guide.vue'
import content from './setup-help.json'

// The panel behind «How to connect» (#5941): the guide without its hero. Open
// as long as it is mounted.
type Props = {
  sectionId: string
  sectionTitle: string
}

const props = defineProps<Props>()
const emit = defineEmits<{ close: [] }>()

const docs = (content.sections as { id: string; docs: string }[]).find(
  (s) => s.id === props.sectionId
)?.docs

const dialog = ref<InstanceType<typeof AppDialog> | null>(null)
// On the chosen stack, not on the link to the docs.
onMounted(() => dialog.value?.open(undefined, '[role="tab"][aria-selected="true"]'))
onBeforeUnmount(() => dialog.value?.close())
</script>

<template>
  <Teleport to="body">
    <AppDialog
      ref="dialog"
      :title="`How to connect ${sectionTitle}`"
      side
      light
      data-test="setup-panel"
      @closed="emit('close')"
    >
      <template #head>
        <a
          v-if="docs"
          class="setup-panel__docs"
          :href="docs"
          target="_blank"
          rel="noopener noreferrer"
        >{{ sectionTitle }} docs <IconSvg
          name="external"
          size="xs"
        /><span class="sr-only">
          (opens in a new tab)</span></a>
      </template>
      <SetupGuide
        :section-id="sectionId"
        :section-title="sectionTitle"
        variant="panel"
      />
    </AppDialog>
  </Teleport>
</template>

<style lang="scss" scoped>
.setup-panel__docs {
  color: var(--link);
  font-size: 13px;
  font-weight: 500;
  white-space: nowrap;

  &:hover {
    text-decoration: underline;
  }

  &:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: 2px;
  }

  @media (max-width: 639px) {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
  }
}
</style>
