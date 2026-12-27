import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { useSmtp } from '../../lib'
import { smtpWatchMock } from '../../mocks'
import MailWatch from './mail-watch.vue'

const { payload, date } = useSmtp().normalizeSmtpEvent(smtpWatchMock)
const part = (content: string) => ({ type: 'text/watch-html', label: 'Apple Watch', content, size: content.length })

export default {
  title: 'Entities/SMTP/MailWatch',
  component: MailWatch,
  args: {
    mail: payload,
    date,
    part: part('<b>Parcel on Monday</b><br>28 Dec, 09:00 to 11:00<br><br>8 Harbour Street, flat 3<br><br><a href="https://example.com">Pick another time</a>')
  }
} as Meta<typeof MailWatch>

type Story = StoryObj<typeof MailWatch>

export const Default: Story = {}
export const Short: Story = { args: { part: part('<b>Shipped</b>') } }
export const LightMail: Story = {
  args: { part: part(`<body style="background:#fff;color:#222"><b>Parcel</b>${'<p>Somebody should be at home.</p>'.repeat(6)}</body>`) }
}
