// What a TimeChart draws. Times are Unix seconds; the value of step i covers
// `from + i * step` up to the next step. null is «no data»: a gap, never zero.
export type ChartKind = 'bar' | 'line' | 'step'

export type ChartSeries = {
  key: string
  label: string
  // A CSS colour, usually a token of chart-tokens.scss: var(--chart-1).
  color: string
  points: (number | null)[]
}

// A single measurement drawn as a diamond on the chart.
export type ChartMarker = { t: number; value: number; id: string; label: string }

export type TimeChartData = {
  kind: ChartKind
  from: number
  step: number
  steps: number
  // The last step is still filling.
  partial: boolean
  unit: string
  // The Y axis starts at 0; otherwise at a round number below the lowest value.
  fromZero: boolean
  series: ChartSeries[]
  // The light area from the lowest to the highest value.
  band?: { low: (number | null)[]; high: (number | null)[] }
  // When the sender restarted.
  restarts: number[]
  markers?: ChartMarker[]
  // A line of single measurements: it goes on over the steps with no value, and
  // the pointer finds the nearest one.
  isJoined?: boolean
  // What the values 0 and 1 are called: «off», «on».
  words?: [string, string]
}

// The time axis; charts of one page share it.
export type ChartDomain = { from: number; to: number }
