/** @type {import('tailwindcss').Config} */
import defaultColors from 'tailwindcss/colors.js'
import defaultTheme from 'tailwindcss/defaultTheme.js'
import plugin from 'tailwindcss/plugin.js'
import { paletteRules, skinnedColors, skinnedTextColors } from './src/assets/skins/palette.mjs'

// Tailwind 3 still exports the colors renamed in 2.2/3.0 as getters that warn
// on every read; spreading them all logged five warnings per build.
const RENAMED_COLORS = ['lightBlue', 'warmGray', 'trueGray', 'coolGray', 'blueGray']
const currentColors = Object.fromEntries(
  Object.keys(defaultColors)
    .filter((name) => !RENAMED_COLORS.includes(name))
    .map((name) => [name, defaultColors[name]])
)

export default {
  darkMode: 'class',
  // No class like bg-opacity-50 is used here (bg-black/50 is): without them
  // every colour is one declaration instead of two.
  corePlugins: {
    textOpacity: false,
    backgroundOpacity: false,
    borderOpacity: false,
    divideOpacity: false,
    placeholderOpacity: false
  },
  content: [
    './src/assets/**/*.{scss,css}',
    './src/**/*.{js,vue,ts}',
    './src/**/*.stories.{js,vue,ts}',
    './src/app.vue',
    // Setup help (#5941) loads on demand and styles only its own classes via
    // @apply: scanning it would add its utilities to the first-load CSS.
    '!./src/widgets/ui/setup-guide/**',
    // The Crons tab (#6617) is async and styles only its own BEM classes:
    // plain CSS and @apply, no utility in a template.
    '!./src/entities/sentry/lib/crons/**',
    '!./src/entities/sentry/ui/sentry-crons/**',
    '!./src/pages/sentry/ui/sentry-crons-page/**',
    '!./src/pages/sentry/ui/sentry-cron-job-page/**',
    // The Queues tab (#6713): the same, async, own BEM classes only.
    '!./src/entities/sentry/lib/queues/**',
    // SMTP mock rules (#531): the Rules tab and the async parts of a refused
    // mail, own BEM classes only.
    '!./src/pages/smtp-rules/**',
    '!./src/entities/smtp/ui/smtp-talk/**',
    '!./src/entities/smtp/ui/smtp-server-reply/**',
    '!./src/entities/smtp/ui/smtp-reject-label/**',
    '!./src/entities/smtp/ui/smtp-reject-note/**',
    '!./src/entities/sentry/ui/sentry-queues/**',
    '!./src/pages/sentry/ui/sentry-queues-page/**',
    '!./src/pages/sentry/ui/sentry-queue-job-page/**',
    // The broadcast console and its feed card load on demand and style their
    // own classes (#6614), the same way.
    '!./src/entities/broadcast/ui/**',
    '!./src/pages/broadcast/**',
    // The Logs page (#6701) and the parts only it loads, the same way.
    '!./src/pages/logs/**',
    '!./src/entities/monolog/ui/monolog-log-row/**',
    '!./src/shared/ui/bar-histogram/**',
    '!./src/shared/ui/facet-picker/**',
    // The parts only the SMS page loads (#11873): own BEM classes, plain CSS.
    '!./src/entities/sms/lib/**',
    '!./src/entities/sms/ui/sms-phones/**',
    '!./src/entities/sms/ui/sms-facts/**',
    '!./src/entities/sms/ui/sms-text/**',
    '!./src/entities/sms/ui/sms-page/**',
    // The metric charts (#11823), the same way.
    '!./src/pages/sentry-metrics/**',
    '!./src/shared/ui/time-chart/**'
  ],
  variants: {
    extend: {
      opacity: ['disabled'],
      borderWidth: ['hover', 'first'],
      ringWidth: ['hover']
    }
  },
  theme: {
    extend: {
      // Tailwind cannot read a variable for its default ring and takes another blue.
      ringColor: { DEFAULT: defaultColors.blue[500] },
      textColor: skinnedTextColors,
      fontFamily: {
        sans: ['"DM Sans Variable"', 'Nunito', defaultTheme.fontFamily.sans],
        mono: ['"JetBrains Mono Variable"', defaultTheme.fontFamily.mono]
      },
      transitionProperty: {
        height: 'height'
      },
      boxShadow: {
        bottom: 'inset 0 -38px 38px -38px #ececec',
        'glow-blue': '0 0 12px rgba(59, 130, 246, 0.3)',
        'glow-sm': '0 0 8px rgba(59, 130, 246, 0.15)',
        card: '0 1px 3px rgba(0, 0, 0, 0.06), 0 1px 2px rgba(0, 0, 0, 0.04)',
        'card-hover': '0 4px 12px rgba(0, 0, 0, 0.08), 0 2px 4px rgba(0, 0, 0, 0.04)'
      },
      fontSize: {
        '2xs': ['0.7rem', { lineHeight: '1.1rem' }]
      },
      // The one stacking scale of the app (#6795); values in src/assets/index.css.
      // Numbers 1–30 are for overlaps inside one component only.
      zIndex: {
        sticky: 'var(--z-sticky)',
        sidebar: 'var(--z-sidebar)',
        header: 'var(--z-header)',
        banner: 'var(--z-banner)',
        overlay: 'var(--z-overlay)',
        popover: 'var(--z-popover)',
        modal: 'var(--z-modal)',
        toast: 'var(--z-toast)',
        skip: 'var(--z-skip)'
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'fade-in': 'fadeIn 0.3s ease-out',
        'slide-up': 'slideUp 0.3s ease-out',
        'slide-in-right': 'slideInRight 0.25s ease-out'
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' }
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' }
        },
        slideInRight: {
          '0%': { opacity: '0', transform: 'translateX(16px)' },
          '100%': { opacity: '1', transform: 'translateX(0)' }
        }
      }
    },
    fontWeight: {
      ...defaultTheme.fontWeight
    },
    // gray, blue, red, orange and green read the skin's variables (#12462).
    colors: {
      ...currentColors,
      ...skinnedColors,
      transparent: 'transparent',
      current: 'currentColor',
      purple: defaultColors.indigo,
      red: skinnedColors.rose,
      orange: skinnedColors.amber
    }
  },
  plugins: [plugin(({ addBase }) => addBase(paletteRules))]
}
