import { describe, expect, it } from 'vitest'
import { nextTick, ref } from 'vue'
import { createArgsEditor } from './args-editor'
import { drawSchema, parseField, parseJson } from './schema-form'

const schema = {
  type: 'object',
  properties: {
    limit: { type: 'integer', minimum: 1, maximum: 100, default: 5 },
    status: { $ref: '#/$defs/Status' },
    note: { anyOf: [{ type: 'string' }, { type: 'null' }], description: 'For the parcel' },
    gift: { type: 'boolean' },
    where: { type: 'object', properties: { city: { type: 'string' } } },
    either: { type: ['string', 'number'] }
  },
  required: ['status'],
  $defs: { Status: { enum: ['PAID', 'NEW'], description: 'Order status' } }
}
const field = (name: string) => drawSchema(schema).fields!.find((f) => f.name === name)!

describe('drawSchema', () => {
  it('what must be there comes first; each kind has its field, the rest is JSON', () => {
    const { fields } = drawSchema(schema)
    expect(fields!.map((f) => [f.name, f.kind])).toEqual([
      ['status', 'choice'], ['limit', 'integer'], ['note', 'text'], ['gift', 'choice'], ['where', 'json'], ['either', 'json']
    ])
    expect(field('status').options).toEqual([{ value: '"PAID"', label: 'PAID' }, { value: '"NEW"', label: 'NEW' }])
  })
  it('the hint says the limits and what happens without it', () => {
    expect(field('limit').hint).toBe('A whole number, 1 to 100, without it: 5')
    expect(field('note').hint).toBe('For the parcel. May be null')
  })
  it('no arguments is a form without fields', () => {
    expect(drawSchema({ type: 'object', properties: {} }).fields).toEqual([])
  })
  it.each([
    [null], [{ type: 'string' }], [{ anyOf: [{ type: 'object' }] }], [{ type: 'object', additionalProperties: { type: 'string' } }],
    [{ $ref: 'https://example.com/schema' }]
  ])('%j is not drawn, and says why', (given) => {
    expect(drawSchema(given)).toMatchObject({ fields: null, why: expect.stringMatching(/schema/) })
  })
  it('a schema that leads to itself does not hang', () => {
    expect(drawSchema({ $ref: '#/$defs/A', $defs: { A: { $ref: '#/$defs/A' } } }).fields).toBeNull()
  })
})

it('a number is never sent changed', () => {
  expect(parseField('integer', '9007199254740993').error).toContain('Too long')
  expect(parseField('integer', '1.5').error).toContain('whole')
  expect(parseField('number', '0x10').error).toContain('not a number')
  expect(parseField('number', '-1.50')).toEqual({ value: -1.5, error: '' })
  expect(parseField('json', '{"id": 9007199254740993}').error).toContain('too long')
})

it.each(['12345678901.123456789', '1e-400', '1e400', '100000000000000.123', '9007199254740993'])('%s is not sent, nor inside JSON', (text) => {
  expect(parseField('number', text).error).toContain('Too long')
  expect(parseJson(`{"a": [${text}]}`).error).toContain('too long')
})
it.each(['1.50', '0.1', '-0.0', '1e21', '15E-1', '1000000', '0', '9007199254740992', '1.7976931348623157e308', '5e-324'])('%s is sent', (text) => {
  expect(parseField('number', text)).toEqual({ value: Number(text), error: '' })
  expect(parseJson(`{"12345678901.123456789": ${text}, "b": "1e-400 \\" 1e-400"}`).error).toBe('')
})
it('a very long text in JSON is no trouble', () => {
  expect(parseJson(JSON.stringify({ note: 'x'.repeat(20_000_000) })).error).toBe('')
})

