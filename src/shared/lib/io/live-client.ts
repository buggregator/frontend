import type { Centrifuge, ClientEvents } from 'centrifuge'

type Name = keyof ClientEvents
type Listen = <E extends Name>(event: E, listener: ClientEvents[E]) => void

// What the app uses of the WebSocket client.
export type LiveClient = {
  readonly state: string
  on: Listen
  removeListener: Listen
  rpc: Centrifuge['rpc']
}

const RETRY_MS = [1000, 2000, 5000, 10000]

// centrifuge-js is 100 kB and no page waits for it: events are listed over
// REST. So it comes after the page. Until then this stands in its place, in the
// state «connecting», and keeps the listeners. A load that failed is tried
// again by itself, as a connection is; the list is polled meanwhile.
// `create` gives a client that is not connected yet: with all listeners on it,
// it is connected here.
export const createLiveClient = (create: () => Promise<Centrifuge>): LiveClient => {
  let client: Centrifuge | undefined
  let early: { event: Name; listener: ClientEvents[Name] }[] = []

  const load = async (attempt = 0): Promise<Centrifuge> => {
    try {
      return await create()
    } catch (error) {
      console.warn('The live connection did not load, trying again', error)
      const wait = RETRY_MS[Math.min(attempt, RETRY_MS.length - 1)]
      await new Promise((resolve) => setTimeout(resolve, wait))
      return load(attempt + 1)
    }
  }

  const ready = load().then((loaded) => {
    client = loaded
    early.forEach(({ event, listener }) => loaded.on(event, listener))
    early = []
    loaded.connect()
    return loaded
  })

  return {
    get state() {
      return client?.state ?? 'connecting'
    },
    on(event, listener) {
      if (client) client.on(event, listener)
      else early.push({ event, listener })
    },
    removeListener(event, listener) {
      if (client) client.removeListener(event, listener)
      else early = early.filter((one) => one.event !== event || one.listener !== listener)
    },
    rpc: async (method, data) => (await ready).rpc(method, data)
  }
}
