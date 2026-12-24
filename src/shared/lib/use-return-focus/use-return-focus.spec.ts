import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { defineComponent, nextTick, ref } from 'vue'
import { useReturnFocus } from './use-return-focus'

const Page = defineComponent({
  setup() {
    const open = ref<number | null>(null)
    useReturnFocus(() => open.value)
    return { open }
  },
  template: `<button id="one" @click="open = 1" /><button id="two" @click="open = 2" />
    <form v-if="open"><button id="copy" type="button" @click="open = 3" /><button id="close" type="button" @click="open = null" /></form>`
})
const press = async (id: string) => {
  const el = document.getElementById(id)!
  el.focus()
  el.click()
  await nextTick()
  await nextTick()
}

describe('useReturnFocus', () => {
  it('goes back to the rule that was opened last, not to a button of the editor', async () => {
    const page = mount(Page, { attachTo: document.body })
    await press('one')
    await press('two')
    await press('copy')
    await press('close')
    expect(document.activeElement?.id).toBe('two')
    page.unmount()
  })

  it('leaves the focus where the person took it', async () => {
    const page = mount(Page, { attachTo: document.body })
    await press('one')
    document.getElementById('two')!.focus()
    page.vm.open = null
    await nextTick()
    await nextTick()
    expect(document.activeElement?.id).toBe('two')
    page.unmount()
  })
})
