import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { useInspector } from '../../lib'
import { inspectorMock } from '../../mocks'
import type { Inspector } from '../../types'
import InspectorPage from './inspector-page.vue'

const { normalizeInspectorEvent } = useInspector()

const open = (more: object = {}, rest?: object[]) => {
  const event = structuredClone(inspectorMock) as unknown as Parameters<typeof normalizeInspectorEvent>[0]
  const [transaction, ...segments] = event.payload as object[]
  event.payload = [{ ...transaction, ...more }, ...(rest ?? segments)] as unknown as Inspector
  return mount(InspectorPage, { props: { event: normalizeInspectorEvent(event) } })
}

describe('InspectorPage', () => {
  // Audit 5.18: the PHP SDK sends memory_peak already in MB
  // (round(memory_get_peak_usage() / 1024 / 1024, 2)); the page divided again → «0.00 MB».
  it('shows memory_peak as the MB value the SDK sent', () => {
    expect(open().text()).toContain('Peak memory 7.47 MB')
  })

  it('shows when it began from Unix seconds, not January 1970', () => {
    const text = open({ timestamp: 1678366953.702228 }).text()
    expect(text).toContain('2023')
    expect(text).not.toContain('1970')
  })

  it('unfolds one part at a time: the whole query, when it ran', async () => {
    const page = open()
    const rows = page.findAll('[data-test="inspector-part"]')
    expect(rows[1].text()).toContain("delete from sqlite_master where type in ('table', 'index', 'trigger')")
    await rows[0].trigger('click')
    await rows[1].trigger('click')
    expect(rows.map((r) => r.attributes('aria-expanded')).filter((v) => v === 'true')).toHaveLength(1)
    const details = page.get(`[id="${rows[1].attributes('aria-controls')}"]`)
    expect(details.text()).toContain('Starts at')
    expect(details.text()).toContain('57.2 ms')
    await rows[1].trigger('click')
    expect(page.find('.timeline__details').exists()).toBe(false)
  })

  it('opens without a host and a duration', () => {
    const text = open({ host: undefined, duration: undefined }).text()
    expect(text).not.toMatch(/NaN|outside|undefined/)
    expect(text).toContain('Where the time went')
  })

  it('says that no parts were sent', () => {
    expect(open({}, []).text()).toContain('no parts')
  })

  it('puts the caught error above everything', () => {
    const page = open({ result: 'error' }, [{ model: 'error', message: 'Out of memory', class: 'FatalError', file: '/app/a.php', line: 17 }])
    expect(page.get('[data-test="inspector-error"]').text()).toBe('Out of memoryFatalError /app/a.php:17')
  })
})
