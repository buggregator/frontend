/** A small working plugin with a port: a card of every line, and an answer. */
export const starterPortPlugin = (port: number): string => `-- Listens on port ${port}, makes a card of every line
return {
  api = 1,
  -- How the messages are told apart. "line": by the end of the line.
  -- "close": all until the sender closes the connection.
  -- { length = 4 }: the first 4 bytes say how long the rest is.
  listen = { port = ${port}, message = "line" },
  parse = function(msg)
    return {
      title = string.sub(msg.bytes, 1, 100),
      blocks = {
        { type = "keyvalue", items = {
          { "Length", #msg.bytes },
          { "Number in this connection", msg.number },
        } },
      },
      -- What the sender gets back. Take it out to answer nothing.
      reply = "OK\\n",
    }
  end,
}
`
/** Bytes to try the starter on. */
export const STARTER_MESSAGE = 'hello\n'
