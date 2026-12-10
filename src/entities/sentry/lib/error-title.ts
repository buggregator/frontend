// What a Sentry error is called in a list: the main exception's type, or for
// a message event (captureMessage, no exception) its text; the server sends
// that as `message` since server#546, older servers leave it out.
type ErrorLike = { exception_type?: string | null; exception_value?: string | null; message?: string | null }

export const errorTitle = (e: ErrorLike, fallback = 'Error'): string =>
  e.exception_type || e.message || fallback

// The line under the title: the exception's value, or the message's text.
// An error with an exception may carry a log line as `message` too (Log::error
// with an exception): only the exception speaks for it then.
export const errorText = (e: ErrorLike): string =>
  (e.exception_type ? e.exception_value : e.message) || ''
