import type { RouteLocationRaw } from 'vue-router'
import type { ListRow } from '@/shared/ui/row-list'
import type { GenAIChat } from '../types'
import { countOf, formatClock, formatCost, formatTokenSums, modelName } from './format'

/** A chat as a dense row (look Desk); the table of chats has the columns. */
export const chatListRow = (chat: GenAIChat, to: RouteLocationRaw, mark = ''): ListRow => {
  const { time, day } = formatClock(chat.last_at)
  const isOne = chat.calls === 1
  const model = isOne ? modelName(chat.last_call) : chat.models[0].model
  const failed = isOne ? chat.last_error || 'failed' : `${chat.errors} failed`
  return {
    id: chat.id,
    to,
    type: 'chat',
    summary: {
      kind: 'Chat',
      title: chat.prompt || 'prompt not recorded',
      line: [
        model,
        !isOne && countOf(chat.calls, 'call'),
        isOne && formatTokenSums(chat),
        chat.cost_usd !== null && formatCost(chat.cost_usd)
      ]
        .filter(Boolean)
        .join(', '),
      ...(chat.errors > 0 && { state: failed, tone: 'err' as const })
    },
    time: [day, time].filter(Boolean).join(' '),
    timeHint: new Date(chat.last_at).toLocaleString(),
    // «+2 calls»: what the last update brought.
    ...(mark && { tag: { text: mark, tone: 'info' as const } })
  }
}
