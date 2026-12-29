import { describe, expect, it } from 'vitest'
import { agentSetups } from './agent-commands'

const URL_ = 'http://localhost:8000/mcp'
const setupOf = (id: string, needsToken: boolean, url = URL_) =>
  agentSetups(url, needsToken).find((s) => s.id === id)!

// What Cursor reads from the link.
const cursorConfig = (link: string) => {
  const query = new URL(link).searchParams
  return { name: query.get('name'), config: JSON.parse(atob(query.get('config') ?? '')) }
}

describe('agentSetups', () => {
  it('Claude Code and Codex: one line with the address', () => {
    expect(setupOf('claude', false).code).toBe(
      'claude mcp add --transport http buggregator http://localhost:8000/mcp'
    )
    expect(setupOf('codex', false).code).toBe(
      'codex mcp add buggregator --url http://localhost:8000/mcp'
    )
  })

  it('with a token: a placeholder for Claude Code, the name of a variable for Codex', () => {
    expect(setupOf('claude', true).code).toBe(
      'claude mcp add --transport http buggregator http://localhost:8000/mcp --header "Authorization: Bearer <MCP_AUTH_TOKEN>"'
    )
    expect(setupOf('codex', true).code).toBe(
      'codex mcp add buggregator --url http://localhost:8000/mcp --bearer-token-env-var BUGGREGATOR_MCP_TOKEN'
    )
  })

  it('Cursor: the link holds what the file shows', () => {
    const { link, code } = setupOf('cursor', false)

    expect(link).toMatch(/^cursor:\/\/anysphere\.cursor-deeplink\/mcp\/install\?name=buggregator&config=/)
    expect(cursorConfig(link!)).toEqual({ name: 'buggregator', config: { url: URL_ } })
    expect(JSON.parse(code)).toEqual({ mcpServers: { buggregator: { url: URL_ } } })
  })

  it('Cursor with a token reads it from a variable', () => {
    const headers = { Authorization: 'Bearer ${env:BUGGREGATOR_MCP_TOKEN}' }

    expect(cursorConfig(setupOf('cursor', true).link!).config).toEqual({ url: URL_, headers })
  })

  // base64 has + / =, and a bare + in a query is read as a space.
  it.each([1, 2, 3, 4, 5, 6])('the link survives any address, %i letters more', (n) => {
    const url = `https://bugs${'~?>'.repeat(n)}${'x'.repeat(n)}.test/mcp`
    const { link } = setupOf('cursor', false, url)

    expect(link!.split('config=')[1]).not.toMatch(/[+/=]/)
    expect(cursorConfig(link!).config.url).toBe(url)
  })
})
