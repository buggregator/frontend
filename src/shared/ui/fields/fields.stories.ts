import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { ref } from 'vue'
import {
  CheckField,
  ChoiceChips,
  FileField,
  MultiSelect,
  NumberField,
  RadioField,
  SelectField,
  SwitchField,
  TextArea,
  TextField
} from './index'

export default { title: 'Shared/Fields/Kit' } as Meta

const options = [
  { value: 'app', label: 'app', count: 1240 },
  { value: 'payments', label: 'payments', count: 38 },
  { value: 'mail', label: 'mail' }
]
const components = {
  CheckField, ChoiceChips, FileField, MultiSelect, NumberField, RadioField, SelectField, SwitchField, TextArea, TextField
}

// Size md: label above, an edge, a hint or an error under the field.
export const Forms: StoryObj = {
  render: () => ({
    components,
    setup: () => ({
      options, text: ref('mail.test'), empty: ref(''), number: ref<number | null>(250), pick: ref('app'),
      check: ref(true), radio: ref('a'), on: ref(true), file: ref<File | null>(null)
    }),
    template: `
      <div style="display: grid; gap: 16px; max-width: 420px; padding: 16px">
        <TextField v-model="text" label="Host" hint="Without the port" />
        <TextField v-model="empty" label="Address" placeholder="you@example.com" error="Enter an address" />
        <TextField model-value="read only here" label="Disabled" disabled />
        <NumberField v-model="number" label="Delay" suffix="ms" />
        <SelectField v-model="pick" label="Channel" size="md" :options="options" />
        <SelectField model-value="app" label="Channel, wrong" size="md" :options="options" error="Pick another channel" />
        <TextArea v-model="empty" label="Body" mono placeholder="{}" />
        <FileField v-model="file" label="Collection" />
        <CheckField v-model="check" label="Keep a copy" />
        <CheckField :model-value="false" label="Disabled" disabled />
        <div>
          <RadioField v-model="radio" value="a" name="story" label="Every line" />
          <RadioField v-model="radio" value="b" name="story" label="First line" />
        </div>
        <SwitchField v-model="on" label="Rule is on" />
      </div>`
  })
}

// Size sm: the label inside, blue with × when on.
export const Bars: StoryObj = {
  render: () => ({
    components,
    setup: () => ({ options, off: ref([]), on: ref(['payments']), not: ref(['mail']), sort: ref('app'), chips: ref(['app']) }),
    template: `
      <div style="display: flex; flex-wrap: wrap; gap: 8px; min-height: 260px; padding: 16px; align-content: flex-start">
        <MultiSelect v-model="off" label="Channel" :options="options" />
        <MultiSelect v-model="on" v-model:excluded="not" label="Channel" :options="options" can-exclude />
        <MultiSelect label="Loading" :options="[]" status="loading" />
        <MultiSelect label="Failed" :options="[]" status="error" />
        <MultiSelect label="Empty" :options="[]" />
        <MultiSelect label="Disabled" :options="options" disabled />
        <SelectField v-model="sort" label="Sort" :options="options" />
        <ChoiceChips v-model="chips" label="Channels" :options="options" />
        <TextField label="Watch" size="sm" mono model-value="$order->total" />
      </div>`
  })
}
