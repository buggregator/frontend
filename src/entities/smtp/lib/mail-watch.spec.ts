import { describe, expect, it } from 'vitest'
import { watchContents, watchDocument, watchExcerpt } from './mail-watch'

describe('a mail on the watch', () => {
  it('the notification begins with the text in one run, else with the words of the HTML', () => {
    expect(watchExcerpt({ text: ' Hi,\r\n\r\nyour parcel ', html: '<p>x</p>' }, '')).toBe('Hi, your parcel')
    expect(watchExcerpt({ text: '', html: '<style>p{}</style><p>One</p><p>Two<br>three</p>' }, 'w')).toBe('One Two three')
    expect(watchExcerpt({ text: '', html: '' }, '<b>Shipped</b>')).toBe('Shipped')
    expect(watchExcerpt({ text: 'a'.repeat(900), html: '' }, '')).toHaveLength(200)
  })

  it('counts what is in it', () => {
    expect(watchContents('<a href="/x">x</a><a>no address</a>')).toBe('1 link, no images.')
    expect(watchContents('<img src="a"><img src="b">')).toBe('No links, 2 images.')
  })

  // The sender picks the name and the subject: they are text, not markup.
  it('escapes the sender and the subject', () => {
    const page = watchDocument({ from: '<img src=x>', subject: 'A & "B" </bgr-mail>', time: '11:05', html: '<b>Hi</b>' })
    const { body } = new DOMParser().parseFromString(page, 'text/html')
    expect(body.querySelector('img')).toBeNull()
    expect(body.querySelector('bgr-from')?.textContent).toBe('<img src=x>')
    expect(body.querySelector('bgr-subject')?.textContent).toBe('A & "B" </bgr-mail>')
    expect(body.querySelector('bgr-mail > b')?.textContent).toBe('Hi')
  })

  it('a stray closing tag of the sender does not end the mail', () => {
    const page = watchDocument({ from: 'a', subject: 'b', time: '', html: '</div></td></body>One<p>Two</p>' }, true)
    const { body } = new DOMParser().parseFromString(page, 'text/html')
    expect(body.querySelector('bgr-scroll[data-end] > bgr-mail')?.textContent).toContain('OneTwo')
    expect(body.querySelector('bgr-time')).toBeNull()
  })
})
