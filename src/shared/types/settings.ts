import {type EventType} from "./events";

export type TProfile =  {
  username: string,
  email: string,
  avatar: string,
  // With SSO on servers from #6771: the server's user id, the provider name
  // and whether the person may open the audit log.
  id?: string,
  provider?: string,
  is_admin?: boolean,
}

export type TSettings = {
  auth: {
    enabled: boolean,
    login_url: string,
  },
  version: string,
  // The modules enabled on the server.
  events?: EventType[],
  // The same list from older servers.
  client?: {
    events: EventType[],
  },
  // Server's check for a newer release; null when the check is off, absent on
  // older servers. latest, url and checked_at come with the first good check.
  update?: TUpdateCheck | null,
  // Listen ports of the server's ingest points (http, smtp, monolog, var_dumper,
  // proxy, otlp_grpc, otlp_http, xdebug, mcp); only those that are on. Absent on older servers.
  ports?: Record<string, number>,
  // How an AI agent connects to this server; absent before 2.24.0.
  mcp?: TMcpSettings,
}

export type TMcpSettings = {
  // `token_required`: sign-in is on and the server has no MCP_AUTH_TOKEN yet.
  state: 'on' | 'off' | 'token_required',
  // On the address of the page.
  path: string,
  // `token`: an agent must send one. The server never sends the token itself.
  auth: 'none' | 'token',
  read_only: boolean,
}

export type TUpdateCheck = {
  current: string,
  latest?: string,
  url?: string,
  available: boolean,
  checked_at?: string,
}


export type TProjects = {
  data: {
    name: string,
    key: string,
    is_default: boolean,
  }[]
}

export type FilePathMapping = {
  source_path: string,
  target_path: string,
}
