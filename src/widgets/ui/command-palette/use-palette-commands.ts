import { storeToRefs } from 'pinia'
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useServerUpdateStore } from '@/entities/server-update'
import { useXdebugEnabled } from '@/entities/xdebug'
import { GENAI_MODULE, MENU_EVENT_GROUPS, PAGES_SETTINGS, SETTINGS_SECTIONS, typePageLink } from '@/shared/constants'
import type { Command } from '@/shared/lib/command-palette'
import { useShell } from '@/shared/lib/shell'
import { useEvents } from '@/shared/lib/use-events'
import { isShortcutsOverlayOpen } from '@/shared/lib/use-global-shortcuts'
import { useSeenEvents } from '@/shared/lib/use-seen-events'
import { useEventsStore, useProfileStore, useSettingsStore } from '@/shared/stores'
import { EventTypes, RouteName } from '@/shared/types'

// Words people look for an event type by: not shown.
const TYPE_KEYWORDS: Partial<Record<string, string[]>> = {
  sentry: ['errors', 'exceptions', 'crash'],
  profiler: ['performance', 'xhprof', 'slow'],
  inspector: ['apm', 'performance'],
  smtp: ['mail', 'email'],
  sms: ['text message', 'phone'],
  broadcast: ['pusher', 'reverb', 'websocket', 'echo', 'channels'],
  csp: ['content security policy', 'report-uri', 'reporting api', 'violation', 'browser report'],
  'http-dump': ['request', 'webhook'],
  'var-dump': ['dump', 'symfony'],
  monolog: ['logs', 'logging'],
  ray: ['debug', 'spatie'],
  'xdebug-trace': ['xdebug', 'function trace']
}

// Everything the Ctrl/⌘+K window offers, from the same sources as the menu
// and the Settings page, so it cannot drift from them.
export const usePaletteCommands = () => {
  const router = useRouter()
  const settingsStore = useSettingsStore()
  const { availableEvents, themeMode, isMockServerAvailable, isAuthEnabled } = storeToRefs(settingsStore)
  const { isAdmin } = storeToRefs(useProfileStore())
  const eventsStore = useEventsStore()
  const { projectChoices, isMultipleProjects, activeProjectKey, activeProject } = storeToRefs(eventsStore)
  const updateStore = useServerUpdateStore()
  const xdebugEnabled = useXdebugEnabled()
  const { events, lockedIds } = useEvents()
  // Counts only: nothing on screen is marked as seen from here.
  const { newCount } = useSeenEvents(ref([]))

  const pages = computed<Command[]>(() => [
    {
      id: 'page-home',
      group: 'pages',
      label: 'All events',
      keywords: ['home'],
      icon: 'events',
      run: () => router.push({ name: RouteName.Home })
    },
    ...MENU_EVENT_GROUPS.flatMap((group) => group.types)
      .filter((type) => availableEvents.value.includes(type))
      .map<Command>((type) => {
        const n = newCount(type)
        return {
          id: `page-${type}`,
          group: 'pages',
          label: PAGES_SETTINGS[type].sidebarTitle,
          note: n > 0 ? `${n > 99 ? '99+' : n} new` : undefined,
          keywords: [PAGES_SETTINGS[type].title, type, ...(TYPE_KEYWORDS[type] ?? [])],
          icon: PAGES_SETTINGS[type].iconName,
          run: () => router.push(typePageLink(type))
        }
      }),
    {
      id: 'page-favorites',
      group: 'pages',
      label: 'Favorites',
      keywords: ['star', 'starred', 'pinned'],
      icon: 'star',
      run: () => router.push({ name: RouteName.Favorites })
    },
    // Traces and the one Logs stream have their own pages (#9216); people look
    // for them by these words, not by «Sentry» (#9237). Every navigation
    // variant routes them by name.
    ...(availableEvents.value.includes(EventTypes.Sentry)
      ? [
          {
            id: 'page-traces',
            group: 'pages',
            label: 'Traces',
            keywords: ['trace', 'span', 'otel', 'opentelemetry', 'sentry'],
            icon: 'trace',
            run: () => router.push({ name: RouteName.Traces })
          } satisfies Command
        ]
      : []),
    // Monolog, Sentry and OTel lines in one stream: shown when either feeds it.
    ...(availableEvents.value.includes(EventTypes.Monolog) ||
    availableEvents.value.includes(EventTypes.Sentry)
      ? [
          {
            id: 'page-logs',
            group: 'pages',
            label: 'Logs',
            keywords: ['monolog', 'search', 'lines', 'otel', 'opentelemetry', 'sentry', 'trace'],
            icon: 'logs',
            run: () => router.push({ name: RouteName.Logs })
          } satisfies Command
        ]
      : []),
    ...(availableEvents.value.includes(GENAI_MODULE)
      ? [
          {
            id: 'page-llm-calls',
            group: 'pages',
            label: 'LLM calls',
            keywords: ['ai', 'genai', 'openai', 'anthropic', 'claude', 'gemini', 'ollama', 'prompts', 'tokens', 'cost'],
            icon: 'llm',
            run: () => router.push({ name: RouteName.LlmCalls })
          } satisfies Command
        ]
      : []),
    ...(isMockServerAvailable.value
      ? [
          <Command>{
            id: 'page-mock-server',
            group: 'pages',
            label: 'Mock server',
            icon: 'mock-server',
            run: () => router.push({ name: RouteName.MockServer })
          }
        ]
      : []),
    ...(xdebugEnabled.value
      ? [
          {
            id: 'page-xdebug',
            group: 'pages',
            label: 'Xdebug',
            icon: 'bug',
            run: () => router.push({ name: RouteName.Xdebug })
          } satisfies Command
        ]
      : []),
    {
      id: 'page-settings',
      group: 'pages',
      label: 'Settings',
      icon: 'settings',
      run: () => router.push({ name: RouteName.Settings })
    },
    ...(isAuthEnabled.value && isAdmin.value
      ? [
          {
            id: 'page-audit',
            group: 'pages',
            label: 'Audit log',
            keywords: ['who', 'sign-in', 'login', 'history', 'security'],
            icon: 'lock',
            run: () => router.push({ name: RouteName.Audit })
          } satisfies Command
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
  const shell = useShell()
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

  // Clear cannot be undone: it asks first, like the Clear button.
  const clearAll = () => {
    const favorites = lockedIds.items.value.length > 0 ? ' Events in favorites stay.' : ''
    const where = activeProjectKey.value ? 'this project' : 'every project'
    if (window.confirm(`Delete all events in ${where}? This cannot be undone.${favorites}`)) {
      events.removeAll()
    }
  }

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
      run: clearAll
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
