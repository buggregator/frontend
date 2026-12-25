import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, nextTick, ref, shallowRef } from 'vue'
import { providePageSides, type PageSides } from '../../lib/shell'
import PageSide from './page-side.vue'

const page = (sides?: PageSides) =>
  defineComponent({
    components: { PageSide },
    setup() {
      const isShown = ref(true)
      if (sides) providePageSides(sides)
      return { isShown }
    },
    template: '<div class="page"><PageSide v-if="isShown"><p class="part" /></PageSide></div>'
  })

const sidesOf = (isOn = true): PageSides => ({
  isOn: ref(isOn),
  places: { list: shallowRef(null), detail: shallowRef(null) },
  used: { list: ref(0), detail: ref(0) }
})

describe('PageSide', () => {
  afterEach(() => (document.body.innerHTML = ''))

  it('stays in the page without a shell that has the place', () => {
    expect(mount(page()).find('.page .part').exists()).toBe(true)
  })

  it('stands in the place once it is drawn, and says that the place is used', async () => {
    const sides = sidesOf()
    const wrapper = mount(page(sides))
    expect(wrapper.html()).not.toContain('part')
    const place = document.body.appendChild(document.createElement('aside'))
    sides.places.list.value = place
    await nextTick()
    expect(place.querySelector('.part')).not.toBeNull()
    expect([sides.used.list.value, sides.used.detail.value]).toEqual([1, 0])

    wrapper.vm.isShown = false
    await nextTick()
    expect(place.querySelector('.part')).toBeNull()
    expect(sides.used.list.value).toBe(0)
  })

  it('comes back into the page when the window gets narrow', async () => {
    const sides = sidesOf()
    const place = document.body.appendChild(document.createElement('aside'))
    sides.places.list.value = place
    const wrapper = mount(page(sides))
    sides.isOn.value = false
    await nextTick()
    expect(place.querySelector('.part')).toBeNull()
    expect(wrapper.find('.page .part').exists()).toBe(true)
  })

  it('is moved, not drawn anew, when the window gets narrow and wide again: the focus has where to return', async () => {
    const sides = sidesOf()
    const draw = () => (sides.places.list.value = document.body.appendChild(document.createElement('aside')))
    const wrapper = mount(page(sides), { attachTo: document.body })
    draw()
    await nextTick()
    const part = document.querySelector('.part')
    expect(part).not.toBeNull()

    // The shell takes its place off the page, and draws another one later.
    sides.isOn.value = false
    sides.places.list.value!.remove()
    sides.places.list.value = null
    await nextTick()
    expect(document.querySelector('.page .part')).toBe(part)

    sides.isOn.value = true
    await nextTick()
    const place = draw()
    await nextTick()
    expect(place.querySelector('.part')).toBe(part)
    wrapper.unmount()
    expect(document.querySelector('.part')).toBeNull()
  })
})
