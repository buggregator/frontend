/**
 * Takes screenshots of Storybook stories for the current PR.
 *
 *   1. Components changed in the PR: the stories beside each changed .vue file,
 *      dark, as the look of today.
 *   2. What every page is drawn with (tokens, Tailwind config, a shell; see
 *      references.mjs): the reference stories, in each skin and each theme.
 *
 * Usage:
 *   node .storybook/screenshots/take-screenshots.mjs [storybook-url] [output-dir] [base-branch]
 *
 * Defaults:
 *   storybook-url = http://localhost:6006
 *   output-dir    = ./screenshots
 *   base-branch   = origin/master
 */

import { execSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs'
import { join, dirname, basename } from 'node:path'
import { chromium } from 'playwright'
import { isThemeStuck, needsReferences, referenceShots } from './references.mjs'

const STORYBOOK_URL = process.argv[2] || 'http://localhost:6006'
const OUTPUT_DIR = process.argv[3] || './screenshots'
const BASE_BRANCH = process.argv[4] || 'origin/master'
const VIEWPORT = { width: 1920, height: 1080 }
const PARALLEL = 3

// Null when git cannot tell.
function getChangedFiles() {
  try {
    const diff = execSync(`git diff --name-only ${BASE_BRANCH}...HEAD`, { encoding: 'utf8' }).trim()
    return diff.split('\n').filter(Boolean)
  } catch {
    console.log('Could not determine changed files from git, falling back to all Screens stories')
    return null
  }
}

function findRelatedStoryFiles(vueFiles) {
  const storyFiles = new Set()

  for (const vueFile of vueFiles) {
    const dir = dirname(vueFile)
    const name = basename(vueFile, '.vue')

    // Check for sibling story file
    const storyPath = join(dir, `${name}.stories.ts`)
    if (existsSync(storyPath)) {
      storyFiles.add(storyPath)
    }
  }

  return [...storyFiles]
}

function readTitles(storyFiles) {
  const titles = new Set()
  for (const file of storyFiles) {
    const match = readFileSync(file, 'utf8').match(/title:\s*["']([^"']+)["']/)
    if (match) titles.add(match[1])
  }
  return titles
}

function componentShots(stories, changedFiles) {
  const titles = changedFiles && readTitles(findRelatedStoryFiles(changedFiles.filter((f) => f.endsWith('.vue'))))
  return stories
    .filter((s) => (titles ? titles.has(s.title) : /^Screens\//i.test(s.title)))
    .map((s) => ({ id: s.id, title: s.title, name: s.name, filename: `${s.id}.png`, query: '', colorScheme: 'dark', scale: 2 }))
}

async function takeShot(browser, shot) {
  const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: shot.scale, colorScheme: shot.colorScheme })
  const page = await context.newPage()
  const path = join(OUTPUT_DIR, shot.filename)

  try {
    const url = `${STORYBOOK_URL}/iframe.html?id=${shot.id}&viewMode=story&shortcuts=false&singleStory=true${shot.query}`
    await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 })
    await page.waitForTimeout(1500)

    // The story only, not the full viewport.
    const root = await page.$('#storybook-root')
    await (root ? root.screenshot({ path }) : page.screenshot({ path, fullPage: true }))
  } finally {
    await context.close()
  }
}

async function main() {
  mkdirSync(OUTPUT_DIR, { recursive: true })
  const saveManifest = (entries) => writeFileSync(join(OUTPUT_DIR, 'manifest.json'), JSON.stringify(entries, null, 2))

  let stories
  try {
    const data = await (await fetch(`${STORYBOOK_URL}/index.json`)).json()
    stories = Object.values(data.entries || data.stories || {}).filter((s) => s.type === 'story')
  } catch {
    console.error('Could not fetch stories index. Is Storybook running?')
    process.exit(1)
  }

  const changedFiles = getChangedFiles()
  const queue = [
    ...componentShots(stories, changedFiles),
    ...(changedFiles && needsReferences(changedFiles) ? referenceShots(stories) : [])
  ]
  if (queue.length === 0) {
    console.log('No story belongs to the changed files. Nothing to screenshot.')
    return saveManifest([])
  }

  console.log(`Taking ${queue.length} screenshots...`)
  const order = queue.map((shot) => shot.filename)
  const manifest = []
  const hashes = {}
  const browser = await chromium.launch()
  const work = async () => {
    for (let shot; (shot = queue.shift()); ) {
      const { id, title, name, filename } = shot
      const label = `${title} / ${name}`
      try {
        await takeShot(browser, shot)
        console.log(`  ✓ ${label}`)
        hashes[filename] = createHash('sha1').update(readFileSync(join(OUTPUT_DIR, filename))).digest('hex')
        manifest.push({ id, title, name, filename, label })
      } catch (err) {
        console.error(`  ✗ ${label}: ${err.message}`)
      }
    }
  }
  await Promise.all(Array.from({ length: PARALLEL }, work))
  await browser.close()

  manifest.sort((a, b) => order.indexOf(a.filename) - order.indexOf(b.filename))
  saveManifest(manifest)
  console.log(`Done. ${manifest.length} screenshots saved to ${OUTPUT_DIR}/`)

  if (isThemeStuck(hashes)) {
    console.error('Every light reference equals its dark one: the theme did not switch.')
    process.exit(1)
  }
}

main()
