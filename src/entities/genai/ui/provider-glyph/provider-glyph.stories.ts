import type { Meta, StoryObj } from '@storybook/vue3-vite'
import ProviderGlyph from './provider-glyph.vue'

export default {
  title: 'Entities/GenAI/ProviderGlyph',
  component: ProviderGlyph
} as Meta<typeof ProviderGlyph>

export const Default: StoryObj<typeof ProviderGlyph> = {
  args: { provider: 'anthropic' }
}

export const OpenAI: StoryObj<typeof ProviderGlyph> = {
  args: { provider: 'openai' }
}

export const Gemini: StoryObj<typeof ProviderGlyph> = {
  args: { provider: 'gemini' }
}

export const Ollama: StoryObj<typeof ProviderGlyph> = {
  args: { provider: 'ollama' }
}

export const Compatible: StoryObj<typeof ProviderGlyph> = {
  args: { provider: 'openai-compatible' }
}
