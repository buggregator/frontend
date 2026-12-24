import featureSliced from '@conarti/eslint-plugin-feature-sliced'
import js from '@eslint/js'
import { vueTsConfigs, withVueTs } from '@vue/eslint-config-typescript'
import prettier from 'eslint-config-prettier/flat'
import importX from 'eslint-plugin-import-x'
import storybook from 'eslint-plugin-storybook'
import pluginVue from 'eslint-plugin-vue'
import globals from 'globals'
import noLook from './eslint-rules/no-look.mjs'
import noTextIcons from './eslint-rules/no-text-icons.mjs'

// Flat config of what .eslintrc.json had, in the same order: prettier first,
// then Vue, eslint:recommended, TypeScript, Storybook and Feature-Sliced.
export default withVueTs(
  {
    name: 'buggregator/ignores',
    ignores: [
      'dist/',
      'storybook-static/',
      'coverage/',
      'src/shared/lib/vendor/',
      'postcss.config.js',
      'tailwind.config.js'
    ]
  },
  prettier,
  pluginVue.configs['flat/recommended'],
  js.configs.recommended,
  vueTsConfigs.recommended,
  storybook.configs['flat/recommended'],
  featureSliced({
    // Type imports count too: shared importing an entity type is still a layer break (audit 1.11).
    layersSlices: { allowTypeImports: false },
    // Slice folders beside the standard ones: mocks hold Storybook/test events.
    segments: ['mocks'],
    // Mocks are story and test data, kept out of the slice public API so they stay out of the app bundle.
    // The sidebar reads Xdebug's on/off through the lib segment: the slice index
    // also pulls the debugger components, and their CSS into the first load.
    // The app shell, the sidebar and the header read the self-update state
    // the same way: the Settings update block stays in the Settings chunk.
    // The sidebar's «Observe» counts come from the Sentry lib segment (#9245).
    publicApi: {
      ignoreImports: ['@/entities/*/mocks', '@/entities/xdebug/lib', '@/entities/server-update/lib', '@/entities/sentry/lib']
    }
  }),
  {
    name: 'buggregator/rules',
    plugins: { 'import-x': importX },
    rules: {
      'no-console': ['error', { allow: ['info', 'warn', 'error'] }],
      'vue/component-name-in-template-casing': [
        'error',
        'PascalCase',
        { registeredComponentsOnly: true, ignores: [] }
      ],
      // The rule's default list (pre, textarea and the inline HTML elements of
      // eslint-plugin-vue 10) plus EditorLink: it renders an inline <a>, and a
      // line break inside it would put spaces into the link text.
      'vue/multiline-html-element-content-newline': [
        'warn',
        {
          ignores: [
            'pre', 'textarea', 'a', 'abbr', 'audio', 'b', 'bdi', 'bdo', 'canvas', 'cite', 'code',
            'data', 'del', 'dfn', 'em', 'i', 'iframe', 'ins', 'kbd', 'label', 'map', 'mark',
            'noscript', 'object', 'output', 'picture', 'q', 'ruby', 's', 'samp', 'small', 'span',
            'strong', 'sub', 'sup', 'svg', 'time', 'u', 'var', 'video', 'EditorLink'
          ]
        }
      ],
      'import-x/extensions': [
        'error',
        'ignorePackages',
        { '': 'never', js: 'never', jsx: 'never', ts: 'never', tsx: 'never' }
      ],
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          args: 'all',
          argsIgnorePattern: '^_',
          caughtErrors: 'all',
          caughtErrorsIgnorePattern: '^_',
          destructuredArrayIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          ignoreRestSiblings: true
        }
      ]
    }
  },
  {
    // Icons are SVG from IconSvg, never a character.
    name: 'buggregator/icons',
    files: ['src/**/*.{vue,ts}'],
    ignores: ['**/*.spec.ts', '**/*.stories.ts', '**/mocks/**', '**/mocks-*/**'],
    plugins: { buggregator: { rules: { 'no-text-icons': noTextIcons } } },
    rules: { 'buggregator/no-text-icons': 'error' }
  },
  {
    // Three looks, one content (#12462): what is outside the shells must not
    // know the look. A new shell adds its folder here.
    name: 'buggregator/look',
    files: ['src/**/*.{vue,ts}'],
    ignores: [
      'src/app/**',
      // Says once that the look is new.
      'src/widgets/ui/shell-calm/**',
      'src/shared/stores/look/**',
      // Tells a canvas to take its colours again.
      'src/shared/lib/skin-colors/**',
      'src/pages/settings/ui/settings-look/**',
      '**/*.spec.ts'
    ],
    plugins: { look: { rules: { 'no-look': noLook } } },
    rules: { 'look/no-look': 'error' }
  },
  {
    // Fields come from the kit (#11754): one look, focus, error and phone size.
    // Its own exceptions: the row of «Go to…» and the steps of an SMTP rule,
    // which are radios drawn as a path.
    name: 'buggregator/fields',
    files: ['src/**/*.vue'],
    ignores: [
      'src/shared/ui/fields/**',
      'src/widgets/ui/command-palette/**',
      'src/pages/smtp-rules/ui/smtp-stage-stepper/**'
    ],
    rules: {
      'vue/no-restricted-html-elements': [
        'error',
        ...['input', 'select', 'textarea'].map((element) => ({
          element,
          message: `Use a field of @/shared/ui/fields instead of <${element}>.`
        }))
      ]
    }
  },
  {
    // Build and screenshot scripts run in Node and print their report.
    name: 'buggregator/node-scripts',
    files: ['scripts/**/*.{js,mjs}', '.storybook/screenshots/**/*.{js,mjs}'],
    languageOptions: { globals: globals.node },
    rules: { 'no-console': 'off' }
  }
)
