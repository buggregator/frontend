import { h, type FunctionalComponent } from 'vue'

// A long name breaks where a person would break it, after a `\`, and inside a
// word only when that word alone has no room. The text stays as it is.
export const BreakableName: FunctionalComponent<{ name: string }> = ({ name }) =>
  name.split(/(?<=\\)(?=[^\\])/).flatMap((part, i) => (i ? [h('wbr'), part] : [part]))

BreakableName.props = ['name']
