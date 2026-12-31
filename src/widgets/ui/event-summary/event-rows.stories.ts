import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { broadcastInvalidJsonMock, broadcastMultiChannelMock } from '@/entities/broadcast/mocks'
import { htmlReportMock } from '@/entities/html/mocks'
import { httpDumpMock, httpDumpProxy4xxMock, httpDumpProxyCutMock } from '@/entities/http-dump/mocks'
import { inspectorMock } from '@/entities/inspector/mocks'
import { monologErrorMock, monologInfoMock } from '@/entities/monolog/mocks'
import { profilerMock } from '@/entities/profiler/mocks'
import { rayDumpMock, rayExceptionMock, rayLabelMock, rayTableMock } from '@/entities/ray/mocks'
import { sentryGoMessageMock, sentryLaravelMock } from '@/entities/sentry/mocks'
import { smsTwilioMock, smsTwilioWarningsMock } from '@/entities/sms/mocks'
import { smtpInviteMock, smtpRejectedDataMock } from '@/entities/smtp/mocks'
import { varDumpObjectMock } from '@/entities/var-dump/mocks'
import { xdebugTraceMock } from '@/entities/xdebug-trace/mocks'
import type { ServerEvent } from '@/shared/types'
import { EventRow } from '@/shared/ui'
import { eventSummary } from './event-summary'

export default { title: 'Shared/EventRow', component: EventRow } as Meta<typeof EventRow>

const EVENTS = [
  sentryLaravelMock, sentryGoMessageMock, monologInfoMock, monologErrorMock, smtpInviteMock, smtpRejectedDataMock,
  smsTwilioMock, smsTwilioWarningsMock, httpDumpMock, httpDumpProxy4xxMock, httpDumpProxyCutMock, varDumpObjectMock, rayDumpMock,
  rayLabelMock, rayTableMock, rayExceptionMock, profilerMock, inspectorMock, xdebugTraceMock,
  broadcastMultiChannelMock, broadcastInvalidJsonMock, htmlReportMock
] as unknown as ServerEvent<unknown>[]

const list = (width: string): StoryObj<typeof EventRow> => ({
  render: () => ({
    components: { EventRow },
    setup: () => ({ rows: EVENTS.map((e) => ({ type: e.type, summary: eventSummary(e) })), width }),
    template: `
      <div :style="{ width, padding: '8px', containerType: 'inline-size', background: 'var(--page)' }">
        <EventRow v-for="(row, i) in rows" :key="i" v-bind="row" to="/" time="14:08:47" with-code
          :hot="i === 0" :fresh="i === 2" :selected="i === 4" :count="i === 10 ? 214 : 1" />
      </div>`
  })
})

const LONG = 'A title that goes on much longer than anybody expected when the row was drawn, and then some more'
/** Rows that count, with a title that has no room. */
export const Short: StoryObj<typeof EventRow> = {
  render: () => ({
    components: { EventRow },
    setup: () => ({
      rows: [
        { type: 'monolog', summary: { kind: 'Logs', title: '6 logs', line: '1 error, 1 warning' } },
        { type: 'monolog', summary: { kind: 'Logs', title: '6 logs', line: LONG } },
        { type: 'monolog', summary: { kind: 'Logs', title: LONG, line: LONG } }
      ]
    }),
    template: `
      <div style="width: 400px; padding: 8px; container-type: inline-size; background: var(--page)">
        <EventRow v-for="(row, i) in rows" :key="i" v-bind="row" to="/" time="14:08:47" short />
      </div>`
  })
}
/** Beside the desk. */
export const Narrow = list('400px')
/** The list alone. */
export const Wide = list('100%')
