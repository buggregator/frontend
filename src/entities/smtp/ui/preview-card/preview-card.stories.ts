import type { Meta, StoryObj } from '@storybook/vue3-vite'
import type { ServerEvent } from '@/shared/types'
import { useSmtp } from '../../lib'
import { smtpAttemptMock, smtpInviteMock, smtpRejectedDataMock, smtpWelcomeMock } from '../../mocks'
import type { SMTP } from '../../types'
import PreviewCard from './preview-card.vue'

const { normalizeSmtpEvent } = useSmtp()

export default {
  title: 'Entities/SMTP/PreviewCard',
  component: PreviewCard
} as Meta<typeof PreviewCard>

type Story = StoryObj<typeof PreviewCard>

// What the list has of a mail: its preview.
const mail = (uuid: string, more: Partial<SMTP>): Story => ({
  args: {
    event: normalizeSmtpEvent({
      uuid,
      type: 'smtp',
      project: 'storefront',
      timestamp: 1798148074,
      payload: {
        from: [{ name: 'Northwind', email: 'orders@northwind.example' }],
        to: [{ name: 'Anna', email: 'anna@example.com' }],
        has_html: true,
        ...more
      } as SMTP
    })
  }
})
const story = (mock: unknown): Story => ({ args: { event: normalizeSmtpEvent(mock as ServerEvent<SMTP>) } })

export const Letter = mail('story-letter', {
  subject: 'Your payment did not go through',
  excerpt:
    'Hi Anna,\n\nyour payment of 84.50 EUR for order NW-20418 did not go through: the bank did not answer in time. You have not been charged.\n\nWe keep your basket until Sunday. Try once more with the same card, or pick another way to pay:\nhttps://northwind.example/orders/NW-20418/pay\n\nNorthwind'
})
export const CodeAndFiles = mail('story-code', {
  subject: 'Your sign-in code',
  excerpt: 'Hi Anna,\n\nyour code is 730415. It works for ten minutes.',
  attachments: { count: 5, names: ['invoice-NW-20417.pdf', 'delivery-photo.png', 'terms.pdf'] }
})
export const NoText = mail('story-none', { subject: 'Winter sale' })
export const OlderServer = mail('story-old', { subject: 'We have your order NW-20417', has_html: undefined })
export const Invitation = story(smtpInviteMock)
export const Rejected = story(smtpRejectedDataMock)
export const Attempt = story(smtpAttemptMock)
export const Welcome = story(smtpWelcomeMock)
