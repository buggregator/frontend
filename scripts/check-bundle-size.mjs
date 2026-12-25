// Fails the build when the first load grows past its budget (audit 2.1, 2.2).
// The first load is what dist/index.html pulls in: the entry script, its
// modulepreloads and the stylesheets. Sizes are raw bytes after minification.
// Each look (#12462) adds the chunk of its shell, loaded before the first page
// with what that chunk needs: every look is counted by itself.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

const DIST = process.argv[2] ?? new URL('../dist/', import.meta.url).pathname
// js 680 -> 630: dates without moment took 62 kB off every look (the largest,
// Desk, was 679.5 kB and is 617.8 kB). What grows past this loads with its page.
// css 500 -> 505: the sidebar on every page gains a scrolling list, a pinned
// footer, the menu over the page below 1280 px and the named project switcher
// (~3.5 kB raw; was 499.7 kB).
const BUDGET_KB = { js: 630, css: 505 }
// Chunks that only pages other than the feed need.
const LAZY_ONLY = [/@vue-flow/, /^assets\/common-/]

const html = readFileSync(join(DIST, 'index.html'), 'utf8')
const refs = [...html.matchAll(/(?:src|href)="\/(assets\/[^"]+\.(js|css))"/g)].map((m) => ({ path: m[1], kind: m[2] }))

if (!refs.some((r) => r.kind === 'js')) {
  console.error('bundle size: no /assets/*.js in dist/index.html, the check cannot measure the first load')
  process.exit(1)
}

// How Vite writes a lazy import into the entry: the list of files once, and by
// each import the numbers of those it needs.
const shells = refs
  .filter((r) => r.kind === 'js')
  .flatMap(({ path }) => {
    const code = readFileSync(join(DIST, path), 'utf8')
    const files = JSON.parse(code.match(/m\.f=(\[[^\]]*\])/)?.[1] ?? '[]')
    // import("./shell-x-hash.js").then(m=>…),__vite__mapDeps([0,1])
    const imports = code.matchAll(/import\([`"']\.\/((shell-[a-z]+)-[^"'`]+)[`"']\)(?:(?!import\().){0,400}?__vite__mapDeps\(\[([\d,]*)\]\)/gs)
    return [...imports].map(([, file, name, needs]) => ({
      name,
      paths: [`assets/${file}`, ...needs.split(',').filter(Boolean).map((i) => files[Number(i)])]
    }))
  })
// Every shell of the source, by its component: one that is not found would grow
// unseen.
const UI = new URL('../src/widgets/ui/', import.meta.url).pathname
const missing = readdirSync(UI)
  .filter((dir) => dir.startsWith('shell-') && existsSync(join(UI, dir, `${dir}.vue`)))
  .filter((dir) => !shells.some((s) => s.name === dir))
if (missing.length) {
  console.error(`bundle size: no chunk of ${missing.join(', ')} in the entry script, the check cannot measure that look`)
  process.exit(1)
}

const errors = []
const loaded = new Set(refs.map((r) => r.path))
for (const { name, paths } of shells) {
  const all = new Set([...loaded, ...paths])
  for (const kind of ['js', 'css']) {
    const kb = [...all].filter((p) => p.endsWith(`.${kind}`)).reduce((n, p) => n + statSync(join(DIST, p)).size, 0) / 1000
    console.log(`first load ${kind}, ${name}: ${kb.toFixed(1)} kB (budget ${BUDGET_KB[kind]} kB)`)
    if (kb > BUDGET_KB[kind]) errors.push(`${name}: ${kind} is ${kb.toFixed(1)} kB, over the ${BUDGET_KB[kind]} kB budget`)
  }
}
for (const path of new Set([...loaded, ...shells.flatMap((s) => s.paths)])) {
  if (LAZY_ONLY.some((re) => re.test(path))) errors.push(`${path} is loaded on start, it should load with its page`)
}

if (errors.length) {
  console.error(errors.map((e) => `bundle size: ${e}`).join('\n'))
  process.exit(1)
}
