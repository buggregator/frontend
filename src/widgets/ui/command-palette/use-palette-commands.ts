import { storeToRefs } from 'pinia'
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useServerUpdateStore } from '@/entities/server-update'
import { useXdebugEnabled } from '@/entities/xdebug'
import { PAGES_SETTINGS } from '@/shared/constants'
import { SETTINGS_SECTIONS } from '@/shared/constants/settings-catalog'
import type { Command } from '@/shared/lib/command-palette'
import { useShell } from '@/shared/lib/shell'
import { useEvents } from '@/shared/lib/use-events'
import { isShortcutsOverlayOpen } from '@/shared/lib/use-global-shortcuts'
import { useSeenEvents } from '@/shared/lib/use-seen-events'
import { useEventsStore, useProfileStore, useSettingsStore } from '@/shared/stores'
import { EventTypes, RouteName } from '@/shared/types'
import { menuEntry, type MenuEntryId } from '../menu/registry'

// The pages in the order of the menu, and words people look for them by: not
// shown. Traces and Logs are looked for by these, not by «Sentry» (#9237).
type PageRow = { id: MenuEntryId; words?: string[] }
const PAGES: PageRow[] = [
  { id: 'home', words: ['home'] },
  { id: 'errors', words: ['sentry exceptions', 'exceptions', 'crash'] },
  { id: 'traces', words: ['trace', 'span', 'otel', 'opentelemetry', 'sentry'] },
  { id: 'logs', words: ['monolog', 'search', 'lines', 'otel', 'opentelemetry', 'sentry', 'trace'] },
  { id: 'metrics', words: ['numbers', 'otel', 'opentelemetry', 'sentry'] },
  { id: 'crons', words: ['cron', 'schedule', 'monitors', 'sentry'] },
  {
    id: 'llm-calls',
    words: ['ai', 'genai', 'openai', 'anthropic', 'claude', 'gemini', 'ollama', 'prompts', 'tokens', 'cost']
  },
  { id: 'mcp', words: ['ai', 'agent', 'claude', 'cursor', 'tools', 'model context protocol', 'servers', 'timeline'] },
  { id: 'mqtt', words: ['broker', 'mosquitto', 'topics', 'publish', 'subscribe', 'iot', 'devices', 'clients'] },
  { id: 'checks', words: ['tests', 'linters', 'runs', 'phpunit', 'phpstan', 'eslint', 'junit', 'history'] },
  { id: 'smtp', words: ['smtp', 'email'] },
  { id: 'sms', words: ['text message', 'phone'] },
  { id: 'http-dump', words: ['request', 'webhook', 'http dumps'] },
  { id: 'ray', words: ['ray dump', 'debug', 'spatie'] },
  { id: 'var-dump', words: ['var dumps', 'symfony'] },
  { id: 'html' },
  { id: 'plugin', words: ['lua'] },
  { id: 'monolog', words: ['logs', 'logging'] },
  { id: 'broadcast', words: ['pusher', 'reverb', 'websocket', 'echo', 'channels'] },
  { id: 'profiler', words: ['performance', 'xhprof', 'slow'] },
  { id: 'inspector', words: ['apm', 'performance'] },
  { id: 'csp', words: ['content security policy', 'report-uri', 'reporting api', 'violation', 'browser report'] },
  { id: 'xdebug-trace', words: ['xdebug', 'function trace'] },
  { id: 'mock-server' },
  { id: 'xdebug', words: ['debugger', 'breakpoints'] }
]

