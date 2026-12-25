import { dropOffer, showOffer, showToast, type ToastOffer } from '../toast'
import { waitingClears, type WaitingClear } from '../waiting-clears'

// How long «Undo» is offered.
export const UNDO_MS = 8000

type Step = {
  // The line: what is gone from the screen.
  message: string
  failure: string
  // Asks the server; false or a throw: it did not do it.
  send: () => Promise<boolean>
  // Asks without waiting for an answer: the page goes away.
  leave: () => void
  // The server has it, or nobody is left to wait for it.
  done: () => void
  giveBack: () => void
  // After it: the list as the server has it.
  reload: () => unknown
  // It takes only what it names (waiting-clears.ts).
  isByIds?: boolean
  // It takes away also what the waiting steps of that kind took: they join its
  // line, or their own «Undo» would give nothing back.
  coversGathered?: boolean
  // Steps of one kind, one soon after the other, stand in one line with one
  // «Undo»: how many things this one took, what the line says of all, and what
  // is said when the server refused some.
  gather?: { count: number; say: (count: number) => string; refused: string }
}

type Line = { steps: Step[]; offer: ToastOffer; waiting: WaitingClear }

let lastId = 0
// The line that takes further steps.
let gathering: Line | null = null

const sendStep = async (step: Step): Promise<boolean> => {
  let ok = false
  try {
    ok = await step.send()
  } catch (e) {
    console.error(e)
  }
  if (ok) step.done()
  return ok
}

const giveBackAll = (steps: Step[]) => {
  // The last one first: each knows the list as it was before it.
  [...steps].reverse().forEach((step) => step.giveBack())
  return steps[0]?.reload()
}

const startLine = (first: Step): Line => {
  const steps = [first]

  const close = () => {
    dropOffer(offer)
    if (gathering === line) gathering = null
  }

  const sendAll = async () => {
    close()
    const answers = await Promise.all(steps.map(sendStep))
    waitingClears.delete(waiting)
    const refused = steps.filter((_, i) => !answers[i])
    if (!refused.length) return
    // A clear among them says more than the deletions it took along.
    const [first] = [...refused.filter(({ gather }) => !gather), ...refused]
    showToast((refused.length > 1 && first.gather?.refused) || first.failure, 4000)
    await giveBackAll(refused)
  }

  let sent: Promise<void> | null = null
  const send = () => (sent ??= sendAll())

  const waiting: WaitingClear = {
    isByIds: first.isByIds,
    send,
    leave: () => {
      waitingClears.delete(waiting)
      if (sent) return
      close()
      steps.forEach((step) => {
        step.done()
        step.leave()
      })
    }
  }
  const offer: ToastOffer = {
    id: ++lastId,
    message: first.message,
    label: 'Undo',
    run: () => {
      waitingClears.delete(waiting)
      close()
      giveBackAll(steps)
    },
    onGone: send
  }
  const line = { steps, offer, waiting }

  waitingClears.add(waiting)
  return line
}

/**
 * A step without a question: it is seen at once, and the server hears of it
 * when the «Undo» line goes, by time, a sign-out or the end of the page. The
 * caller has taken things off the screen already.
 */
export const offerUndo = (step: Step) => {
  if (step.coversGathered && gathering) {
    const { steps, offer, waiting } = gathering
    gathering = null
    steps.push(step)
    waiting.isByIds = step.isByIds
    offer.message = step.message
    showOffer(offer, UNDO_MS)
    return
  }
  if (step.gather && gathering) {
    const { steps, offer } = gathering
    steps.push(step)
    offer.message = step.gather.say(steps.reduce((sum, s) => sum + (s.gather?.count ?? 0), 0))
    showOffer(offer, UNDO_MS)
    return
  }
  const line = startLine(step)
  if (step.gather) gathering = line
  showOffer(line.offer, UNDO_MS)
}
