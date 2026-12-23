import { reactive } from 'vue'
import type { MetricItem } from './catalog'
import { defaultChoice, splitKeys, type ChartChoice } from './chart-choice'

// What was picked for each metric in the side panel; its card follows. Kept
// while the page is open.
export const useChartChoices = () => {
  const picked = reactive(new Map<string, Partial<ChartChoice>>())

  const choiceOf = (item: MetricItem): ChartChoice => {
    const choice = { ...defaultChoice(item), ...picked.get(item.id) }
    // The attribute is gone from this period: nothing to split by.
    return choice.split && !splitKeys(item).includes(choice.split)
      ? { ...choice, split: '' }
      : choice
  }
  const setChoice = (item: MetricItem, patch: Partial<ChartChoice>) => {
    picked.set(item.id, { ...picked.get(item.id), ...patch })
  }

  return { choiceOf, setChoice }
}
