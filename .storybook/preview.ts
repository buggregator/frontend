import 'highlight.js/lib/common';
import { setup } from '@storybook/vue3-vite';
import type { Preview } from '@storybook/vue3-vite'
import {createPinia} from 'pinia';
import "../src/assets/index.css";
import "./stories.css"
import {createAppRouter} from "../src/app/router";
import {LOOK_DEFAULT, LOOK_SKINS, type Look} from "../src/shared/stores/look";
import {showIconSet} from "../src/shared/ui/icon-svg";

const skinOf = (look: unknown) => LOOK_SKINS[(look as Look) ?? LOOK_DEFAULT]

const preview: Preview = {
  // The icons of the look are there before the story is drawn.
  loaders: [({ globals }) => showIconSet(skinOf(globals?.look))],
  decorators: [
    (_, { parameters, globals }) => {
      const html = window?.document?.querySelector('html');

      if (html) {
        const bgOptions = parameters?.backgrounds?.options || {}
        const allThemes = Object.values(bgOptions) as Array<{ name: string; value: string; class: string }>
        const themeClassNames = allThemes.map(({ class: className }) => className)

        const oldClasses = html.classList.value
          .trim()
          .split(' ')
          .filter((className) => themeClassNames.includes(className))
          .filter(Boolean)
        const selectedValue = globals?.backgrounds?.value
        const newClass = allThemes.find(({ value }) => selectedValue === value)?.class

        if (newClass) {
          if (oldClasses.length) {
            html.classList.remove(...oldClasses)
          }

          html.classList.add(newClass)
        }
      }

      // The skin of the look picked in the toolbar, as index.html does in the app.
      if (html) html.dataset.skin = skinOf(globals?.look)

      // In Storybook iframe, sidebar is not position:fixed — it's a flex child.
      // sidebar-collapsed/navbar-fixed classes add left offsets meant for fixed sidebar,
      // causing double-shifting. Force sidebar expanded and non-fixed header in Storybook.
      html?.classList.remove('sidebar-collapsed', 'navbar-fixed')
      window?.localStorage?.setItem('sidebar_collapsed', 'false')
      window?.localStorage?.setItem('navbar', 'false')

      return { template: '<story/>' };
    }
  ],

  parameters: {
    actions: {argTypesRegex: "^on[A-Z].*"},
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/,
      },
    },
    backgrounds: {
      options: {
        light: {
          name: 'Light',
          value: '#f9fafb',
          class: 'light'
        },
        dark: {
          name: 'Dark',
          value: '#111827',
          class: 'dark'
        }
      }
    },
  },

  globalTypes: {
    look: {
      description: 'Look of the app',
      toolbar: {
        title: 'Look',
        icon: 'paintbrush',
        items: [
          { value: 'today', title: 'Classic' },
          { value: 'a', title: 'Calm' },
          { value: 'b', title: 'Desk' },
        ],
        dynamicTitle: true,
      },
    },
  },

  initialGlobals: {
    look: LOOK_DEFAULT,
    backgrounds: {
      value: '#111827'
    }
  }
};


const pinia = createPinia();
const router = createAppRouter();

setup((app) => {
  app.use(pinia)
  app.use(router)
})

export default preview;