// Everything the Ctrl/⌘+K window offers, from the same sources as the menu
// and the Settings page, so it cannot drift from them.
export const usePaletteCommands = () => {
  const router = useRouter()
  const settingsStore = useSettingsStore()
  const { availableEvents, themeMode, isAuthEnabled } = storeToRefs(settingsStore)
  const { isAdmin } = storeToRefs(useProfileStore())
  const eventsStore = useEventsStore()
  const { projectChoices, isMultipleProjects, activeProject } = storeToRefs(eventsStore)
  const updateStore = useServerUpdateStore()
  const xdebugEnabled = useXdebugEnabled()
  const { events } = useEvents()
  // Counts only: nothing on screen is marked as seen from here.
  const { newCount } = useSeenEvents(ref([]))

  const shell = useShell()

  const isOnServer = (module: string) =>
    module === 'xdebug' ? xdebugEnabled.value : availableEvents.value.includes(module)
  // As the menu on screen calls it.
  const nameOf = (id: MenuEntryId) => shell.value?.pageName?.(id) ?? menuEntry(id).label
  const pageOf = ({ id, words = [] }: PageRow): Command => {
    const entry = menuEntry(id)
    const n = entry.types.reduce((sum, type) => sum + newCount(type), 0)
    return {
      id: `page-${id}`,
      group: 'pages',
      label: nameOf(id),
      note: n > 0 ? `${n > 99 ? '99+' : n} new` : undefined,
      keywords: [entry.label, ...entry.types.flatMap((type) => [PAGES_SETTINGS[type].title, type]), ...words],
      icon: entry.icon as Command['icon'],
      run: () => router.push(entry.to)
    }
  }
  const subPage = (
    name: RouteName,
    label: string,
    icon: Command['icon'],
    keywords: string[]
  ): Command => ({ id: `page-${name}`, group: 'pages', label, icon, keywords, run: () => router.push({ name }) })

  const pages = computed<Command[]>(() => [
    // Also what Settings › Menu hides: this is the way to it.
    ...PAGES.filter(({ id }) => {
      const { modules } = menuEntry(id)
      return !modules.length || modules.some(isOnServer)
    }).map(pageOf),
    ...(availableEvents.value.includes(EventTypes.Smtp)
      ? [subPage(RouteName.SmtpRules, `${nameOf('smtp')} rules`, 'filters', ['mail rules', 'smtp', 'email', 'reject', 'delay'])]
      : []),
    ...(availableEvents.value.includes(EventTypes.HttpDump)
      ? [subPage(RouteName.ProxyRules, 'Proxy rules', 'filters', ['http', 'delay', 'error', 'mock'])]
      : []),
    ...(availableEvents.value.includes(EventTypes.Plugin)
      ? [subPage(RouteName.Plugins, 'Lua plugins', 'plug', ['json', 'card', 'webhook', 'errors'])]
      : []),
    ...(availableEvents.value.includes(EventTypes.Sentry)
      ? [subPage(RouteName.SentryQueues, 'Queues', 'queue', ['jobs', 'worker', 'sentry'])]
      : []),
    pageOf({ id: 'favorites', words: ['star', 'starred', 'pinned'] }),
    pageOf({ id: 'settings' }),
    ...(isAuthEnabled.value && isAdmin.value
      ? [
          subPage(RouteName.Audit, 'Audit log', 'lock', ['who', 'sign-in', 'login', 'history', 'security'])
        ]
      : [])
  ])

  const projects = computed<Command[]>(() =>
    isMultipleProjects.value
      ? projectChoices.value.map((project) => ({
          id: `project-${project.key}`,
          group: 'projects',
          label: project.name,
          note: project.key === activeProject.value?.key ? 'current' : undefined,
          keywords: [project.key, 'project'],
          run: () => eventsStore.setActiveProjectKey(project.key)
        }))
      : []
  )

  // As on the page: not those the shell in use has no use for.
  const settings = computed<Command[]>(() =>
    // «Updates» needs GET /api/update, older servers have none.
    SETTINGS_SECTIONS.filter((section) => section.id !== 'updates' || updateStore.supported !== false).flatMap((section) =>
      section.items.filter((item) => !shell.value?.hiddenSettings?.includes(item.id)).map<Command>((item) => ({
        id: `setting-${item.id}`,
        group: 'settings',
        label: item.label,
        note: section.title !== item.label ? section.title : undefined,
        keywords: [item.hint, ...(item.keywords ?? [])],
        run: () => router.push({ name: RouteName.Settings, hash: `#${section.id}` })
      }))
    )
  )

  const canCheckUpdates = computed(
    () => updateStore.supported === true && updateStore.status?.check_enabled !== false
  )

  const themeCommand = (mode: 'light' | 'dark' | 'system', label: string): Command => ({
    id: `theme-${mode}`,
    group: 'actions',
    label: `Theme: ${label}`,
    note: themeMode.value === mode ? 'current' : undefined,
    keywords: ['appearance', 'color', 'mode'],
    run: () => settingsStore.setThemeMode(mode)
  })

  const actions = computed<Command[]>(() => [
    {
      id: 'action-clear',
      group: 'actions',
      label: 'Clear all events',
      keywords: ['delete', 'remove'],
      icon: 'trash-bin',
      // No question, as on the button: the notice offers «Undo».
      run: () => events.clear()
    },
    ...(canCheckUpdates.value
      ? [
          {
            id: 'action-check-updates',
            group: 'actions',
            label: 'Check for updates',
            keywords: ['version', 'upgrade', 'release'],
            run: () => {
              router.push({ name: RouteName.Settings, hash: '#updates' })
              updateStore.check()
            }
          } satisfies Command
        ]
      : []),
    themeCommand('light', 'Light'),
    themeCommand('dark', 'Dark'),
    themeCommand('system', 'System'),
    {
      id: 'action-shortcuts',
      group: 'actions',
      label: 'Keyboard shortcuts',
      keywords: ['keys', 'help', 'hotkeys'],
      run: () => {
        isShortcutsOverlayOpen.value = true
      }
    }
  ])

  return computed(() => [...pages.value, ...projects.value, ...settings.value, ...actions.value])
}
