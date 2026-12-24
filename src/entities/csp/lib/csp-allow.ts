import type { CspReport } from '../types'
import { ruleFamily } from './csp-report'

// How to allow one inline script and nothing else: its hash in the policy.

// Browsers send the first 40 UTF-16 units: a shorter sample is the whole code,
// but Chromium cuts the spaces around it, which the hash of a policy counts. A
// report cannot tell if there were any: the card says so.
const SAMPLE_MAX = 40

/** The code of a blocked `<script>` or `<style>`, if the report has all of it. */
export const wholeInlineCode = ({ blocked, directive, sample = '' }: CspReport): string =>
  blocked === 'inline' && /^(?:script|style)-src-elem$/.test(directive ?? '') && sample.length < SAMPLE_MAX ? sample : ''

const readPolicy = (policy = '') =>
  new Map(
    policy
      .split(';')
      .map((rule) => rule.trim().split(/\s+/))
      .filter(([name]) => name)
      // Of a rule written twice browsers take the first, a Map the last.
      .reverse()
      .map(([name, ...sources]) => [name.toLowerCase(), sources])
  )

/** The rule as it should be: «script-src 'self' 'sha256-…'». Empty when it cannot be told. */
export const allowLine = async (report: CspReport, subtle: SubtleCrypto | null = globalThis.crypto?.subtle ?? null): Promise<string> => {
  const code = wholeInlineCode(report)
  if (!code || !subtle) return ''
  const digest = new Uint8Array(await subtle.digest('SHA-256', new TextEncoder().encode(code)))
  const hash = `'sha256-${btoa(String.fromCharCode(...digest))}'`

  const rules = readPolicy(report.policy)
  const family = ruleFamily(report.directive)
  const own = [report.directive ?? '', family].find((name) => rules.has(name))
  const sources = rules.get(own ?? 'default-src') ?? []
  return [own ?? family, ...sources.filter((source) => source.toLowerCase() !== "'none'"), hash].join(' ')
}
