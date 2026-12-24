import type { Meta, StoryObj } from '@storybook/vue3-vite'
import HttpBodyCard from './http-body-card.vue'

export default {
  title: 'Entities/HttpDump/HttpBodyCard',
  component: HttpBodyCard
} as Meta<typeof HttpBodyCard>

export const JsonBody: StoryObj<typeof HttpBodyCard> = {
  args: {
    body: JSON.stringify({ id: 101, user: { id: 42, name: 'John Doe' }, tags: ['admin', 'developer'] }),
    language: 'json'
  }
}
export const EmptyJsonObject: StoryObj<typeof HttpBodyCard> = { args: { body: '{}', language: 'json' } }
export const HtmlBody: StoryObj<typeof HttpBodyCard> = {
  args: { body: '<!DOCTYPE html><h1>Hello from Buggregator</h1><p>This is an HTML response.</p>', language: 'html' }
}
export const XmlBody: StoryObj<typeof HttpBodyCard> = {
  args: { body: '<?xml version="1.0"?>\n<response>\n  <status>ok</status>\n</response>', language: 'xml' }
}
export const PlainTextBody: StoryObj<typeof HttpBodyCard> = { args: { body: 'OK', language: 'plaintext' } }
