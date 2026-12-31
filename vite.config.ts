import { fileURLToPath, URL } from 'node:url'
import vue from '@vitejs/plugin-vue'
import { defineConfig, type Plugin } from 'vite'

const isDev = () => {
  return process.env.NODE_ENV === 'dev';
}

const devPlugins = async (): Promise<Plugin[]> => {
  if (!isDev()) return [];
  const { analyzer } = await import('vite-bundle-analyzer');
  const vueDevTools = (await import('vite-plugin-vue-devtools')).default;
  return [analyzer() as Plugin, vueDevTools() as Plugin];
}

// MOCK_UPDATE=1 yarn dev: a fake server for the self-update UI
// (scripts/dev-update-mock.mjs). Dev server only, never in a build.
const mockPlugins = async (): Promise<Plugin[]> => {
  if (!process.env.MOCK_UPDATE) return [];
  const { devUpdateMock } = await import('./scripts/dev-update-mock.mjs');
  return [devUpdateMock()];
}

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    vue(),
    ...await devPlugins(),
    ...await mockPlugins(),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    }
  },
  css: {
    preprocessorOptions: {
      scss: {
        loadPaths: [fileURLToPath(new URL('.', import.meta.url))],
      },
    },
  },
  server: {
    host: 'localhost',
    port: 3000,
    watch: {
      usePolling: !!process.env.CHOKIDAR_USEPOLLING,
    },
  },
  build: {
    rollupOptions: {
      treeshake: {
        // dagre's package has no `sideEffects` field, so Rollup kept it (and
        // the vue-flow chunk it sits in) on the feed's first load just because
        // the profiler and Sentry entity barrels import the graph helpers. It
        // has no side effects at import time.
        moduleSideEffects: (id: string) => !id.includes('node_modules/@dagrejs'),
      },
      output: {
        // A shell's chunk has its name: scripts/check-bundle-size.mjs counts
        // the first load of each look by it. Named by the shell's component:
        // Rollup leaves facadeModuleId empty when other chunks import from it.
        chunkFileNames: ({ moduleIds }) => {
          const shell = moduleIds
            .map((id) => id.match(/\/widgets\/ui\/(shell-[a-z]+)\/\1\.vue(\?|$)/)?.[1])
            .find(Boolean);
          // Its own file is called «build» by default.
          const client = moduleIds.some((id) => id.includes('/node_modules/centrifuge/'));
          return `assets/${shell ?? (client ? 'centrifuge' : '[name]')}-[hash].js`;
        },
        manualChunks(id: string) {
          // Only vue-flow's JS: its stylesheet is imported by the profiler
          // graph, and a CSS module in this chunk made the feed preload the
          // whole 198 kB chunk just for 6 kB of styles.
          if (
            (id.includes('node_modules/@vue-flow') || id.includes('node_modules/@dagrejs')) &&
            !id.endsWith('.css')
          ) {
            return '@vue-flow';
          }

          if (id.includes('node_modules/vue/') || id.includes('node_modules/@vue/')) {
            return '@vue';
          }

          // Both are on the feed: a page that needs one of them alone would
          // split the first load into one more file.
          if (/\/shared\/ui\/event-(tag|tile)\/.*\.(vue|ts)$/.test(id)) {
            return 'event-tag';
          }
        },
      },
    },
  },
})
