import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, nextTick, ref } from 'vue'
import { useMovedFocus } from './use-moved-focus'

const Row = defineComponent({
  props: { id: { type: String, required: true }, order: { type: Number, required: true } },
  emits: ['up'],
  setup(props, { emit }) {
    const main = ref<HTMLElement | null>(null)
    const { hold } = useMovedFocus(() => props.order, main)
    return { main, up: () => { hold(); emit('up') } }
  },
  template: '<div><button ref="main" :id="id">{{ id }}</button><button :id="`${id}-up`" :disabled="order === 1" @click="up">up</button></div>'
})
const List = defineComponent({
  components: { Row },
  data: () => ({ ids: ['a', 'b', 'c'] }),
  methods: {
    up(i: number) { this.ids.splice(i - 1, 0, ...this.ids.splice(i, 1)) }
  },
  template: '<Row v-for="(id, i) in ids" :id="id" :key="id" :order="i + 1" @up="up(i)" /><input id="other">'
})
const focused = () => document.activeElement?.id
const press = async (id: string) => {
  const button = document.getElementById(id)!
  button.focus()
  button.click()
  await nextTick()
}

describe('useMovedFocus', () => {
  afterEach(() => { document.body.innerHTML = '' })

  it('keeps the button of a moved row, then its name when the button is off', async () => {
    const list = mount(List, { attachTo: document.body })
    await press('c-up')
    expect(focused()).toBe('c-up')
    await press('c-up')
    expect(list.vm.ids).toEqual(['c', 'a', 'b'])
    expect(focused()).toBe('c')
    list.unmount()
  })

  it('leaves the focus where the person took it', async () => {
    const list = mount(List, { attachTo: document.body })
    const button = document.getElementById('c-up')!
    button.focus()
    button.click()
    document.getElementById('other')!.focus()
    await nextTick()
    expect(focused()).toBe('other')
    list.unmount()
  })
})
