import type { Check, CheckKey } from '../types'

// Over HTTP a series is «shop: PHPStan»: the name of the report's address, and
// the tool. Over a port it is only the tool or the suite, no project is known.
export const checkName = ({ series }: Pick<Check, 'series'>): { group: string; name: string } => {
  const at = series.indexOf(': ')
  if (at <= 0) return { group: '', name: series }
  const [group, name] = [series.slice(0, at), series.slice(at + 2)]
  // JUnit names no tool, only the suite, which is mostly the project again.
  return { group, name: name === group || name === 'tests' ? 'Tests' : name }
}

export const checkId = ({ project, plugin, series }: CheckKey) => [project, plugin, series].join('/')

export type CheckGroup = { id: string; title: string; checks: Check[] }

/** By the name in the address of the report, and by project when there are several. */
export const checkGroups = (checks: Check[], projectName: (key: string) => string): CheckGroup[] => {
  const isMany = new Set(checks.map((c) => c.project)).size > 1
  const groups = new Map<string, CheckGroup>()
  for (const check of checks) {
    const { group } = checkName(check)
    const id = JSON.stringify([isMany ? check.project : '', group])
    const title = [isMany && projectName(check.project), group].filter(Boolean).join(' / ')
    if (!groups.has(id)) groups.set(id, { id, title, checks: [] })
    groups.get(id)!.checks.push(check)
  }
  const list = [...groups.values()]
  // One group without a name needs no title; beside named ones it does.
  return list.map((g) => ({ ...g, title: g.title || (list.length > 1 ? 'Without a project name' : '') }))
}
