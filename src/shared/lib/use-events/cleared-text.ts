// «SMTP events of every project cleared, favorites stay»: how far a clear went.
export const clearedText = (clear: { what?: string; everyProject?: boolean; favoritesStay?: boolean }) =>
  [
    clear.what ? `${clear.what} events` : 'Events',
    clear.everyProject ? ' of every project' : '',
    ' cleared',
    clear.favoritesStay ? ', favorites stay' : ''
  ].join('')
