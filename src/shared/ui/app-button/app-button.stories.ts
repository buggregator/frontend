import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { ref } from 'vue'
import { AppDialog } from '../app-dialog'
import { TextField } from '../fields'
import { AppButton } from './index'

export default { title: 'Shared/AppButton' } as Meta

export const Buttons: StoryObj = {
  render: () => ({
    components: { AppButton },
    template: `
      <div style="display: grid; gap: 12px; padding: 16px">
        <div v-for="size in ['sm', 'md', 'form', 'lg']" :key="size" style="display: flex; flex-wrap: wrap; gap: 8px; align-items: center">
          <AppButton :size="size" variant="primary" icon="replay">Replay</AppButton>
          <AppButton :size="size" icon="link">Copy link</AppButton>
          <AppButton :size="size" variant="quiet" icon="filter">Make a rule</AppButton>
          <AppButton :size="size" variant="danger" icon="trash-bin">Delete</AppButton>
          <AppButton :size="size" variant="danger-fill">Stop request</AppButton>
          <AppButton :size="size" variant="primary" disabled>Off</AppButton>
          <AppButton :size="size" busy>Sending…</AppButton>
        </div>
        <div style="display: flex; gap: 8px">
          <AppButton icon="sticky" icon-only label="Keep on top" />
          <AppButton icon="sticky" icon-only label="Kept on top" pressed />
          <AppButton icon="trash-bin" icon-only label="Delete" variant="danger" />
        </div>
      </div>`
  })
}

export const Dialog: StoryObj = {
  render: () => ({
    components: { AppButton, AppDialog, TextField },
    setup: () => ({ dialog: ref<InstanceType<typeof AppDialog> | null>(null), to: ref('') }),
    mounted() {
      ;(this as unknown as { dialog: InstanceType<typeof AppDialog> }).dialog.open()
    },
    template: `
      <div style="min-height: 100vh; padding: 16px"><AppButton @click="dialog.open()">Send to inbox</AppButton></div>
      <AppDialog ref="dialog" title="Send to a real inbox" form @submit="dialog.close()">
        <TextField v-model="to" label="To" placeholder="me@example.com" hint="Separate several with commas" />
        <template #footer>
          <AppButton size="form" @click="dialog.close()">Cancel</AppButton>
          <AppButton size="form" variant="primary" type="submit">Send</AppButton>
        </template>
      </AppDialog>`
  })
}
