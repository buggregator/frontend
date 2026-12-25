import { dropToast, showToast, showToastAfterAction } from '../toast'
import { waitingClears } from '../waiting-clears'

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
  giveBack: () => unknown
}

/**
 * A step without a question: it is seen at once, and the server hears of it
 * when the «Undo» line goes, by time, another notice, a sign-out or the end of
 * the page. The caller has taken things off the screen already.
 */
export const offerUndo = ({ message, failure, send: ask, leave: askAndLeave, done, giveBack }: Step) => {
  const sendNow = async () => {
    let ok = false
    try {
      ok = await ask()
    } catch (e) {
      console.error(e)
    }
    waitingClears.delete(waiting)
    if (ok) {
      done()
      return
    }
    showToastAfterAction(failure, 4000)
    await giveBack()
  }

  let sent: Promise<void> | null = null
  const send = () => {
    if (!sent) {
      sent = sendNow()
      dropToast(undo)
    }
    return sent
  }

  const leave = () => {
    waitingClears.delete(waiting)
    if (sent) return
    dropToast(undo)
    done()
    askAndLeave()
  }

  const waiting = { send, leave }
  const undo = {
    label: 'Undo',
    run: () => {
      waitingClears.delete(waiting)
      giveBack()
    },
    onGone: send
  }

  waitingClears.add(waiting)
  showToast(message, UNDO_MS, undo)
}
