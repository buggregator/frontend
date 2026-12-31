import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { farCheck, LAST_RUN, lintCheck, oneRunCheck, redCheck } from '../../mocks/runs'
import type { Check } from '../../types'
import CheckDetail from './check-detail.vue'

const show = (check: Check): StoryObj<typeof CheckDetail> => ({
  args: { check, version: 1, now: new Date(LAST_RUN + 180_000), remove: async () => {} }
})

export default {
  title: 'Screens/Checks/CheckDetail',
  component: CheckDetail,
  render: (args) => ({
    components: { CheckDetail },
    setup: () => ({ args }),
    template: '<div style="padding: 16px"><CheckDetail v-bind="args" /></div>'
  })
} as Meta<typeof CheckDetail>

export const RedTests = show(redCheck)
export const Linter = show(lintCheck)
export const OneFarOut = show(farCheck)
export const OneRun = show(oneRunCheck)
