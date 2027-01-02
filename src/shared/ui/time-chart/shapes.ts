import type { ChartSeries, TimeChartData } from './types'

// SVG geometry of a chart. `x` maps a time, `y` a value to pixels.
export type Scale = { x: (t: number) => number; y: (v: number) => number }

const n = (v: number) => Number(v.toFixed(2))

const middle = (data: TimeChartData, i: number) => data.from + (i + 0.5) * data.step

// The line breaks where a value is missing, unless the chart is `isJoined`.
export const linePath = (data: TimeChartData, points: ChartSeries['points'], { x, y }: Scale) => {
  let d = ''
  points.forEach((v, i) => {
    if (v == null) return
    const isStart = data.isJoined ? !d : points[i - 1] == null
    d += `${isStart ? 'M' : 'L'}${n(x(middle(data, i)))},${n(y(v))}`
  })
  return d
}

// Each value holds for its whole step.
export const stepPath = (data: TimeChartData, points: ChartSeries['points'], { x, y }: Scale) => {
  let d = ''
  points.forEach((v, i) => {
    if (v == null) return
    const start = data.from + i * data.step
    d += points[i - 1] == null ? `M${n(x(start))},${n(y(v))}` : `V${n(y(v))}`
    d += `H${n(x(start + data.step))}`
  })
  return d
}

// Values with no neighbour make no line: they are drawn as dots.
export const lonePoints = (data: TimeChartData, points: ChartSeries['points'], { x, y }: Scale) => {
  const isInLine = data.isJoined && points.filter((v) => v != null).length > 1
  return points.flatMap((v, i) =>
    v != null && !isInLine && points[i - 1] == null && points[i + 1] == null
      ? [{ cx: n(x(middle(data, i))), cy: n(y(v)) }]
      : []
  )
}

export const bandPath = (data: TimeChartData, scale: Scale) => {
  const { low, high } = data.band ?? { low: [], high: [] }
  const areas: string[] = []
  let run: number[] = []
  const close = () => {
    if (run.length > 1) {
      const at = (i: number, v: number) => `${n(scale.x(middle(data, i)))},${n(scale.y(v))}`
      const top = run.map((i) => at(i, high[i] as number))
      const bottom = [...run].reverse().map((i) => at(i, low[i] as number))
      areas.push(`M${[...top, ...bottom].join('L')}Z`)
    }
    run = []
  }
  for (let i = 0; i < data.steps; i++) {
    if (low[i] == null || high[i] == null) close()
    else run.push(i)
  }
  close()
  return areas.join('')
}

export type Bar = {
  key: string
  color: string
  x: number
  y: number
  width: number
  height: number
  partial: boolean
}

const MAX_BAR = 24
const MIN_HEIGHT = 1.5

export const barRects = (data: TimeChartData, { x, y }: Scale): Bar[] => {
  const slot = x(data.from + data.step) - x(data.from)
  const gap = slot > 7 ? 2 : slot > 3 ? 1 : 0.5
  const width = Math.max(0.5, Math.min(MAX_BAR, slot - gap))
  const bars: Bar[] = []
  for (let i = 0; i < data.steps; i++) {
    let base = y(0)
    data.series.forEach((s, j) => {
      const v = s.points[i]
      if (!v) return
      // A single error among a thousand requests stays visible.
      const height = Math.max(MIN_HEIGHT, y(0) - y(v))
      base -= height
      bars.push({
        key: `${s.key}-${i}`,
        color: s.color,
        x: n(x(middle(data, i)) - width / 2),
        y: n(base),
        width: n(width),
        // A hairline between stacked parts.
        height: n(j > 0 && height > 3 ? height - 1 : height),
        partial: data.partial && i === data.steps - 1
      })
    })
  }
  return bars
}
