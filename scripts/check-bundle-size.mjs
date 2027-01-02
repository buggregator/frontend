// Fails the build when the first load grows past its budget (audit 2.1, 2.2).
// The first load is what dist/index.html pulls in: the entry script, its
// modulepreloads and the stylesheets. Sizes are raw bytes after minification.
// Each look (#12462) adds the chunk of its shell, loaded before the first page
// with what that chunk needs: every look is counted by itself.
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const DIST = process.argv[2] ?? new URL('../dist/', import.meta.url).pathname
// Each look has its own js limit, what it takes plus 6 kB for the shared parts of
// the cards in the feed (#15219): past it, load the new part with its page
// (`later`, `lazyWindow`) instead of raising the limit.
const BUDGET_KB = {
  js: { 'shell-today': 522, 'shell-calm': 518, 'shell-desk': 446 },
  css: 258
}
const NAMES = { 'shell-today': 'Classic', 'shell-calm': 'Calm', 'shell-desk': 'Desk' }
// CI: the figures as JSON, those of master to compare with, the table for the PR.
const { FIRST_LOAD_JSON, FIRST_LOAD_BASE, FIRST_LOAD_TABLE } = process.env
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
const rows = shells.flatMap(({ name, paths }) => {
  const all = [...new Set([...loaded, ...paths])]
  return ['js', 'css'].map((kind) => {
    const budget = kind === 'js' ? BUDGET_KB.js[name] : BUDGET_KB.css
    const files = all.filter((p) => p.endsWith(`.${kind}`))
    const kb = files.reduce((n, p) => n + statSync(join(DIST, p)).size, 0) / 1000
    console.log(`first load ${kind}, ${name}: ${kb.toFixed(1)} kB in ${files.length} files (budget ${budget} kB)`)
    if (!(kb <= budget)) errors.push(`${name}: ${kind} is ${kb.toFixed(1)} kB, over the ${budget} kB budget`)
    return { name, kind, kb, budget, files: files.length }
  })
})
for (const path of new Set([...loaded, ...shells.flatMap((s) => s.paths)])) {
  if (LAZY_ONLY.some((re) => re.test(path))) errors.push(`${path} is loaded on start, it should load with its page`)
}

if (FIRST_LOAD_JSON) writeFileSync(FIRST_LOAD_JSON, JSON.stringify(rows))
if (FIRST_LOAD_TABLE) {
  const base = FIRST_LOAD_BASE && existsSync(FIRST_LOAD_BASE) ? JSON.parse(readFileSync(FIRST_LOAD_BASE, 'utf8')) : []
  const line = ({ name, kind, kb, budget, files }) => {
    const before = base.find((r) => r.name === name && r.kind === kind)?.kb
    const change = before === undefined ? '' : `${kb < before ? '−' : '+'}${Math.abs(kb - before).toFixed(1)}`
    const left = (budget - kb).toFixed(1)
    return `| ${NAMES[name] ?? name}, ${kind} | ${kb.toFixed(1)} | ${change} | ${files} | ${budget} | ${kb > budget ? `**over by ${(kb - budget).toFixed(1)}**` : left} |`
  }
  const table = ['| kB, minified | this PR | against master | files | limit | left |', '|---|--:|--:|--:|--:|--:|', ...rows.map(line)]
  writeFileSync(FIRST_LOAD_TABLE, ['## First load of each look', '', ...table, ''].join('\n'))
}

if (errors.length) {
  console.error(errors.map((e) => `bundle size: ${e}`).join('\n'))
  process.exit(1)
}
