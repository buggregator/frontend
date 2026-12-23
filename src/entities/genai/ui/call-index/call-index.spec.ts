import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { chatTree } from '../../lib'
import { genaiForkedChat, genaiSupportChat } from '../../mocks'
import CallIndex from './call-index.vue'

const render = ({ chat }: typeof genaiSupportChat, shown: string[], viewId = '') =>
  mount(CallIndex, { props: { turns: chat.turns, tree: chatTree(chat.turns), shown: new Set(shown), viewId } })
const rows = (w: ReturnType<typeof render>) => w.findAll('[data-index-call]').map((r) => r.attributes('data-index-call'))
const headings = (w: ReturnType<typeof render>) => w.findAll('.call-index__prompt').map((h) => h.text())
const SUPPORT = ['s1', 's2', 's3', 's4', 's5']

describe('CallIndex', () => {
  it('lists every call under the message that asked for it, once per message', () => {
    const wrapper = render(genaiSupportChat, SUPPORT)
    expect(rows(wrapper)).toEqual(SUPPORT)
    expect(headings(wrapper)).toEqual(['Where is my order A-1063?', 'Can they leave it with my neighbour?'])
  })

  it('Failed shows only the failed calls, without headings', async () => {
    const wrapper = render(genaiSupportChat, SUPPORT)
    await wrapper.get('[data-test="genai-failed-only"]').trigger('click')
    expect(rows(wrapper)).toEqual(['s2', 's4'])
    expect(headings(wrapper)).toEqual([])
  })

  it('names the branches and mutes the calls of a closed one', () => {
    const wrapper = render(genaiForkedChat, ['f1', 'f2', 'f4', 'f5'])
    expect(wrapper.findAll('.call-index__turn').map((h) => h.text().match(/branch \d/)?.[0])).toEqual([undefined, undefined, 'branch 1', 'branch 2', 'branch 2'])
    expect(wrapper.findAll('.call-index__row--off').map((r) => r.attributes('data-index-call'))).toEqual(['f3'])
  })

  it('marks the call being read; a row opens it, a heading goes to it', async () => {
    const wrapper = render(genaiSupportChat, SUPPORT, 's3')
    expect(wrapper.get('[aria-current="location"]').attributes('data-index-call')).toBe('s3')
    await wrapper.get('[data-index-call="s2"]').trigger('click')
    await wrapper.findAll('.call-index__turn button')[1].trigger('click')
    expect(wrapper.emitted()).toMatchObject({ open: [['s2']], goto: [['s4']] })
  })
})
