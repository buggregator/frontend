import { EMAIL_FRAME_SANDBOX } from '@/shared/ui/email-html-frame'

// The captured body never runs in the app's origin: the new tab only holds a
// sandboxed frame with it, and the wrapper page itself has no script.
export const openHtml = (body: string) => {
  const frame = document.createElement('iframe')
  frame.setAttribute('sandbox', EMAIL_FRAME_SANDBOX)
  frame.setAttribute('srcdoc', body)
  frame.setAttribute('style', 'border:0;width:100%;height:100%;display:block')
  const page =
    '<!doctype html><meta charset="utf-8"><title>HTTP body preview</title>' +
    '<style>html,body{height:100%;margin:0}</style>' +
    frame.outerHTML
  const url = URL.createObjectURL(new Blob([page], { type: 'text/html' }))
  window.open(url, '_blank', 'noopener')
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
