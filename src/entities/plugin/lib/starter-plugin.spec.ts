import { describe, expect, it } from 'vitest'
import { luaKey, luaString } from './lua-text'
import { isPluginName, starterPlugin, suggestName } from './starter-plugin'

const ORDER = {
  event: 'order.paid',
  order: { number: 1042, 'e-mail': 'a@b.c', end: true, items: [{ sku: 'TS', title: 'T-shirt', price: 24, tags: [] }] }
}

describe('a plugin to start from', () => {
  it('reads the values of the request and never needs one', () => {
    expect(starterPlugin({ method: 'post', path: '/webhooks/orders', body: ORDER })).toBe(`-- Makes a card of POST /webhooks/orders
return {
  api = 1,
  takes = { method = "POST", path = "/webhooks/orders" },
  parse = function(req)
    local body = req.body
    local part1 = body.order or {}
    local rows = {}
    for i, row in ipairs(part1.items or {}) do
      if i <= 500 and type(row) == "table" then
        rows[#rows + 1] = { row.sku, row.title, row.price }
      end
    end
    return {
      title = body.event,
      labels = {},
      blocks = {
        { type = "keyvalue", title = "Main", items = {
          { "Event", body.event },
        } },
        { type = "keyvalue", title = "Order", items = {
          { "Number", part1.number },
          { "E mail", part1["e-mail"] },
          { "End", part1["end"] },
        } },
        { type = "table", title = "Items", columns = { "Sku", "Title", "Price" }, rows = rows },
      },
    }
  end,
}
`)
  })

  it('a list, and JSON with nothing plain in it', () => {
    expect(starterPlugin({ method: 'POST', path: '/a', body: [{ id: 1 }] })).toContain('ipairs(body or {})')
    expect(starterPlugin({ method: 'POST', path: '/a', body: { deep: { deeper: { x: 1 } } } })).toContain('json.encode(body)')
  })

  it('posted to «/»: the JSON tells it from the others', () => {
    expect(starterPlugin({ method: 'POST', path: '/', body: { '': 1, a: 1, 'b.c': 1, d: null, e: 2 } })).toContain(
      'path = "/", body = { ["a"] = true, ["e"] = true }'
    )
  })

  it('a title too long for a card is not one', () => {
    const body = { subject: 'x'.repeat(301), type: 'mail' }
    expect(starterPlugin({ method: 'POST', path: '/a', body })).toContain('title = body.type')
  })

  it('a text from outside stays a text', () => {
    expect(luaString('a"b\\c\nd')).toBe('"a\\"b\\\\c\\010d"')
    expect(luaKey('x"] = os')).toBe('["x\\"] = os"]')
    expect(starterPlugin({ method: 'POST', path: '/a\nos.exit()', body: {} }).split('\n')[0]).toBe('-- Makes a card of POST /a os.exit()')
  })

  it.each([
    ['/webhooks/orders', [], 'orders'],
    ['/webhooks/orders', ['orders', 'orders-2'], 'orders-3'],
    ['/hooks/Git Hub!/42', [], 'git-hub'],
    ['/try', [], 'try-plugin'],
    ['/', [], 'my-plugin']
  ])('a name from %s', (path, taken, name) => {
    expect(suggestName(path, taken)).toBe(name)
    expect(isPluginName(name)).toBe(true)
  })
})
