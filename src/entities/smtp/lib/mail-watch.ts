import { plainCountOf } from '@/shared/lib/formats/count-text'
import type { SMTP } from '../types'

// A mail on the wrist (design #13593). The watch is laid out in the points of
// its screen and scaled as a whole, so lines break the same at any width.

export type WatchSize = '41' | '45'

// Points of the screens: Apple Tech Talk 10884.
export const WATCHES: Record<WatchSize, { width: number; height: number }> = {
  '41': { width: 176, height: 215 },
  '45': { width: 198, height: 242 }
}

export const WATCH_OPTIONS = (Object.keys(WATCHES) as WatchSize[]).map((value) => ({
  value,
  label: `${value} mm`
}))

// Around the screen: the case, the crown at the side, the strap above and below.
export const WATCH_AROUND = { width: 34, height: 114 }

const parse = (html: string) => new DOMParser().parseFromString(html, 'text/html')

const inOneRun = (text: string) => text.replace(/\s+/g, ' ').trim()

const htmlText = (html: string) => {
  const { body } = parse(html)
  body.querySelectorAll('style, script, title').forEach((el) => el.remove())
  // Words of two lines or cells do not stick together.
  body.querySelectorAll('br, p, div, td, li, h1, h2, h3').forEach((el) => el.append(' '))
  body.querySelectorAll('br').forEach((el) => el.replaceWith(' '))
  return inOneRun(body.textContent ?? '')
}

const EXCERPT = 200

/** The beginning of the mail, as a notification shows it. */
export const watchExcerpt = ({ text, html }: Pick<SMTP, 'text' | 'html'>, watchHtml: string) =>
  (inOneRun(text ?? '') || htmlText(html || watchHtml)).slice(0, EXCERPT)

const count = (n: number, word: string) => (n ? plainCountOf(n, word) : `no ${word}s`)

/** «1 link, no images.» */
export const watchContents = (html: string) => {
  const { body } = parse(html)
  const words = `${count(body.querySelectorAll('a[href]').length, 'link')}, ${count(body.querySelectorAll('img').length, 'image')}.`
  return words[0].toUpperCase() + words.slice(1)
}

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }
const escapeHtml = (text: string) => text.replace(/[&<>"]/g, (c) => ESCAPES[c])

export type WatchMail = { from: string; subject: string; time: string; html: string }

// Near the watch's own font in width, on every system.
export const WATCH_FONT = "-apple-system,'Helvetica Neue',Arial,sans-serif"

// The mail runs no scripts, so nothing in the frame can tell the page its
// height or be scrolled by it. Styles do both: the scroll mark is the
// scrollbar of the frame, and a reversed column starts at its end. The head is
// the watch's: a light mail does not colour it.
// Tags of our own: a stray </div> of the sender does not close them.
const STYLES = `<style>
html,body{overflow:hidden;background:#000;color:#fff}
bgr-scroll{box-sizing:border-box;display:flex;flex-direction:column;height:100vh;overflow:hidden auto;scrollbar-gutter:stable;padding:48px 3px 0 13px;font:15px/1.27 ${WATCH_FONT};outline-offset:-3px}
bgr-scroll:focus-visible{outline:2px solid #93c5fd;border-radius:40px}
bgr-scroll[data-end]{flex-direction:column-reverse}
bgr-scroll::-webkit-scrollbar{width:10px;background:#000}
bgr-scroll::-webkit-scrollbar-track{margin:46px 0 calc(100vh - 88px);border-right:5px solid transparent;border-radius:3px 8px 8px 3px;background:#3c4048 padding-box}
bgr-scroll::-webkit-scrollbar-thumb{border-right:5px solid transparent;border-radius:3px 8px 8px 3px;background:#fff padding-box}
@supports not selector(::-webkit-scrollbar){bgr-scroll{padding-right:13px;scrollbar-gutter:auto;scrollbar-width:none}}
bgr-mail{display:block;flex:none;min-height:calc(100vh - 48px);box-sizing:border-box;padding-bottom:34px;overflow-wrap:anywhere}
bgr-head{display:block;margin:-48px -3px 9px -13px;padding:48px 3px 0 13px;background:#000;color:#fff}
bgr-head::after{display:block;margin-top:9px;border-bottom:1px solid #33363d;content:""}
bgr-from,bgr-time{display:block;color:#a8adb8;font-size:13px}
bgr-subject{display:block;margin-top:1px;font-weight:650}
bgr-mail a{color:#7db8ff;text-underline-offset:2px}
bgr-mail img{max-width:100%;height:auto}
</style>`

/** The open mail for the sandboxed frame; `atEnd`: scrolled to its end. */
export const watchDocument = ({ from, subject, time, html }: WatchMail, atEnd = false) =>
  `${STYLES}<bgr-scroll tabindex="0" role="group" aria-label="The mail on the watch"${atEnd ? ' data-end' : ''}><bgr-mail>` +
  `<bgr-head><bgr-from>${escapeHtml(from)}</bgr-from><bgr-subject>${escapeHtml(subject)}</bgr-subject>` +
  `${time ? `<bgr-time>Today, ${escapeHtml(time)}</bgr-time>` : ''}</bgr-head>${html}`
