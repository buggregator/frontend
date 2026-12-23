import { computed, inject, onBeforeUnmount, provide, watch, type InjectionKey } from 'vue'
import type { MetricItem } from './catalog'
import { useMetricCharts, type MetricCharts } from './use-metric-charts'

const KEY: InjectionKey<MetricCharts> = Symbol('metric-charts')

export const provideMetricCharts = () => {
  const charts = useMetricCharts()
  provide(KEY, charts)
  return charts
}

// The chart of one metric for a component that draws it: asked for while
// `visible`, asked again when the split changes.
export const useChartViewer = (
  item: () => MetricItem,
  split: () => string,
  visible: () => boolean
) => {
  const charts = inject(KEY)
  if (!charts) throw new Error('provideMetricCharts() is missing above this component')

  let shown = ''
  const release = () => {
    if (shown) charts.hide(shown)
    shown = ''
  }
  watch(
    [() => item().id, split, visible],
    ([id, by, isVisible]) => {
      if (!isVisible) return release()
      if (shown === id) return charts.setSplit(item(), by)
      release()
      shown = id
      charts.show(item(), by)
    },
    { immediate: true }
  )
  onBeforeUnmount(release)

  const entry = computed(() => charts.entries.get(item().id))
  const retry = () => charts.retry(item().id)
  return { entry, domain: charts.domain, retry }
}
