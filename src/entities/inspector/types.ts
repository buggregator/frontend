export interface InspectorTransaction {
  model: 'transaction' | string,
  name?: string,
  type: string,
  hash?: string,
  host: {
    hostname: string,
    ip: string
    os: string,
  },
  http?: {
    request: {
      method: string,
      version: string,
      socket: {
        remote_address: string,
        [key: string]: string
      },
      cookies: {
        [key: string]: string
      },
      headers: {
        [key: string]: string
      }
    },
    url: {
      protocol: string,
      port: number | string,
      path: string,
      search: string,
      full: string,
    },
  },
  result?: string,
  timestamp: number,
  memory_peak?: number,
  duration: number,
  // What the app told about it: Response, Command, Payload…
  context?: Record<string, unknown>,
}

export interface InspectorSegment {
  model: 'segment',
  type?: string,
  label?: string,
  host: {
    hostname: string,
    ip: string
    os: string,
  },
  transaction?: {
    name: string,
    timestamp: number,
    hash: string,
  },
  start?: number,
  timestamp: number,
  context: object
  duration: number,
  name?: string,
}

// An exception caught while the transaction ran.
export interface InspectorError {
  model: 'error',
  message?: string,
  class?: string,
  file?: string,
  line?: number,
}

export type Inspector = InspectorTransaction[] | InspectorSegment[];

