import type { OneOfValues } from "./generics";

export enum EventTypes {
  VarDump = "var-dump",
  Smtp = "smtp",
  Sentry = "sentry",
  Profiler = "profiler",
  Monolog = "monolog",
  Inspector = "inspector",
  HttpDump = "http-dump",
  RayDump = "ray",
  Sms = "sms",
  Broadcast = "broadcast",
  SentryTrace = "sentry-trace",
  SentryLog = "sentry-log",
  XdebugTrace = "xdebug-trace",
  Csp = "csp",
  Html = "html",
  // A card a Lua plugin of the server made.
  Plugin = "plugin",
  // A failed call to an MCP server, or one that did not start.
  Mcp = "mcp",
  // A client of the MQTT broker: of Buggregator, or of the one behind it.
  Mqtt = "mqtt",
}

// TODO: add T prefix to all types

export type EventId = string;
export type Uuid = string;

export type EventType = OneOfValues<typeof EventTypes>;

const EVENT_TYPES = new Set<string>(Object.values(EventTypes));

// The server can send a type this UI does not know yet (a newer module).
export const isEventType = (value: unknown): value is EventType =>
  typeof value === 'string' && EVENT_TYPES.has(value);

export type LabelColor = 'gray' | 'blue' | 'cyan' | 'amber' | 'red' | 'orange' | 'green' | 'violet';

export interface ServerEvent<T> {
  uuid: EventId,
  // A known EventType, or any other string the server sent: check with isEventType.
  // `string & {}` keeps the known names in autocomplete.
  type: EventType | (string & {}),
  payload: T,
  project: string | null,
  timestamp: number, // unavailable for some ray dump events
  searchable_text?: string,
  is_pinned?: boolean,
  // The server may send an event already sticky (frontend#415); also read
  // from the payload.
  is_sticky?: boolean,
  // Set when the server updates this event in place (frontend#416): a later
  // event with the same type and key arrives with this uuid.
  replace_key?: string,
  // Values the feed can be filtered by: {"host": ["web-1"], "tag:feature": ["checkout"]};
  // the Logs page also reads level, channel and trace.
  facets?: Record<string, string[]>,
}

// M: extra data one event type adds to its cards (Ray: color and size).
export interface NormalizedEvent<T, M = unknown> {
  id: EventId,
  type: EventType | 'unknown',
  labels: (string | { title: string, value: string, context: string } | { text: string, color: LabelColor })[],
  origin: object | null,
  serverName: string,
  date: Date | null,
  payload: T
  meta?: M
}

export interface MappedEventsProps<T> {
  view: unknown;
  normalize: (event: ServerEvent<T>) => NormalizedEvent<T>
}
