import { REST_API_URL } from '@/shared/lib/io/constants'

// An error like the one an app would send, to the same address: the person
// sees that this server takes events before they touch their own code.
export const sendTestEvent = async (project: string): Promise<boolean> => {
  const id = crypto.getRandomValues(new Uint8Array(16))
  const answer = await fetch(`${REST_API_URL}/api/${encodeURIComponent(project)}/store/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      event_id: Array.from(id, (byte) => byte.toString(16).padStart(2, '0')).join(''),
      timestamp: Date.now() / 1000,
      platform: 'other',
      level: 'info',
      environment: 'test',
      exception: {
        values: [{ type: 'TestEvent', value: 'Buggregator works. Your own errors will look like this.' }]
      }
    })
  }).catch(() => null)
  return !!answer?.ok
}
