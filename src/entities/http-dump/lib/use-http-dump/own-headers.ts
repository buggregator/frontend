// «http://mock:shop@…» names Buggregator's project, not a user of the API.
const isProjectAuth = (name: string, value: string): boolean => {
  const basic = name === 'authorization' && /^basic +(\S+)$/i.exec(value)
  if (!basic) return false
  try {
    return /^(mock|http-dump):/.test(atob(basic[1]))
  } catch {
    return false
  }
}

/**
 * A header that only tells Buggregator what to do with the request. The server
 * leaves these out of its replays and exports (modules/httpdumps/dump_request.go).
 */
export const isOwnHeader = (name: string, value: string[] | string): boolean => {
  const key = name.toLowerCase()
  return key.startsWith('x-buggregator-') || isProjectAuth(key, [value].flat().join(', '))
}
