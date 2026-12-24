import { describe, expect, it } from 'vitest'
import { filePlace } from './file-place'
import { dumpText } from './plain-text'

describe('dumpText', () => {
  it('reads the markup of a dumper: no tags, no script, entities as they were', () => {
    const dump =
      '<style>pre.sf-dump { color: red }</style><pre class=sf-dump id=sf-dump-1 data-indent-pad="  ">' +
      '<span class=sf-dump-note>array:1</span> [<samp>\n  "<span class=sf-dump-key>a</span>" => "&lt;b&gt; &amp;lt;"\n</samp>]\n' +
      '</pre><script>Sfdump("sf-dump-1")</script>\n'
    expect(dumpText(dump)).toBe('array:1 [ "a" => "<b> &lt;" ]')
  })

  it('leaves tags of a plain string: they are its value', () => {
    expect(dumpText('<b>paid</b>')).toBe('<b>paid</b>')
  })

  it('takes the start of a long one, a cut tag leaves nothing behind', () => {
    const text = dumpText(`<pre class=sf-dump>${'<span class=sf-dump-num>1</span> '.repeat(5000)}</pre>`)
    expect(text).toMatch(/^1 1 1/)
    expect(text).not.toContain('<')
    expect(text.length).toBeLessThan(170)
  })

  it('plain JSON in place of a dump is JSON, null too', () => {
    expect(dumpText({ a: 1 })).toBe('{"a":1}')
    expect(dumpText(null)).toBe('null')
    expect(dumpText(undefined)).toBe('')
  })

  it('takes no time on markup that never closes', () => {
    const from = performance.now()
    dumpText('<pre '.repeat(40_000))
    expect(performance.now() - from).toBeLessThan(200)
  })
})

describe('filePlace', () => {
  it.each([
    ['/var/www/app/src/Cart.php', 27, 'src/Cart.php:27'],
    ['C:\\shop\\src\\Cart.php', undefined, 'src/Cart.php'],
    ['index.php', 3, 'index.php:3'],
    ['', 3, '']
  ])('%s', (file, line, place) => {
    expect(filePlace(file, line)).toBe(place)
  })
})
