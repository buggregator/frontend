import type { RayFrame } from '../../types'

// Ray sends exception frames innermost first (spatie/backtrace walks
// Throwable::getTrace() and appends the entry script last as "[top]"), so the
// throwing line is frames[0] and the order needs no reversing.
export const RAY_VISIBLE_FRAMES = 10

// The frames to show: the first `limit` (the throwing end) unless all are asked for.
export const visibleRayFrames = (frames: RayFrame[], limit: number, showAll: boolean): RayFrame[] =>
  showAll || limit <= 0 ? frames : frames.slice(0, limit)

// "Class:method"; a frame without a class (a function, the entry script) shows
// the function, or file:line when there is none ("[top]", an origin).
export const rayFrameTitle = (frame: Pick<RayFrame, 'class' | 'method' | 'file_name' | 'line_number'>): string => {
  const method = frame.method && frame.method !== '[top]' ? frame.method : ''
  if (frame.class) return method ? `${frame.class}:${method}` : frame.class
  if (method) return method
  return frame.line_number ? `${frame.file_name}:${frame.line_number}` : frame.file_name
}
