// Sections with setup help, without loading the content file (it comes with
// the guide's own chunk). A test keeps this in step with setup-help.json.
export const SETUP_SECTION_IDS = [
  'sentry',
  'traces',
  'crons',
  'queues',
  'profiler',
  'inspector',
  'smtp',
  'monolog',
  'var-dump',
  'ray',
  'http-dump',
  'sms',
  'broadcast',
  'csp',
  'xdebug-trace',
  'html',
  'mock-server',
  'xdebug',
  'xdebug-standalone',
  'http-proxy',
  'llm-calls',
  'logs',
  'sentry-metrics',
  'sentry-feedback',
  'metrics-off',
  'xdebug-off',
  'sentry-logs'
] as const

export const hasSetupHelp = (id: string) => (SETUP_SECTION_IDS as readonly string[]).includes(id)
