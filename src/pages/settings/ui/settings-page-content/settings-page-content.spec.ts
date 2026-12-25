import { mount, RouterLinkStub } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, nextTick, ref, shallowRef } from 'vue'
import { useServerUpdateStore } from '@/entities/server-update'
import { availableStatus, checkOffStatus } from '@/entities/server-update/mocks'
import { providePageSides, setShell } from '@/shared/lib/shell'
import { useProfileStore, useSettingsStore } from '@/shared/stores'
import { SelectField } from '@/shared/ui'
import SettingsPageContent from './settings-page-content.vue'

const memoryStorage = () => {
  const items = new Map<string, string>()
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, String(value)),
    removeItem: (key: string) => void items.delete(key),
    clear: () => items.clear(),
  }
}

describe('SettingsPageContent: single-key shortcuts', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', memoryStorage())
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    setActivePinia(createPinia())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('says that the switch also covers the arrow keys', () => {
    const wrapper = mount(SettingsPageContent)

    expect(wrapper.text()).toContain('Turning this off frees ↑/↓ for scrolling too.')
  })

  it('turns single-key shortcuts off and remembers it', async () => {
    const wrapper = mount(SettingsPageContent)
    const toggle = wrapper.get<HTMLInputElement>('[data-setting="single-key-shortcuts"] [role="switch"]')
    // Named as its row, described by the row's hint.
    expect(toggle.element.labels![0].textContent).toBe('Single-key shortcuts')
    expect(wrapper.find(`#${toggle.attributes('aria-describedby')}`).exists()).toBe(true)

    expect(toggle.element.checked).toBe(true)

    await toggle.setValue(false)

    expect(toggle.element.checked).toBe(false)
    expect(useSettingsStore().isSingleKeyShortcutsEnabled).toBe(false)
    expect(localStorage.getItem('single_key_shortcuts')).toBe('false')
  })

  it('turns key hints on and remembers it', async () => {
    const wrapper = mount(SettingsPageContent)
    const toggle = wrapper.get<HTMLInputElement>('[data-setting="key-hints"] [role="switch"]')

    expect(toggle.element.checked).toBe(false)

    await toggle.setValue(true)

    expect(toggle.element.checked).toBe(true)
    expect(localStorage.getItem('key_hints')).toBe('true')
  })

  // frontend#415
  it('sets how many events can be kept on top, 3 by default', async () => {
    const wrapper = mount(SettingsPageContent)
    const button = wrapper.get('[data-test="sticky-limit"] button')
    expect(button.attributes('aria-label')).toBe('Events kept on top: 3')

    wrapper
      .findAllComponents(SelectField)
      .find((s) => s.props('label') === 'Events kept on top')!
      .vm.$emit('update:modelValue', '5')
    await wrapper.vm.$nextTick()

    expect(button.attributes('aria-label')).toBe('Events kept on top: 5')
    expect(useSettingsStore().stickyLimit).toBe(5)
    expect(localStorage.getItem('sticky_limit')).toBe('5')
  })
})

