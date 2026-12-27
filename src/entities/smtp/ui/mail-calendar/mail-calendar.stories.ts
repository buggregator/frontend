import type { Meta, StoryObj } from '@storybook/vue3-vite'
import type { SMTPCalendar } from '../../types'
import MailCalendar from './mail-calendar.vue'

const calendar: SMTPCalendar = {
  method: 'REQUEST',
  summary: 'Delivery of order NW-20418',
  start: '2026-12-28T09:00:00',
  end: '2026-12-28T11:00:00',
  tz: 'Northwind Time',
  location: '8 Harbour Street, flat 3',
  description: 'The courier calls 30 minutes before. Two boxes, 14 kg.',
  organizer: { name: 'Northwind Delivery', email: 'delivery@northwind.example' },
  attendees: [
    { name: 'Anna', email: 'anna@example.com', status: 'ACCEPTED' },
    { name: 'Leo', email: 'leo@example.com', status: 'NEEDS-ACTION' }
  ]
}
const guest = (status: string) => ({ attendees: [{ name: 'Anna', email: 'anna@example.com', status }] })

export default {
  title: 'Entities/SMTP/MailCalendar',
  component: MailCalendar,
  args: { calendar, to: [{ name: 'Anna', email: 'anna@example.com' }], source: 'BEGIN:VCALENDAR' }
} as Meta<typeof MailCalendar>

type Story = StoryObj<typeof MailCalendar>

export const Accepted: Story = {}
export const NoAnswer: Story = { args: { calendar: { ...calendar, ...guest('NEEDS-ACTION') } } }
export const Maybe: Story = { args: { calendar: { ...calendar, ...guest('TENTATIVE') } } }
export const Declined: Story = { args: { calendar: { ...calendar, ...guest('DECLINED') } } }
export const Cancelled: Story = { args: { calendar: { ...calendar, method: 'CANCEL' } } }
export const ThreeDays: Story = {
  args: { calendar: { ...calendar, all_day: true, start: '2026-12-29', end: '2027-01-01', rrule: 'FREQ=YEARLY' } }
}
export const LateOnSaturday: Story = {
  args: { calendar: { ...calendar, start: '2027-01-02T22:30:00', end: '2027-01-02T22:45:00' } }
}
export const NoDate: Story = { args: { calendar: { ...calendar, start: undefined, end: undefined } } }
