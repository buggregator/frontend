import type { MqttTopic } from '../types'

// A level of a topic's name. It may be a topic and have topics below it at once.
type Node = { path: string; name: string; topic: MqttTopic | null; topics: number; messages: number; kids: Map<string, Node> }

export type TreeRow = {
  path: string
  // An empty level («/a», «a/») has a name of its own: nothing would be seen.
  name: string
  depth: number
  topic: MqttTopic | null
  // Of a folder: the topics in it and their messages, itself included.
  topics: number
  messages: number
  isFolder: boolean
  isOpen: boolean
}

const node = (path: string, name: string): Node => ({ path, name, topic: null, topics: 0, messages: 0, kids: new Map() })
const byName = new Intl.Collator('en', { numeric: true })

const treeOf = (topics: MqttTopic[]) => {
  const root = node('', '')
  for (const topic of topics) {
    let at = root
    let path = ''
    topic.name.split('/').forEach((name, depth) => {
      path = depth ? `${path}/${name}` : name
      let kid = at.kids.get(name)
      if (!kid) at.kids.set(name, (kid = node(path, name)))
      kid.topics += 1
      kid.messages += topic.count
      at = kid
    })
    at.topic = topic
  }
  return root
}

/** The topics as folders, in one flat list of the rows that are open. */
export const topicRows = (topics: MqttTopic[], isOpen: (path: string) => boolean): TreeRow[] => {
  const rows: TreeRow[] = []
  const walk = ({ kids }: Node, depth: number) => {
    const sorted = [...kids.values()].sort((a, b) => byName.compare(a.name, b.name) || (a.name < b.name ? -1 : 1))
    for (const kid of sorted) {
      const isFolder = kid.kids.size > 0
      const row = {
        path: kid.path, name: kid.name || '(empty)', depth, topic: kid.topic, topics: kid.topics, messages: kid.messages,
        isFolder, isOpen: isFolder && isOpen(kid.path)
      }
      rows.push(row)
      if (row.isOpen) walk(kid, depth + 1)
    }
  }
  walk(treeOf(topics), 0)
  return rows
}

/** The folders a topic is in, from the outside in. */
export const foldersOf = (name: string) => {
  const levels = name.split('/')
  return levels.slice(1).map((_, i) => levels.slice(0, i + 1).join('/'))
}
