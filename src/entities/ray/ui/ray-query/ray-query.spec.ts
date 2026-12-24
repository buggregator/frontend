import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import RayQuery from './ray-query.vue'

it('puts each binding in its own place, a «?» in a value too', () => {
  const content = { sql: 'select ? , ?, ?', bindings: ['a?', 'b'], connection_name: 'mysql', time: 0.4 }
  const w = mount(RayQuery, { props: { content } })
  expect(w.get('code').text()).toBe("select 'a?' , 'b', ?")
  expect(w.text()).toContain('took 0.4 ms')
})
