import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import EventView from './event-view.vue'
import { provideExtraSections } from './extra-sections'
import type { EventSection } from './types'

// A part with a state of its own: a counter.
const Part = defineComponent({
  props: { name: { type: String, default: '' } },
  setup(props) {
    const n = ref(0)
    return () => h('button', { class: 'part', onClick: () => n.value++ }, `${props.name}:${n.value}`)
  }
})
const section = (id: string, place: EventSection['place'], over: Partial<EventSection> = {}): EventSection => ({
  id, label: id, component: Part, props: { name: id }, place, ...over
})
const open = (sections: EventSection[]) =>
  mount(EventView, { props: { type: 'sentry', title: 'TypeError', sections }, attachTo: document.body })
const tab = (w: ReturnType<typeof open>, name: string) =>
  w.findAll('[role="tab"]').find((t) => t.text().startsWith(name))!

describe('EventView', () => {
  it('main parts are tabs with counts; top and side stay whichever is open', async () => {
    const w = open([section('note', 'top'), section('a', 'main', { count: 2 }), section('b', 'main'), section('where', 'side')])
    expect(w.findAll('[role="tab"]').map((t) => t.text())).toEqual(['a 2', 'b'])
    await tab(w, 'b').trigger('click')
    expect(w.get('.event-view__side').text()).toContain('where')
    expect(w.text()).toContain('note')
    expect(w.get('[data-section="a"]').isVisible()).toBe(false)
    expect(w.get('[data-section="b"]').isVisible()).toBe(true)
    w.unmount()
  })

  it('a part keeps its state over a switch; a lazy one is built when opened', async () => {
    const w = open([section('a', 'main'), section('big', 'main', { lazy: true })])
    await w.get('.part').trigger('click')
    expect(w.find('[data-section="big"]').exists()).toBe(false)
    await tab(w, 'big').trigger('click')
    expect(w.find('[data-section="big"]').exists()).toBe(true)
    await tab(w, 'a').trigger('click')
    expect(w.get('[data-section="a"]').text()).toBe('a:1')
    w.unmount()
  })

  it('has no side column without parts for it', () => {
    const w = open([section('a', 'main')])
    expect(w.find('aside').exists()).toBe(false)
    w.unmount()
  })

  it('stacked: every main part at once, without tabs', () => {
    const w = mount(EventView, { props: { type: 'monolog', title: 'Hi', stacked: true, sections: [section('context', 'main'), section('extra', 'main')] } })
    expect(w.find('[role="tab"]').exists()).toBe(false)
    expect(w.get('.event-view__main').text()).toBe('context:0extra:0')
  })

  it('says when it happened, and nothing for a date it cannot read', () => {
    const at = (date: Date | null) => mount(EventView, { props: { type: 'sms', title: 'Hi', date, sections: [] } })
    expect(at(new Date(2026, 0, 2, 3, 4, 5)).get('time').text()).toBe('02.01.2026 03:04:05')
    expect(at(new Date('nope')).find('time').exists()).toBe(false)
    expect(at(null).find('time').exists()).toBe(false)
  })

  it('keeps the tab in the address when asked to', async () => {
    window.history.replaceState(null, '', '/http-dump/1#b')
    const w = mount(EventView, { props: { type: 'http-dump', title: 'GET /', urlFragment: true, sections: [section('a', 'main'), section('b', 'main')] } })
    expect(w.get('[aria-selected="true"]').text()).toBe('b')
    await w.findAll('[role="tab"]')[0].trigger('click')
    expect(window.location.hash).toBe('#a')
    window.history.replaceState(null, '', '/')
  })

  it('a part given from above stands before the one it names, or in the place of its namesake', () => {
    const Page = defineComponent({
      setup() {
        provideExtraSections([{ ...section('near', 'side'), before: 'where' }, section('trace', 'side')])
        return () => h(EventView, { type: 'sentry', title: 'Hi', sections: [{ ...section('trace', 'side'), component: { template: '<p>own</p>' } }, section('where', 'side')] })
      }
    })
    expect(mount(Page).get('aside').text()).toBe('trace:0near:0where:0')
  })
})
