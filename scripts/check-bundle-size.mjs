// Fails the build when the first load grows past its budget (audit 2.1, 2.2).
// The first load is what dist/index.html pulls in: the entry script, its
// modulepreloads and the stylesheets. Sizes are raw bytes after minification.
// All looks (#12462) share it: both skins are in the one stylesheet. When a
// shell becomes a chunk of its own, count it here, each look by itself.
import { readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

const DIST = process.argv[2] ?? new URL('../dist/', import.meta.url).pathname
// js 650 -> 680: centrifuge 5.8.0 adds ~46 kB (+9.7 kB gzip) for its reconnect
// and resume-after-sleep fixes; the WebSocket client is needed on every page.
// css 500 -> 505: the sidebar on every page gains a scrolling list, a pinned
// footer, the menu over the page below 1280 px and the named project switcher
// (~3.5 kB raw; was 499.7 kB).
const BUDGET_KB = { js: 680, css: 505 }
// Chunks that only pages other than the feed need.
const LAZY_ONLY = [/@vue-flow/, /^assets\/common-/]

const html = readFileSync(join(DIST, 'index.html'), 'utf8')
const refs = [...html.matchAll(/(?:src|href)="\/(assets\/[^"]+\.(js|css))"/g)].map((m) => ({ path: m[1], kind: m[2] }))

if (!refs.some((r) => r.kind === 'js')) {
  console.error('bundle size: no /assets/*.js in dist/index.html, the check cannot measure the first load')
  process.exit(1)
}

const total = { js: 0, css: 0 }
for (const { path, kind } of refs) total[kind] += statSync(join(DIST, path)).size

const errors = []
for (const kind of ['js', 'css']) {
  const kb = total[kind] / 1000
  console.log(`first load ${kind}, every look: ${kb.toFixed(1)} kB (budget ${BUDGET_KB[kind]} kB)`)
  if (kb > BUDGET_KB[kind]) errors.push(`${kind} is ${kb.toFixed(1)} kB, over the ${BUDGET_KB[kind]} kB budget`)
}
for (const { path } of refs) {
  if (LAZY_ONLY.some((re) => re.test(path))) errors.push(`${path} is loaded on start, it should load with its page`)
}

if (errors.length) {
  console.error(errors.map((e) => `bundle size: ${e}`).join('\n'))
  process.exit(1)
}
