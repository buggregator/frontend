import type { XdebugMode } from '../types'

// The mode line of the empty page: who drives a session once one arrives.
// Servers before PR #392 have no mode and only relay to the IDE.
export const xdebugModeText = (mode: XdebugMode | undefined, idePort: string, saved: string) => {
  if (mode === 'standalone') return { mode: 'Standalone', text: `Buggregator pauses at ${saved} and you step here.` }
  if (mode === 'auto') {
    return { mode: 'Auto', text: `your IDE drives when it listens on port ${idePort}; otherwise Buggregator pauses at ${saved} and you step here.` }
  }
  return { mode: 'Proxy', text: `Buggregator passes each session to your IDE on port ${idePort}.` }
}
