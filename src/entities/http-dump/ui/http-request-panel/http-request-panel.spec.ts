import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { useHttpDump } from '../../lib'
import { httpDumpMock } from '../../mocks'
import HttpRequestPanel from './http-request-panel.vue'

const { normalizeHttpDumpEvent } = useHttpDump()

const mountPanel = (request: object) => {
  const mock = httpDumpMock as unknown as { payload: { request: object } }
  const event = normalizeHttpDumpEvent({ ...mock, payload: { ...mock.payload, request: { ...mock.payload.request, ...request } } } as never)
  return mount(HttpRequestPanel, { props: { event }, global: { stubs: { FileAttachment: true } } })
}

// frontend#422: a request Trap cut says so where it is shown.
describe('HttpRequestPanel: a request Trap cut', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('notes the cut body, form fields and file list', () => {
    const w = mountPanel({
      body: '{"a":1',
      body_truncated: true,
      body_size: 5_242_880,
      post: { a: '1' },
      post_truncated: true,
      files_truncated: true,
      files: [{ uuid: 'f1', name: 'a.txt', mime: 'text/plain', size: 1 }],
    })
    expect(w.findAll('[role="note"] [data-icon="cut"]')).toHaveLength(3)
    const notes = w.findAll('[role="note"]').map((n) => n.text())
    expect(notes).toEqual([
      'Body cut at 6 B of 5.0 MB: only its start is shown.',
      'Form fields cut: long values are shortened or some fields left out',
      'File list cut: some files are left out or their names shortened',
    ])
  })

  it('a whole request has no notes', () => {
    expect(mountPanel({ body: '{"a":1}' }).findAll('[role="note"]')).toHaveLength(0)
  })
})

describe('HttpRequestPanel: form fields from the body', () => {
  beforeEach(() => setActivePinia(createPinia()))

  const form = (body: string) =>
    mountPanel({ body, headers: { 'Content-Type': ['application/x-www-form-urlencoded'] } }).text()

  it('decodes names and values, + is a space', () => {
    const text = form('full%20name=Ann+Lee&city=K%C3%B6ln')
    expect(text).toContain('full name')
    expect(text).toContain('Ann Lee')
    expect(text).toContain('Köln')
  })

  it('shows a body cut inside a %-code, or with a lone %', () => {
    expect(form('a=1&sale=100%')).toContain('100%')
    expect(form('a=first&b=K%C3%')).toContain('first')
  })

  it('the fields the server read from the body are not shown twice', () => {
    const w = mountPanel({ body: 'a=1', post: { a: '1' }, headers: { 'Content-Type': ['application/x-www-form-urlencoded'] } })
    expect(w.findAll('h3').map((h) => h.text())).not.toContain('Form fields')
  })
})
