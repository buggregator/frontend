import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import type { NormalizedEvent } from '@/shared/types'
import type { EventSection } from '@/shared/ui'
import { runtimeText } from '../../lib/event-rows'
import { resolveExceptionValues, sentryList } from '../../lib/resolve-exceptions'
import { useTraceSummary } from '../../lib/use-trace-summary'
import type { Sentry, SentryBreadcrumb } from '../../types'
import { SentryEventFeedback } from '../sentry-feedback'
import { SentryPageBreadcrumbs } from '../sentry-page-breadcrumbs'
import { SentryPageContext } from '../sentry-page-context'
import { SentryPageDevice } from '../sentry-page-device'
import { SentryPageExceptions } from '../sentry-page-exceptions'
import { SentryPageExtra } from '../sentry-page-extra'
import { SentryPageModules } from '../sentry-page-modules'
import { SentryPageRequest } from '../sentry-page-request'
import { SentryPageSdk } from '../sentry-page-sdk'
import { SentrySideTrace, SentrySideWhere } from '../sentry-page-side'

const sizeOf = (value: unknown) => (value && typeof value === 'object' ? Object.keys(value).length : 0)

// The parts of an error, for any page that shows one.
export const useSentrySections = (source: MaybeRefOrGetter<NormalizedEvent<Sentry>>) => {
  const event = computed(() => toValue(source))
  const payload = computed(() => event.value.payload)
  const { traceId, summary } = useTraceSummary(payload)

  const main = computed<(EventSection | false)[]>(() => {
    const p = payload.value
    const { contexts = {}, request, sdk, modules, extra } = p
    const exceptions = resolveExceptionValues(p)
    // {values: [...]} or a bare list (sentry-go, #7098).
    const breadcrumbs = sentryList<SentryBreadcrumb>(p.breadcrumbs)
    const hasContext = !!(contexts.runtime || contexts.os || p.environment || p.server_name || sizeOf(p.tags))
    const place = 'main' as const
    return [
      { id: 'exceptions', label: 'Exception', count: exceptions.length || null, component: SentryPageExceptions, props: { exceptions }, place },
      breadcrumbs.length > 0 && { id: 'breadcrumbs', label: 'Breadcrumbs', count: breadcrumbs.length, component: SentryPageBreadcrumbs, props: { breadcrumbs }, place },
      !!request && { id: 'request', label: 'Request', component: SentryPageRequest, props: { request }, place },
      hasContext && { id: 'context', label: 'Context', component: SentryPageContext, props: { payload: p }, place },
      !!sdk && { id: 'sdk', label: 'SDK', component: SentryPageSdk, props: { sdk }, place },
      sizeOf(extra) > 0 && { id: 'extra', label: 'Extra', component: SentryPageExtra, props: { extra }, place },
      !!(contexts.device || contexts.app) && { id: 'device', label: 'Device', component: SentryPageDevice, props: { device: contexts.device, app: contexts.app }, place },
      sizeOf(modules) > 0 && { id: 'modules', label: 'Modules', count: sizeOf(modules), component: SentryPageModules, props: { modules, platform: p.platform }, place }
    ]
  })

  const where = computed(() => [
    { label: 'Release', value: payload.value.release },
    { label: 'Runtime', value: runtimeText(payload.value) },
    { label: 'Environment', value: payload.value.environment },
    { label: 'Server', value: payload.value.server_name },
    // Without stored spans there is no page of the trace to open.
    { label: 'Trace', value: summary.value ? '' : traceId.value },
    { label: 'Event', value: payload.value.event_id || event.value.id }
  ])

  const sections = computed<EventSection[]>(() =>
    [
      // What users wrote about this error (#6604); nothing when there is none.
      // The feedback API matches the error's Sentry event id.
      { id: 'feedback', label: 'User feedback', component: SentryEventFeedback, props: { eventId: payload.value.event_id || event.value.id }, place: 'top' as const },
      ...main.value,
      !!summary.value && { id: 'trace', label: 'Trace', component: SentrySideTrace, props: { trace: summary.value }, place: 'side' as const },
      { id: 'where', label: 'Where', component: SentrySideWhere, props: { rows: where.value }, place: 'side' as const }
    ].filter((s): s is EventSection => !!s)
  )

  return { sections }
}
