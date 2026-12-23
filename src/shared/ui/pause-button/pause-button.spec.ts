import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { useEventsStore } from '../../stores'
import PauseButton from './pause-button.vue'

describe('PauseButton', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('shows only while the app is paused, and resumes it', async () => {
    const store = useEventsStore()
    const w = mount(PauseButton)
    expect(w.find('button').exists()).toBe(false)

    store.pause()
    store.noteStored(undefined)
    await nextTick()
    // Audit 5.15: the name says the state and what a press does.
    expect(w.get('button').attributes('aria-label')).toBe('Paused, 1 new. Resume live updates')

    await w.get('button').trigger('click')
    expect(store.isPaused).toBe(false)
    expect(w.find('button').exists()).toBe(false)
  })
})