describe('SettingsPageContent: new server release', () => {
  const release = {
    current: '2.7.0',
    latest: '2.8.0',
    url: 'https://github.com/buggregator/server/releases/tag/v2.8.0',
    available: true,
  }

  beforeEach(() => {
    vi.stubGlobal('localStorage', memoryStorage())
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    setActivePinia(createPinia())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('tells about a newer release and links its notes in a new tab', () => {
    useSettingsStore().update = release
    const wrapper = mount(SettingsPageContent)

    expect(wrapper.get('[data-test="update-available"]').text()).toContain('Buggregator 2.8.0 is available (you run 2.7.0)')
    const link = wrapper.get('[data-test="update-available"] a')
    expect(link.attributes('href')).toBe(release.url)
    expect(link.attributes('target')).toBe('_blank')
    expect(link.attributes('rel')).toContain('noopener')
    expect(wrapper.find('[data-test="update-current"]').exists()).toBe(false)
  })

  it('says up to date when the check found nothing newer', () => {
    useSettingsStore().update = { ...release, latest: '2.7.0', available: false }
    const wrapper = mount(SettingsPageContent)

    expect(wrapper.get('[data-test="update-current"]').text()).toBe('Up to date')
    expect(wrapper.find('[data-test="update-available"]').exists()).toBe(false)
  })

  it('shows nothing new without a check result', () => {
    const wrapper = mount(SettingsPageContent)

    expect(wrapper.find('[data-test="update-available"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="update-current"]').exists()).toBe(false)
  })
})

describe('SettingsPageContent: Updates and About', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', memoryStorage())
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    setActivePinia(createPinia())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('shows the update block when the server has /api/update', () => {
    useServerUpdateStore().setStatus(availableStatus)
    const wrapper = mount(SettingsPageContent)

    expect(wrapper.get('#updates h2').text()).toBe('Updates')
    expect(wrapper.get('#about h2').text()).toBe('About')
    expect(wrapper.find('[data-test="update-panel"]').exists()).toBe(true)
    expect(wrapper.find('[data-test="update-available"]').exists()).toBe(false)
    expect(wrapper.text()).toContain('Interface')
  })

  it('passes Check now and Update to the store', async () => {
    const store = useServerUpdateStore()
    store.setStatus(availableStatus)
    const check = vi.spyOn(store, 'check').mockResolvedValue()
    const start = vi.spyOn(store, 'start').mockResolvedValue()
    const wrapper = mount(SettingsPageContent)

    await wrapper.get('[data-test="update-check"]').trigger('click')
    await wrapper.get('[data-test="update-start"]').trigger('click')

    expect(check).toHaveBeenCalled()
    expect(start).toHaveBeenCalledWith('2.10.0')
  })

  // With the update check off the server sends no version: /api/settings has it.
  it('shows the version from settings when /api/update has none', () => {
    useSettingsStore().apiVersion = '2.9.0'
    useServerUpdateStore().setStatus(checkOffStatus)
    const wrapper = mount(SettingsPageContent)

    expect(wrapper.get('[data-test="update-version"]').text()).toBe('2.9.0')
    expect(wrapper.find('[data-test="update-check"]').exists()).toBe(false)
  })

  // An older server answers 404: the About block stays as it was.
  it('keeps the old About block without /api/update', async () => {
    useServerUpdateStore().supported = false
    useSettingsStore().update = { current: '2.7.0', latest: '2.8.0', url: 'https://github.com/x', available: true }
    const wrapper = mount(SettingsPageContent)

    expect(wrapper.find('[data-test="update-panel"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="update-available"]').exists()).toBe(true)
    expect(wrapper.find('#updates').exists()).toBe(false)
    expect(wrapper.get('#about h2').text()).toBe('About')

    // The news of a release are there, and so is the word for them.
    await wrapper.get('input[aria-label="Search settings"]').setValue('update')
    expect(wrapper.get('[role="status"]').text()).toBe('1 setting matches.')
  })
})

describe('SettingsPageContent: theme, search, sections (#5874)', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', memoryStorage())
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    setActivePinia(createPinia())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  const themeButton = (wrapper: ReturnType<typeof mount>, label: string) =>
    wrapper.findAll('[data-setting="theme"] button').find((b) => b.text() === label)!

  it('marks System and remembers it', async () => {
    const wrapper = mount(SettingsPageContent)

    expect(themeButton(wrapper, 'System').attributes('aria-pressed')).toBe('true')

    await themeButton(wrapper, 'Dark').trigger('click')
    expect(themeButton(wrapper, 'Dark').attributes('aria-pressed')).toBe('true')
    expect(themeButton(wrapper, 'System').attributes('aria-pressed')).toBe('false')

    await themeButton(wrapper, 'System').trigger('click')
    expect(themeButton(wrapper, 'System').attributes('aria-pressed')).toBe('true')
    expect(localStorage.getItem('theme')).toBe('system')
  })

  it('lists the sections, Updates included', () => {
    useServerUpdateStore().setStatus(availableStatus)
    const wrapper = mount(SettingsPageContent)

    const links = wrapper.findAll('nav[aria-label="Settings sections"] a')
    expect(links.map((a) => a.text())).toEqual(['Appearance', 'Notifications', 'Menu', 'Keyboard', 'Editor', 'Logs', 'Email relay', 'Updates', 'About'])
    expect(links.map((a) => a.attributes('href'))).toEqual(['#appearance', '#notifications', '#menu', '#keyboard', '#editor', '#logs', '#email', '#updates', '#about'])
    expect(links[0].attributes('aria-current')).toBe('true')
  })

  it('fades the settings that do not match and marks the match', async () => {
    const wrapper = mount(SettingsPageContent)

    await wrapper.get('input[aria-label="Search settings"]').setValue('sho')

    expect(wrapper.get('[data-setting="single-key-shortcuts"]').classes()).not.toContain('settings-row--dim')
    expect(wrapper.get('[data-setting="single-key-shortcuts"] mark').text()).toBe('sho')
    expect(wrapper.get('[data-setting="pin-header"]').classes()).toContain('settings-row--dim')
    // «Desktop notifications» matches too: its long text says it «shows» a notification.
    // And «Show log context in the list».
    expect(wrapper.get('[role="status"]').text()).toBe('7 settings match.')
  })

  it('says when nothing matches', async () => {
    const wrapper = mount(SettingsPageContent)

    await wrapper.get('input[aria-label="Search settings"]').setValue('zzz')

    expect(wrapper.text()).toContain('No settings match «zzz».')
    expect(wrapper.findAll('.settings-row--dim').length).toBe(15)

    await wrapper.get('.settings__empty button').trigger('click')

    expect((wrapper.get('input[aria-label="Search settings"]').element as HTMLInputElement).value).toBe('')
    expect(wrapper.find('.settings__empty').exists()).toBe(false)
    expect(wrapper.findAll('.settings-row--dim').length).toBe(0)
  })

  it('keeps the hint to one line and shows the rest behind More', async () => {
    const wrapper = mount(SettingsPageContent)
    const row = wrapper.get('[data-setting="key-hints"]')
    const more = row.get('button[aria-expanded]')
    const text = row.get(`#${more.attributes('aria-controls')}`)

    expect(more.attributes('aria-expanded')).toBe('false')
    expect(text.attributes('style')).toContain('display: none')

    await more.trigger('click')

    expect(more.attributes('aria-expanded')).toBe('true')
    expect(text.attributes('style') ?? '').not.toContain('display: none')
  })

  it('opens the long text when only it matches the search', async () => {
    const wrapper = mount(SettingsPageContent)

    await wrapper.get('input[aria-label="Search settings"]').setValue('screen reader')

    expect(wrapper.get('[data-setting="single-key-shortcuts"] button[aria-expanded]').attributes('aria-expanded')).toBe('true')
  })
})

