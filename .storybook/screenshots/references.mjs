// The stories that show what all pages are drawn with (#12462). A change of
// tokens touches no .vue file, so without them it would leave no picture.
export const REFERENCE_TITLES = [
  'Shared/Fields/Kit',
  'Shared/SegmentedControl',
  'Shared/Tabs',
  'Shared/TableBase',
  'Shared/CodeLines',
  'Shared/StatusPanel',
  'Shared/TimeChart',
  'Widgets/LayoutSidebar',
  'Entities/Sentry/SentryPage',
  'Entities/Sentry/TraceWaterfall',
  'Entities/SMTP/SmtpPage',
  'Entities/HttpDump/HttpDumpPage',
  'Screens/Settings/SettingsPage'
]

// Tokens, the Tailwind config, the shells and what puts a skin on.
const TRIGGERS = [
  /^src\/assets\/.+\.(css|scss|mjs)$/,
  /^tailwind\.config\.js$/,
  /^index\.html$/,
  /^\.storybook\//,
  /^src\/shared\/stores\/look\/(?!.*\.spec\.ts$)/,
  /^src\/widgets\/ui\/(layout-(base|sidebar)|page-frame|shell-[a-z]+)\/.+\.vue$/
]

export const needsReferences = (files) => files.some((file) => TRIGGERS.some((re) => re.test(file)))

// A look per skin: the content of a story does not know the look.
const SKINS = [
  { name: 'today', look: 'today' },
  { name: 'brand', look: 'a' }
]
// The backgrounds of preview.ts; `!hex(…)` is how Storybook writes a colour in an address.
const THEMES = [
  { name: 'dark', background: '111827' },
  { name: 'light', background: 'f9fafb' }
]

// True when no light shot differs from its dark one: the theme did not switch.
// One story may look the same in both (code is always dark), not all of them.
export const isThemeStuck = (hashes) => {
  const light = Object.keys(hashes).filter((name) => name.startsWith('ref--') && name.endsWith('-light.png'))
  return light.length > 0 && light.every((name) => hashes[name] === hashes[name.replace(/-light\.png$/, '-dark.png')])
}

// The first story of each title, in every skin and theme.
export const referenceShots = (stories) =>
  REFERENCE_TITLES.flatMap((title) => {
    const story = stories.find((s) => s.title === title)
    if (!story) throw new Error(`Reference story «${title}» is not in Storybook: correct references.mjs`)

    return SKINS.flatMap((skin) =>
      THEMES.map((theme) => ({
        id: story.id,
        title: `Reference: ${title}`,
        name: `${skin.name}, ${theme.name}`,
        filename: `ref--${story.id}--${skin.name}-${theme.name}.png`,
        query: `&globals=look:${skin.look};backgrounds.value:!hex(${theme.background})`,
        // The settings store follows the system theme and would undo the background's.
        colorScheme: theme.name,
        scale: 1
      }))
    )
  })
