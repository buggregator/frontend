import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useSettingsStore } from '@/shared/stores'
import type { TMcpSettings } from '@/shared/types'
import ConnectAgent from './connect-agent.vue'
import SetupGuide from './setup-guide.vue'
import { useSetupHost } from './use-setup-prefs'

const ON: TMcpSettings = { state: 'on', path: '/mcp', auth: 'none', read_only: false }

const render = (mcp: Partial<TMcpSettings> | null) => {
  useSettingsStore().mcp = mcp && { ...ON, ...mcp }
  return mount(ConnectAgent, { attachTo: document.body })
}

describe('ConnectAgent', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    setActivePinia(createPinia())
    useSetupHost().resetHost()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    document.body.innerHTML = ''
  })

  it('on: the Claude Code line with the address of this page, nothing about a token', () => {
    const wrapper = render({})

    expect(wrapper.get('h3').text()).toBe('Connect an agent')
    expect(wrapper.get('.code-snippet code').text()).toBe(
      `claude mcp add --transport http buggregator ${window.location.origin}/mcp`
    )
    expect(wrapper.text()).not.toMatch(/token/i)
  })

  // The host typed in the guide is how the app sees the server («buggregator»
  // inside Compose); the agent runs where the browser is.
  it('keeps the address of the page when the app has another host', () => {
    useSetupHost().setHost('buggregator')

    expect(render({}).get('.code-snippet code').text()).toContain(`${window.location.origin}/mcp`)
  })

  it('an arrow goes on to Codex, then to Cursor with its button', async () => {
    const wrapper = render({})
    const tabs = wrapper.findAll('[role="tab"]')

    expect(tabs.map((t) => t.text())).toEqual(['Claude Code', 'Codex', 'Cursor'])
    expect(wrapper.find('a[href^="cursor:"]').exists()).toBe(false)
    await tabs[0].trigger('keydown', { key: 'ArrowRight' })
    expect(wrapper.get('.code-snippet code').text()).toContain('codex mcp add buggregator --url')
    await tabs[1].trigger('keydown', { key: 'ArrowRight' })
    expect(wrapper.get('a[href^="cursor:"]').text()).toBe('Add to Cursor')
    expect(wrapper.get('.code-snippet code').text()).toContain('mcpServers')
  })

  it('token: a placeholder in the line, and where the token comes from', () => {
    const wrapper = render({ auth: 'token' })

    expect(wrapper.get('.code-snippet code').text()).toContain('Bearer <MCP_AUTH_TOKEN>')
    expect(wrapper.text()).toContain('Whoever runs this server has the token')
  })

  it('not read-only: says what else the agent can do and how to stop it', () => {
    expect(render({}).text()).toMatch(/delete events and change mocks and rules.*MCP_READ_ONLY=true/s)
  })

  it('read-only: says so beside the line', () => {
    const wrapper = render({ read_only: true })

    expect(wrapper.find('.code-snippet').exists()).toBe(true)
    expect(wrapper.text()).toContain('only look, not change anything')
    expect(wrapper.text()).not.toContain('delete events')
  })

  it.each([
    ['off', 'MCP_ENABLED=false'],
    ['off', 'buggregator.yaml'],
    ['token_required', 'MCP_AUTH_TOKEN']
  ] as const)('%s: no line to copy, the setting is named', (state, setting) => {
    const wrapper = render({ state })

    expect(wrapper.find('[role="tab"]').exists()).toBe(false)
    expect(wrapper.find('.code-snippet').exists()).toBe(false)
    expect(wrapper.text()).toContain(setting)
  })

  it('a server that does not say, or says something new: no block', () => {
    expect(render(null).find('h3').exists()).toBe(false)
    expect(render({ state: 'paused' as 'on' }).find('h3').exists()).toBe(false)
  })

  it.each([
    ['smtp', true],
    // How to turn the feature on, and nothing else.
    ['metrics-off', false]
  ])('the guide of %s has the block: %s', (sectionId, shown) => {
    useSettingsStore().mcp = ON
    const guide = mount(SetupGuide, { props: { sectionId, sectionTitle: 'X' } })

    expect(guide.findComponent(ConnectAgent).exists()).toBe(shown)
  })
})
