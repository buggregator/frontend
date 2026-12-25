import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, nextTick, ref } from 'vue'
import { StatusPanel } from '.'

const Page = defineComponent({
  components: { StatusPanel },
  props: { title: { type: String, default: 'Could not load the logs' } },
  setup: () => ({ loading: ref(false) }),
  template: `<input id="field"><p v-if="loading">Loading</p>
    <StatusPanel v-else tone="error" :title="title" action-label="Try again" @action="loading = true" />`
})
const retry = async () => {
  const page = mount(Page, { attachTo: document.body })
  const button = document.querySelector<HTMLElement>('.status-panel__action')!
  button.focus()
  button.click()
  await nextTick()
  expect(document.activeElement).toBe(document.body)
  return page
}
const back = async (page: Awaited<ReturnType<typeof retry>>) => {
  ;(page.vm as unknown as { loading: boolean }).loading = false
  await nextTick()
}

describe('StatusPanel: «Try again» that fails again', () => {
  afterEach(() => { document.body.innerHTML = '' })

  it('has the focus once more', async () => {
    const page = await retry()
    await back(page)
    expect(document.activeElement?.textContent?.trim()).toBe('Try again')
  })

  it('leaves the focus where the person took it', async () => {
    const page = await retry()
    document.getElementById('field')!.focus()
    await back(page)
    expect(document.activeElement?.id).toBe('field')
  })

  it('does not take it for another panel', async () => {
    await retry()
    mount(StatusPanel, { props: { title: 'No rules', actionLabel: 'New rule' }, attachTo: document.body })
    expect(document.activeElement).toBe(document.body)
  })
})