describe('createArgsEditor', () => {
  const edit = (given: unknown = schema) => {
    const at = ref(given)
    const editor = createArgsEditor(() => at.value)
    const type = (name: string, text: string) => editor.type(editor.fields.find((f) => f.name === name)!, text)
    const shown = (name: string) => editor.fields.find((f) => f.name === name)!
    return { at, editor, type, shown }
  }

  it('keeps one value on the way to JSON and back, with what has no field', () => {
    const { editor, type, shown } = edit()
    type('status', '"PAID"')
    type('limit', '2')
    expect(editor.switchTo('json')).toBe(true)
    expect(JSON.parse(editor.state.json)).toEqual({ status: 'PAID', limit: 2 })
    editor.state.json = '{"status": "PAID", "limit": "two", "extra": [1]}'
    expect(editor.switchTo('form')).toBe(true)
    expect(editor.others).toEqual(['extra'])
    expect(shown('limit')).toMatchObject({ kind: 'json', text: '"two"' })
    expect(editor.read()).toEqual({ status: 'PAID', limit: 'two', extra: [1] })
  })
  it('a field shown as JSON stays one while it is typed in', () => {
    const { editor, type, shown } = edit()
    editor.switchTo('json')
    editor.state.json = '{"note": 5}'
    editor.switchTo('form')
    type('note', '"five"')
    expect(shown('note')).toMatchObject({ kind: 'json', text: '"five"' })
    expect(editor.state.value.note).toBe('five')
  })
  it('what cannot be read is neither sent nor lost by a switch', () => {
    const { editor, type, shown } = edit()
    type('status', '"PAID"')
    type('where', '{"city":')
    expect(editor.switchTo('json')).toBe(false)
    expect(editor.read()).toBeNull()
    expect(shown('where').text).toBe('{"city":')
    type('where', '{"city":"Riga"}')
    expect(editor.read()).toEqual({ status: 'PAID', where: { city: 'Riga' } })
  })
  it('says what is missing after a try; an emptied field is left out', () => {
    const { editor, type, shown } = edit()
    expect(shown('status').error).toBe('')
    expect(editor.read()).toBeNull()
    expect(shown('status').error).toContain('must be there')
    type('status', '"NEW"')
    type('note', 'x')
    type('note', '')
    expect(editor.read()).toEqual({ status: 'NEW' })
  })
  it('the JSON may leave out what must be there, but it is an object', () => {
    const { editor } = edit()
    editor.switchTo('json')
    expect(editor.read()).toEqual({})
    editor.state.json = '[1]'
    expect(editor.read()).toBeNull()
    expect(editor.jsonError).toContain('an object')
  })
  it('a new schema keeps the value; one that cannot be drawn gives the JSON', async () => {
    const { at, editor, type } = edit()
    type('limit', '7')
    at.value = { type: 'object', properties: { limit: { type: 'string' } } }
    await nextTick()
    expect(editor.fields).toMatchObject([{ name: 'limit', kind: 'json', text: '7' }])
    at.value = { anyOf: [] }
    await nextTick()
    expect(editor.state).toMatchObject({ mode: 'json', json: '{\n  "limit": 7\n}' })
  })
  it.each(['constructor', 'toString', '__proto__'])('an argument may be called %s', (name) => {
    const { editor, type } = edit(JSON.parse(`{"type":"object","properties":{"${name}":{"type":"string"}},"required":["${name}"]}`))
    expect(editor.fields[0].text).toBe('')
    expect(editor.read()).toBeNull()
    type(name, 'x')
    expect(JSON.stringify(editor.read())).toBe(`{"${name}":"x"}`)
  })
  it('what is half typed stays under a new schema, and is not sent', async () => {
    const { at, editor, type, shown } = edit()
    type('status', '"PAID"')
    type('limit', '10')
    type('limit', '10x')
    at.value = { ...schema, properties: { ...schema.properties, more: { type: 'string' } } }
    await nextTick()
    expect(shown('limit').text).toBe('10x')
    expect(editor.read()).toBeNull()
    at.value = { anyOf: [] }
    await nextTick()
    expect(editor.state.json).toContain('"limit": 10x')
    expect(editor.read()).toBeNull()
  })
})
