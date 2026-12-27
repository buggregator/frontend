// Written by Buggregator itself into the requests it took in (servers before
// 2.24 stored them): the client never sent them, no copy has them.
export const isDetectedHeader = (name: string) => name.toLowerCase().startsWith('x-buggregator-detected-')
