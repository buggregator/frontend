// This file has been automatically migrated to valid ESM format by Storybook.
import {fileURLToPath} from "url";

//storybook-tailwind-dark-mode
const config = {
  stories: [
    "../stories/**/*.stories.mdx",
    "../stories/**/*.stories.@(js|jsx|ts|tsx)",
    "../src/**/**/**/*.stories.@(js|jsx|ts|tsx)",
  ],

  addons: ["@storybook/addon-links", "@storybook/addon-docs"],

  framework: {
    name: "@storybook/vue3-vite",
    options: {
    }
  },

  core: {
    builder: {
      name: '@storybook/builder-vite',
    },
  },

  viteFinal: async (config) => {
    config.resolve.alias = {
      ...config.resolve.alias,
      '@/src': fileURLToPath(new URL('../src', import.meta.url)),
    }

    config.css = {
      ...config.css,
      preprocessorOptions: {
        scss: {
          api: 'modern',
          loadPaths: [fileURLToPath(new URL('..', import.meta.url))],
        },
      },
    }

    return config;
  }
};

export default config;
