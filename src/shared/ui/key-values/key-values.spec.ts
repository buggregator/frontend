import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import KeyValues from './key-values.vue'

it('a value that was not sent has no row; 0 and false are values', () => {
  const rows = [
    { label: 'Release', value: '' },
    { label: 'Server', value: null },
    { label: 'Links', value: 0 },
    { label: 'Charging', value: false },
    { label: 'Tags', value: ['a', 'b'] }
  ]
  const w = mount(KeyValues, { props: { rows } })
  expect(w.findAll('dt').map((d) => d.text())).toEqual(['Links', 'Charging', 'Tags'])
  expect(w.findAll('dd').map((d) => d.text())).toEqual(['0', 'false', '["a","b"]'])
})
