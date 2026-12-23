import { inject, provide, ref, type InjectionKey, type Ref } from 'vue'

// The time under the pointer, shared by the charts below the component that
// provides it: every chart draws a line there, the one with `source` also
// shows the values.
export type ChartHover = {
  time: number
  source: string
  // Where the values are shown, in the window.
  x: number
  y: number
}

const KEY: InjectionKey<Ref<ChartHover | null>> = Symbol('chart-hover')

export const provideChartHover = () => {
  const hover = ref<ChartHover | null>(null)
  provide(KEY, hover)
  return hover
}

export const useChartHover = () => inject(KEY, () => ref<ChartHover | null>(null), true)
