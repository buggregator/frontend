import type { Meta, StoryObj } from '@storybook/vue3-vite'
import CodeLines from './code-lines.vue'

export default {
  title: 'Shared/CodeLines',
  component: CodeLines
} as Meta<typeof CodeLines>

export const Default: StoryObj<typeof CodeLines> = {
  args: {
    language: 'php',
    active: 42,
    lines: [
      { number: 40, text: '    /** The cart total,' },
      { number: 41, text: '        with discounts. */' },
      { number: 42, text: "    return $total * 0.9 . ' EUR';", marks: [{ start: 11, end: 17 }] }
    ]
  }
}

export const PlainText: StoryObj<typeof CodeLines> = {
  args: { language: 'plaintext', lines: [{ number: 1, text: 'all: build' }] }
}
