import { expect, it } from 'vitest'
import { clearedText } from './cleared-text'

it.each([
  [{}, 'Events cleared'],
  [{ what: 'SMTP', favoritesStay: true }, 'SMTP events cleared, favorites stay'],
  [{ what: 'Errors', favoritesStay: true }, 'Errors cleared, favorites stay'],
  [{ everyProject: true }, 'Events of every project cleared'],
  [{ isNarrowed: true }, 'All events of the project cleared, also those not shown'],
  [{ what: 'SMTP', everyProject: true, isNarrowed: true, favoritesStay: true }, 'All SMTP events of every project cleared, also those not shown. Favorites stay']
])('%o: %s', (clear, text) => {
  expect(clearedText(clear)).toBe(text)
})