// Settings › Menu › Navigation (#9245): switches the menu layout in place.
describe('SettingsPageContent: navigation layout', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', memoryStorage())
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    setActivePinia(createPinia())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  const navButton = (wrapper: ReturnType<typeof mount>, label: string) =>
    wrapper.findAll('[data-setting="nav-variant"] button').find((b) => b.text().startsWith(label))!

  it('A by default', () => {
    const wrapper = mount(SettingsPageContent)

    expect(navButton(wrapper, 'A').attributes('aria-pressed')).toBe('true')
  })

  it('C is built (#9246): picking it switches the menu', async () => {
    const wrapper = mount(SettingsPageContent)

    expect(navButton(wrapper, 'C').attributes('aria-disabled')).toBeUndefined()
    expect(wrapper.get('[data-setting="nav-variant"]').text()).toContain('One Observability screen')
    await navButton(wrapper, 'C').trigger('click')
    expect(useSettingsStore().navVariant).toBe('c')
  })

  it('B is built (#9246): picking it switches the menu', async () => {
    const wrapper = mount(SettingsPageContent)

    expect(navButton(wrapper, 'B').attributes('aria-disabled')).toBeUndefined()
    await navButton(wrapper, 'B').trigger('click')
    expect(useSettingsStore().navVariant).toBe('b')
  })
})

// Plan #12454, section 5: a look hides what it has no use for.
describe('SettingsPageContent: settings of another look', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', memoryStorage())
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    setActivePinia(createPinia())
  })
  afterEach(() => {
    setShell(null)
    vi.unstubAllGlobals()
  })

  it('are not shown, and keep their value for the look that has them', async () => {
    useSettingsStore().setNavVariant('c')
    const wrapper = mount(SettingsPageContent)
    const rows = () => ['nav-variant', 'pin-header'].map((id) => wrapper.find(`[data-setting="${id}"]`).exists())
    expect(rows()).toEqual([true, true])

    setShell({ component: { template: '<div/>' }, navVariant: 'a', hiddenSettings: ['nav-variant', 'pin-header'] })
    await wrapper.vm.$nextTick()
    expect(rows()).toEqual([false, false])
    expect(useSettingsStore().navVariant).toBe('c')

    setShell(null)
    await wrapper.vm.$nextTick()
    expect(rows()).toEqual([true, true])
  })
})

describe('SettingsPageContent: the sections beside the page', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', memoryStorage())
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    setActivePinia(createPinia())
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    document.body.innerHTML = ''
  })

  it.each([[true, 1], [false, 0]])('admin %s: the audit log stands among them %i times', async (is_admin, times) => {
    useProfileStore().$patch({ token: 'x', profile: { is_admin } as never })
    const place = document.body.appendChild(document.createElement('aside'))
    const Page = defineComponent({
      components: { SettingsPageContent },
      setup: () =>
        providePageSides({
          isOn: ref(true),
          places: { list: shallowRef(place), detail: shallowRef(null) },
          used: { list: ref(0), detail: ref(0) }
        }),
      template: '<SettingsPageContent />'
    })
    const wrapper = mount(Page, { global: { stubs: { RouterLink: RouterLinkStub } } })
    await nextTick()
    expect(place.querySelectorAll('a[href="#editor"]')).toHaveLength(1)
    expect(wrapper.findAllComponents('[data-test="settings-audit"]')).toHaveLength(times)
    wrapper.unmount()
  })
})
