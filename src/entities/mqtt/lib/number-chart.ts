import type { TimeChartData } from '@/shared/ui/time-chart'
import type { MqttChartData, MqttPoint } from '../types'

const seconds = (at: string) => Date.parse(at) / 1000

/** The one-click chart of `span` seconds as `TimeChart` draws it; null: no value in that time. */
export const numberChart = (answer: MqttChartData, span: number, label: string): TimeChartData | null => {
  const [chart] = answer.data
  const points = chart?.lines[0]?.points ?? []
  const step = answer.step_s
  // The steps stand on whole seconds, as the points of the server do.
  const from = Math.floor((seconds(answer.until) - span) / step) * step
  const steps = Math.floor((seconds(answer.until) - from) / step) + 1
  const isStep = chart?.mode === 'step'

  const pick = (of: (point: MqttPoint) => number) => {
    const values: (number | null)[] = new Array(steps).fill(null)
    for (const point of points) {
      const i = Math.floor((point[0] - from) / step)
      // What was before the period still holds when it begins; a line begins with its first value.
      if (i < steps && (i >= 0 || isStep)) values[Math.max(0, i)] = of(point)
    }
    if (isStep) values.forEach((v, i) => (values[i] = v ?? values[i - 1] ?? null))
    return values
  }
  const last = pick(([, v]) => v)
  if (last.every((v) => v === null)) return null

  const wordOf = (value: number, otherwise: string) =>
    points.filter(([, v, , , word]) => v === value && word !== null).at(-1)?.[4] ?? otherwise
  const isWords = points.every(([, , , , word]) => word !== null)
  const hasBand = !isStep && points.some(([, , low, high]) => low < high)
  return {
    kind: isStep ? 'step' : 'line',
    from, step, steps, partial: false, unit: '', fromZero: false, restarts: [], isJoined: !isStep,
    series: [{ key: 'value', label, color: 'var(--chart-1)', points: last }],
    ...(isWords && { words: [wordOf(0, 'off'), wordOf(1, 'on')] as [string, string] }),
    ...(hasBand && { band: { low: pick(([, , low]) => low), high: pick(([, , , high]) => high) } })
  }
}
