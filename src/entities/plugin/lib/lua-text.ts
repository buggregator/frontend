// A pattern, not a Set: a Set made here would go into the first load.
const KEYWORD =
  /^(?:and|break|do|else|elseif|end|false|for|function|goto|if|in|local|nil|not|or|repeat|return|then|true|until|while)$/

export const luaString = (text: string): string =>
  `"${text
    .replace(/[\\"]/g, '\\$&')
    // eslint-disable-next-line no-control-regex -- a name in JSON may hold any character
    .replace(/[\u0000-\u001f\u007f]/g, (c) => `\\${String(c.charCodeAt(0)).padStart(3, '0')}`)}"`

/** The way to a key of a table: `.total`, or `["order-id"]`. */
export const luaKey = (key: string): string =>
  /^[A-Za-z_]\w*$/.test(key) && !KEYWORD.test(key) ? `.${key}` : `[${luaString(key)}]`
