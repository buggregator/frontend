// How each AI agent is told about this server's MCP address (#14262).
export type AgentSetup = {
  id: string
  label: string
  // Where the code goes.
  file: string
  lang: string
  code: string
  // Opens the agent and adds the server there.
  link?: string
}

const NAME = 'buggregator'
// Codex and Cursor take the name of a variable instead of the token itself.
export const TOKEN_VARIABLE = 'BUGGREGATOR_MCP_TOKEN'

// The server's entry of mcp.json in base64; its + / = have a meaning in a query.
const cursorLink = (entry: object) =>
  `cursor://anysphere.cursor-deeplink/mcp/install?name=${NAME}&config=${encodeURIComponent(btoa(JSON.stringify(entry)))}`

export const agentSetups = (url: string, needsToken: boolean): AgentSetup[] => {
  const claudeToken = needsToken ? ' --header "Authorization: Bearer <MCP_AUTH_TOKEN>"' : ''
  const codexToken = needsToken ? ` --bearer-token-env-var ${TOKEN_VARIABLE}` : ''
  const cursorEntry = needsToken
    ? { url, headers: { Authorization: `Bearer \${env:${TOKEN_VARIABLE}}` } }
    : { url }

  return [
    {
      id: 'claude',
      label: 'Claude Code',
      file: 'terminal',
      lang: 'bash',
      code: `claude mcp add --transport http ${NAME} ${url}${claudeToken}`
    },
    {
      id: 'codex',
      label: 'Codex',
      file: 'terminal',
      lang: 'bash',
      code: `codex mcp add ${NAME} --url ${url}${codexToken}`
    },
    {
      id: 'cursor',
      label: 'Cursor',
      file: '~/.cursor/mcp.json',
      lang: 'json',
      code: JSON.stringify({ mcpServers: { [NAME]: cursorEntry } }, null, 2),
      link: cursorLink(cursorEntry)
    }
  ]
}
