import type { MqttTopic } from '../types'

/** Of two records of one topic the one that knows more messages; of equal ones the second. */
export const fresherTopic = (a: MqttTopic, b: MqttTopic) => (a.count > b.count ? a : b)

/** The list with topics that came live; the new ones only where the list holds all there are. */
export const putTopics = (list: MqttTopic[], came: MqttTopic[], withNew: boolean): MqttTopic[] => {
  const left = new Map(came.map((topic) => [topic.id, topic]))
  const next = list.map((topic) => {
    const now = left.get(topic.id)
    left.delete(topic.id)
    return now ? fresherTopic(topic, now) : topic
  })
  return withNew ? [...next, ...left.values()] : next
}
