import type {Attachment, Uuid} from "@/shared/types";

export interface HttpDumpResponse {
  status_code: number,
  headers: Record<string, string[]>,
  body: string,
}

export interface HttpDumpServer {
  received_at: string,
  host: string,
  proxy?: boolean,
  // Proxied requests only (server #4524): "http" or "https".
  scheme?: string,
  duration_ms?: number,
  error?: string,
  response?: HttpDumpResponse,
  request: {
    method: string,
    uri: string,
    headers: Record<string, string[]>,
    body: string,
    // Trap cut a long request (frontend#422, trap#418): the body is only its
    // start, body_size is the whole body in bytes.
    body_truncated?: boolean,
    body_size?: number,
    post_truncated?: boolean,
    files_truncated?: boolean,
    query: Record<string, unknown>,
    post: Record<string, unknown>,
    cookies: {
      [key: string]: string
    },
    files?: {
      mime: string
      name: string
      size: number
      uuid: Uuid
      uri?: string
    }[]
  }
}

export interface HttpDump extends HttpDumpServer {
  request: Omit<HttpDumpServer['request'], 'files'> & {
    files?: Attachment[]
  }
}
