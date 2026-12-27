import { computed, type Ref } from 'vue'
import { languageOfType } from '@/shared/lib/highlight'
import type { NormalizedEvent } from '@/shared/types'
import type { TagTone } from '@/shared/ui/event-tag'
import type { HttpDump, HttpDumpResponse } from '../../types'
import { buildCurlCommand, sentUrl } from './build-curl-command'
import { buildRawHttp } from './build-raw-http'
import { bodyBytes, bodyCutNote, cutNotes, formatBytes } from './cut-request'
import { headerOf, sameFields } from './fields'
import { withSlash } from './with-slash'

export const statusTone = (code: number): TagTone => {
  if (code >= 500) return 'err'
  if (code >= 400) return 'warn'
  return code >= 300 ? 'info' : 'ok'
}

const BINARY = /^(image|audio|video)\/|octet-stream|zip|\btar\b|x-tar|pdf/

// Where the request went, as a row or a title names it.
export const requestTarget = (payload: HttpDump): string => {
  // Decoded by the server already: a second decode throws on a lone «%».
  const rawUri = payload.request.uri
  if (payload.proxy) {
    // The port of the scheme says nothing: api.stripe.com:443.
    const port = payload.scheme === 'http' ? /:80$/ : /:443$/
    return `${payload.host.replace(port, '')}${rawUri}`
  }
  // A replay went to a real API too: its path alone would not say where.
  if (payload.replayed_from) return sentUrl(payload) ?? rawUri
  return withSlash(rawUri)
}

// What the app got: the real API's answer, or what the mock server sent
// (also when it passed the request on and got no answer: a 502 of its own).
export const answerOf = ({ response, mock }: HttpDump): HttpDumpResponse | undefined => {
  if (response) return response
  if (mock?.status === undefined) return undefined
  return {
    status_code: mock.status,
    headers: mock.headers ?? {},
    body: mock.body ?? '',
    body_truncated: mock.body_truncated,
    body_size: mock.body_size
  }
}

export const useHttpDumpEvent = (event: Ref<NormalizedEvent<HttpDump>>) => {
  const isProxy = computed(() => !!event.value.payload.proxy)
  const method = computed(() => event.value.payload.request.method)

  const uri = computed(() => requestTarget(event.value.payload))

  // What «Copy URL» gives: with the scheme and the query where they are known.
  const fullUrl = computed(() => sentUrl(event.value.payload) ?? uri.value)

  const host = computed(() => {
    const h = event.value.payload.request.headers?.host
    if (!h) return null
    return Array.isArray(h) ? h[0] : h
  })

  const contentType = computed(() => headerOf(event.value.payload.request.headers, 'content-type'))

  const mock = computed(() => event.value.payload.mock)
  const response = computed(() => answerOf(event.value.payload))

  const statusCode = computed(() => response.value?.status_code)
  const durationMs = computed(() => event.value.payload.duration_ms)
  const proxyRule = computed(() => event.value.payload.proxy_rule)
  const replayedFrom = computed(() => event.value.payload.replayed_from)
  const proxyError = computed(() => event.value.payload.error)

  const queryCount = computed(() => Object.keys(event.value.payload.request.query || {}).length)
  const headerCount = computed(() => Object.keys(event.value.payload.request.headers || {}).length)
  const hasBody = computed(() => (event.value.payload.request.body?.length || 0) > 0)

  // The whole body's size, also when Trap cut it (frontend#422).
  const bodySize = computed(() => {
    if (!hasBody.value) return null
    return formatBytes(bodyBytes(event.value.payload.request))
  })
  const cut = computed(() => cutNotes(event.value.payload.request))
  const bodyCut = computed(() => cut.value.body)
  const postCut = computed(() => cut.value.post)
  const filesCut = computed(() => cut.value.files)
  // What the copies warn about: a cut body or cut form fields.
  const copyCut = computed(() => cut.value.body || cut.value.post)

  const curlCommand = computed(() => buildCurlCommand(event.value.payload, window.location.origin))

  const rawHttp = computed(() => buildRawHttp(event.value.payload.request))

  const hasResponse = computed(() => !!response.value)

  // The server reads a JSON or a form body into `post` too: the same fields
  // are not shown twice.
  const hasPostData = computed(() => {
    const { post, body } = event.value.payload.request
    return !!post && Object.keys(post).length > 0 && !sameFields(post, body, contentType.value)
  })

  const hasQuery = computed(
    () => event.value.payload.request.query && Object.keys(event.value.payload.request.query).length > 0,
  )

  const hasHeaders = computed(() => Object.keys(event.value.payload.request.headers || {}).length > 0)

  const hasCookies = computed(
    () => event.value.payload.request.cookies && Object.keys(event.value.payload.request.cookies).length > 0,
  )

  const hasAttachments = computed(
    () => event.value.payload.request.files && event.value.payload.request.files.length > 0,
  )

  const responseContentType = computed(() => headerOf(response.value?.headers, 'content-type'))
  const responseBodyLanguage = computed(() => languageOfType(responseContentType.value))
  const isBinaryResponse = computed(() => BINARY.test(responseContentType.value ?? ''))
  const responseBodySize = computed(() =>
    response.value?.body ? formatBytes(bodyBytes(response.value)) : null
  )
  const responseCut = computed(() => response.value ? bodyCutNote(response.value) : null)

  const hasResponseHeaders = computed(() => Object.keys(response.value?.headers || {}).length > 0)

  return {
    isProxy,
    method,
    uri,
    fullUrl,
    proxyRule,
    mock,
    replayedFrom,
    host,
    contentType,
    statusCode,
    durationMs,
    proxyError,
    queryCount,
    headerCount,
    hasBody,
    bodySize,
    bodyCut,
    postCut,
    filesCut,
    copyCut,
    curlCommand,
    rawHttp,
    response,
    hasResponse,
    hasPostData,
    hasQuery,
    hasHeaders,
    hasCookies,
    hasAttachments,
    responseContentType,
    responseBodyLanguage,
    isBinaryResponse,
    responseBodySize,
    responseCut,
    hasResponseHeaders,
  }
}
