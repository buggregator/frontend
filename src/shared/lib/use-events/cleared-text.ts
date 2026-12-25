type Clear = {
  // The title of the type; none: every event.
  what?: string
  everyProject?: boolean
  // A filter, a period or a search is on: more goes than the person sees.
  isNarrowed?: boolean
  favoritesStay?: boolean
}

// «SMTP events of every project cleared, favorites stay»: how far a clear went.
export const clearedText = ({ what, everyProject, isNarrowed, favoritesStay }: Clear) => {
  // «CSP reports» are the events themselves.
  const events = what ? (what.endsWith('s') ? what : `${what} events`) : 'events'
  const where = everyProject ? ' of every project' : ''
  const said = isNarrowed
    ? `All ${events}${where || ' of the project'} cleared, also those not shown`
    : `${events[0].toUpperCase()}${events.slice(1)}${where} cleared`

  return `${said}${favoritesStay ? (isNarrowed ? '. Favorites stay' : ', favorites stay') : ''}`
}
