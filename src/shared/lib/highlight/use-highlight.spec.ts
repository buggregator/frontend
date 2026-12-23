import { describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { escapeHtml, MAX_HIGHLIGHTED, useHighlight, useHighlightLines } from './use-highlight'

describe('useHighlight', () => {
  it('shows escaped plain text first, then the highlighted code once highlight.js is loaded', async () => {
    const { html, className } = useHighlight(ref('{"a": "<b>"}'), ref('json'))
    expect(html.value === escapeHtml('{"a": "<b>"}') || html.value.includes('hljs-')).toBe(true)

    await vi.waitFor(() => expect(html.value).toContain('<span class="hljs-'))
    expect(html.value).not.toContain('<b>')
    expect(className.value).toBe('hljs json')
  })

  it('uses the bundled languages as soon as the highlighter is there', async () => {
    for (const lang of ['json', 'html', 'xml', 'sql', 'bash', 'php', 'javascript', 'css', 'yaml', 'python', 'go', 'ini', 'dotenv', 'properties', 'http', 'plaintext']) {
      const { active } = useHighlight(ref('x'), ref(lang))
      await vi.waitFor(() => expect(active.value).toBe(lang))
    }
  })

  it('shows plain text until a rarer language is loaded, then switches to it', async () => {
    const { active } = useHighlight(ref('puts 1'), ref('ruby'))
    expect(active.value).toBe('plaintext')
    await vi.waitFor(() => expect(active.value).toBe('ruby'))
  })

  it('falls back to plain text for a language highlight.js does not know', async () => {
    const { active, className } = useHighlight(ref('x'), ref('no-such-language'))
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(active.value).toBe('plaintext')
    expect(className.value).toBe('hljs plaintext')
  })

  it('follows a language change', async () => {
    const source = ref('json')
    const { active } = useHighlight(ref('select 1'), source)
    source.value = 'sql'
    await vi.waitFor(() => expect(active.value).toBe('sql'))
  })

  const highlighted = async (code: string, language: string) => {
    const { html, active } = useHighlight(ref(code), ref(language))
    await vi.waitFor(() => expect(active.value).toBe(language))
    return html.value
  }

  it('colours keys, values and comments of .env and .properties', async () => {
    const html = await highlighted('# note\nAPP_URL=http://a:1/#x # local\nsentry.debug = true', 'dotenv')
    expect(html).toContain('<span class="hljs-comment"># note</span>')
    expect(html).toContain('<span class="hljs-attr">APP_URL</span>=<span class="hljs-string">http://a:1/#x</span>')
    expect(html).toContain('<span class="hljs-comment"># local</span>')
    expect(html).toContain('<span class="hljs-attr">sentry.debug</span> = <span class="hljs-literal">true</span>')
  })

  it('colours HTTP headers with and without a start line, and leaves the body plain', async () => {
    const html = await highlighted('POST /a HTTP/1.1\nHost: b\n\nKey: <v>', 'http')
    expect(html).toContain('<span class="hljs-keyword">POST</span>')
    expect(html).toContain('<span class="hljs-attribute">Host</span>: <span class="hljs-string">b</span>')
    expect(html.endsWith('\n\nKey: &lt;v&gt;')).toBe(true)
    expect(await highlighted('X-A: 1', 'http')).toContain('hljs-attribute')
  })

  it('gives one HTML string per line; a comment over two lines keeps its colour', async () => {
    const lines = useHighlightLines(ref(['/* a\n', 'b */', '', '$c = 1;']), ref('php'))
    expect(lines.value).toHaveLength(4)
    await vi.waitFor(() => expect(lines.value[1]).toBe('<span class="hljs-comment">b */</span>'))
    expect(lines.value).toHaveLength(4)
    expect(lines.value[2]).toBe('')
  })

  it('keeps the text as it is where highlight.js would add a line break', async () => {
    const code = 'a[\nb { color: red }\n'
    const { html, active } = useHighlight(ref(code), ref('css'))
    const lines = useHighlightLines(ref(code.split('\n')), ref('css'))
    await vi.waitFor(() => expect(active.value).toBe('css'))
    expect(html.value).toBe(escapeHtml(code))
    expect(lines.value).toHaveLength(3)
  })

  it('leaves very long code plain: highlighting it would freeze the page', async () => {
    const { html } = useHighlight(ref('1'.repeat(MAX_HIGHLIGHTED + 1)), ref('json'))
    const short = useHighlight(ref('1'), ref('json'))
    await vi.waitFor(() => expect(short.html.value).toContain('hljs-number'))
    expect(html.value).not.toContain('<span')
  })

  it('escapes the characters that would make markup', () => {
    expect(escapeHtml(`<a href="x">'&'</a>`)).toBe('&lt;a href=&quot;x&quot;&gt;&#x27;&amp;&#x27;&lt;/a&gt;')
  })
})
