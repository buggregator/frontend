<script lang="ts" setup>
import { useNow, useTitle } from '@vueuse/core'
import { storeToRefs } from 'pinia'
import { computed, onMounted, provide, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { UpdatePanel, useServerUpdateStore } from '@/entities/server-update'
import { SmtpRelayStatus } from '@/entities/smtp'
import { IDE_KEYS, IDE_TITLES_TO_KEYS_MAP } from '@/shared/constants'
import { SETTINGS_ITEMS, SETTINGS_SECTIONS } from '@/shared/constants/settings-catalog'
import { pathToIDEFilePath } from '@/shared/lib/helpers/pathToIDEFilePath'
import { usePageSide, useShell } from '@/shared/lib/shell'
import { STICKY_LIMIT_MAX } from '@/shared/lib/sticky-events'
import { isShortcutsOverlayOpen } from '@/shared/lib/use-global-shortcuts'
import { type NavVariant, useProfileStore, useSettingsStore } from '@/shared/stores'
import { type FilePathMapping, RouteName } from '@/shared/types'
import {
  AppButton,
  HeaderToolbarPortal,
  PageSide,
  SearchField,
  SegmentedControl,
  type SegmentedOption,
  SelectField,
  SwitchField,
  TextField
} from '@/shared/ui'
import { version } from '../../../../../package.json' with { type: 'json' }
import { SETTINGS_SEARCH, useSettingsSearch } from '../../lib/settings-search'
import { useHashTarget } from '../../lib/use-hash-target'
import { useSectionSpy } from '../../lib/use-section-spy'
import { SettingsDesktopNotifications } from '../settings-desktop-notifications'
import { SettingsLook } from '../settings-look'
import { SettingsMenuItems } from '../settings-menu-items'
import { SettingsRow } from '../settings-row'
import { SettingsSection } from '../settings-section'

const settingsStore = useSettingsStore()
const {
  changeNavbar,
  changeEventCountsVisibility,
  changeSingleKeyShortcuts,
  changeKeyHints,
  changeMonologInlineContext,
  changeActiveCodeEditor,
  setCustomFilePathMapping,
  changeIsActiveFilePathMapping,
  setStickyLimit
} = settingsStore
const {
  themeMode,
  isFixedHeader,
  isVisibleEventCounts,
  isSingleKeyShortcutsEnabled,
  isKeyHintsEnabled,
  isMonologInlineContext,
  stickyLimit,
  navVariant,
  customFilePathMapping,
  isActiveFilePathMapping,
  codeEditor,
  apiVersion,
  update
} = storeToRefs(settingsStore)

// GET /api/update: null on older servers, which keep the About block as it was.
const updateStore = useServerUpdateStore()
const {
  status: updateStatus,
  supported: isUpdateSupported,
  loadedVersion,
  checking,
  checkMessage,
  starting,
  actionError,
  restartGaveUp,
  checkAvailableAt
} = storeToRefs(updateStore)
// «Last checked 2 h ago» and the Check now countdown move on while the page is open.
const now = useNow({ interval: 1000 })

const THEME_OPTIONS: SegmentedOption<'light' | 'dark' | 'system'>[] = [
  { value: 'light', label: 'Light', icon: 'sun' },
  { value: 'dark', label: 'Dark', icon: 'moon' },
  { value: 'system', label: 'System' }
]

const NAV_OPTIONS: SegmentedOption<NavVariant>[] = [
  { value: 'a', label: 'A · Observe on top' },
  { value: 'b', label: 'B · By data kind' },
  { value: 'c', label: 'C · One Observability screen' }
]

// Settings the shell in use has no use for are neither shown nor found.
const shell = useShell()
const isHidden = (id: string) => !!shell.value?.hiddenSettings?.includes(id)
const aboutWithNews = {
  ...SETTINGS_ITEMS.about,
  keywords: [...SETTINGS_ITEMS.about.keywords, 'update', 'release']
}
const sections = computed(() =>
  // «Updates» needs GET /api/update, older servers have none.
  SETTINGS_SECTIONS.filter((section) => section.id !== 'updates' || updateStatus.value).map(
    (section) => ({
      ...section,
      items: section.items
        .filter((item) => !isHidden(item.id))
        .map((item) => (item.id === 'about' && !updateStatus.value ? aboutWithNews : item))
    })
  )
)

const search = useSettingsSearch(() => sections.value)
provide(SETTINGS_SEARCH, search)
const { query, matches } = search

// The sections stand beside the page, in a shell that has the place.
const { isOn: isSideOn } = usePageSide('list')
const { isAdmin } = storeToRefs(useProfileStore())

const isSearching = computed(() => query.value.trim() !== '')
const sectionMatches = (id: string) =>
  sections.value.find((s) => s.id === id)?.items.some((item) => matches.value.has(item.id)) ?? false
const isDim = (id: string) => isSearching.value && !sectionMatches(id)
const matchCount = computed(() => matches.value.size)
const searchStatus = computed(() => {
  if (!isSearching.value) return ''
  if (matchCount.value === 0) return 'No settings match.'
  return matchCount.value === 1 ? '1 setting matches.' : `${matchCount.value} settings match.`
})

// The field may stand in the header of the page, outside this component.
const clearSearch = () => {
  query.value = ''
  document.querySelector<HTMLInputElement>('input[aria-label="Search settings"]')?.focus()
}

// The list on the left (tabs on a phone) jumps to a section and moves the
// focus there, so Tab goes on inside it.
const router = useRouter()
const route = useRoute()
// The news of an older server are in About: links to #updates lead there.
const sectionOf = (hash: string) =>
  hash === '#updates' && isUpdateSupported.value === false ? 'about' : hash.slice(1)
const { active: activeSection, setActive } = useSectionSpy(
  () => sections.value.map((s) => s.id),
  () => route?.hash ?? '',
  sectionOf
)
const main = ref<HTMLElement | null>(null)
useHashTarget(() => route?.hash ?? '', main, sectionOf)
const goToSection = (id: string) => {
  const el = document.getElementById(id)
  if (!el) return
  setActive(id)
  el.scrollIntoView({ block: 'start' })
  el.focus({ preventScroll: true })
  router.replace({ hash: `#${id}` })
}

// On a phone the chosen one of three long names may stand out of the control.
onMounted(() => {
  for (const box of main.value?.querySelectorAll<HTMLElement>('.s-wide') ?? []) {
    const chosen = box.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (!chosen) continue
    const [a, b] = [box.getBoundingClientRect(), chosen.getBoundingClientRect()]
    box.scrollLeft += b.left - a.left - (a.width - b.width) / 2
  }
})

const LIMIT_OPTIONS = Array.from({ length: STICKY_LIMIT_MAX }, (_, i) => ({ value: String(i + 1) }))
const EDITOR_OPTIONS = Object.entries(IDE_TITLES_TO_KEYS_MAP).map(([value, label]) => ({ value, label }))

const LINKS = [
  { label: 'GitHub', href: 'https://github.com/buggregator' },
  { label: 'Documentation', href: 'https://docs.buggregator.dev' },
  { label: 'Discord', href: 'https://discord.gg/vDsCD3EKUB' }
]

const clientVersion = ref(!version || version === '0.0.1' ? '@dev' : `v${version}`)

const serverVersion = computed(() =>
  String(apiVersion.value).match(/^[0-9.]+.*$/) ? `v${apiVersion.value}` : `@${apiVersion.value}`
)

const changeActiveCustomMapping = () => {
  changeIsActiveFilePathMapping(!isActiveFilePathMapping.value)
}

const newFilePathMapping = ref<FilePathMapping>({ source_path: '', target_path: '' })

const clearMapping = (index: number) => {
  setCustomFilePathMapping(customFilePathMapping.value.filter((_, i) => i !== index))
}

const isVisibleSaveButton = computed(
  () =>
    newFilePathMapping.value.source_path.trim() !== '' &&
    newFilePathMapping.value.target_path.trim() !== ''
)

const saveMapping = () => {
  if (isVisibleSaveButton.value) {
    const trimmedMapping: FilePathMapping = {
      source_path: newFilePathMapping.value.source_path.trim(),
      target_path: newFilePathMapping.value.target_path.trim()
    }
    setCustomFilePathMapping([...customFilePathMapping.value, trimmedMapping])
    newFilePathMapping.value = { source_path: '', target_path: '' }
  }
}

useTitle('Settings | Buggregator')
</script>

<template>
  <div class="settings-content">
    <HeaderToolbarPortal>
      <SearchField
        v-model="query"
        class="settings__search"
        placeholder="Search settings"
        label="Search settings"
      />
    </HeaderToolbarPortal>
    <div
      class="settings"
      :class="{ 'settings--alone': isSideOn }"
    >
      <PageSide>
        <nav
          class="settings__nav"
          aria-label="Settings sections"
        >
          <a
            v-for="section in sections"
            :key="section.id"
            :href="`#${section.id}`"
            class="settings__nav-link"
            :class="{
              'settings__nav-link--active': activeSection === section.id,
              'settings__nav-link--dim': isSearching && !sectionMatches(section.id)
            }"
            :aria-current="activeSection === section.id ? 'true' : undefined"
            @click.prevent="goToSection(section.id)"
          >
            {{ section.title }}
          </a>
          <!-- A page of its own; the design has it among the sections. -->
          <RouterLink
            v-if="isSideOn && isAdmin"
            class="settings__nav-link"
            :to="{ name: RouteName.Audit }"
            data-test="settings-audit"
          >
            Audit log
          </RouterLink>
        </nav>
      </PageSide>

      <div
        ref="main"
        class="settings__main"
      >
        <p
          class="sr-only"
          role="status"
        >
          {{ searchStatus }}
        </p>
        <p
          v-if="isSearching && matchCount === 0"
          class="settings__empty"
        >
          No settings match «{{ query.trim() }}».
          <AppButton @click="clearSearch">
            Clear search
          </AppButton>
        </p>

        <SettingsSection
          id="appearance"
          title="Appearance"
        >
          <SettingsLook />
          <SettingsRow
            v-slot="{ labelId, hintId }"
            :item="SETTINGS_ITEMS.theme"
          >
            <SegmentedControl
              :model-value="themeMode"
              :options="THEME_OPTIONS"
              :aria-labelledby="labelId"
              :aria-describedby="hintId"
              @update:model-value="settingsStore.setThemeMode"
            />
          </SettingsRow>

          <SettingsRow
            v-if="!isHidden(SETTINGS_ITEMS.pinHeader.id)"
            v-slot="{ hintId }"
            :item="SETTINGS_ITEMS.pinHeader"
          >
            <SwitchField
              :model-value="isFixedHeader"
              :label="SETTINGS_ITEMS.pinHeader.label"
              hide-label
              :described-by="hintId"
              @update:model-value="changeNavbar()"
            />
          </SettingsRow>

          <SettingsRow
            v-if="!isHidden(SETTINGS_ITEMS.eventCounts.id)"
            v-slot="{ hintId }"
            :item="SETTINGS_ITEMS.eventCounts"
          >
            <SwitchField
              :model-value="isVisibleEventCounts"
              :label="SETTINGS_ITEMS.eventCounts.label"
              hide-label
              :described-by="hintId"
              @update:model-value="changeEventCountsVisibility()"
            />
          </SettingsRow>

          <SettingsRow
            v-slot="{ hintId }"
            :item="SETTINGS_ITEMS.stickyLimit"
          >
            <div class="s-select s-select--narrow">
              <SelectField
                :label="SETTINGS_ITEMS.stickyLimit.label"
                hide-label
                size="md"
                :options="LIMIT_OPTIONS"
                :model-value="String(stickyLimit)"
                :described-by="hintId"
                data-test="sticky-limit"
                @update:model-value="setStickyLimit(Number($event))"
              />
            </div>
          </SettingsRow>
        </SettingsSection>

        <SettingsSection
          id="notifications"
          title="Notifications"
        >
          <SettingsDesktopNotifications />
        </SettingsSection>

        <SettingsSection
          id="menu"
          title="Menu"
        >
          <SettingsRow
            v-if="!isHidden(SETTINGS_ITEMS.navVariant.id)"
            v-slot="{ labelId, hintId }"
            :item="SETTINGS_ITEMS.navVariant"
          >
            <SegmentedControl
              :model-value="navVariant"
              :options="NAV_OPTIONS"
              class="s-wide"
              :aria-labelledby="labelId"
              :aria-describedby="hintId"
              data-test="nav-variant"
              @update:model-value="settingsStore.setNavVariant"
            />
          </SettingsRow>
          <SettingsMenuItems />
        </SettingsSection>

        <SettingsSection
          id="keyboard"
          title="Keyboard"
        >
          <SettingsRow
            v-slot="{ hintId }"
            :item="SETTINGS_ITEMS.singleKey"
          >
            <SwitchField
              :model-value="isSingleKeyShortcutsEnabled"
              :label="SETTINGS_ITEMS.singleKey.label"
              hide-label
              :described-by="hintId"
              @update:model-value="changeSingleKeyShortcuts()"
            />
          </SettingsRow>

          <SettingsRow
            v-slot="{ hintId }"
            :item="SETTINGS_ITEMS.keyHints"
          >
            <SwitchField
              :model-value="isKeyHintsEnabled"
              :label="SETTINGS_ITEMS.keyHints.label"
              hide-label
              :described-by="hintId"
              @update:model-value="changeKeyHints()"
            />
          </SettingsRow>

          <SettingsRow :item="SETTINGS_ITEMS.allKeys">
            <AppButton
              data-test="all-keys"
              @click="isShortcutsOverlayOpen = true"
            >
              Open the list
            </AppButton>
          </SettingsRow>
        </SettingsSection>

        <SettingsSection
          id="editor"
          title="Editor"
        >
          <SettingsRow :item="SETTINGS_ITEMS.codeEditor">
            <template #default="{ hintId }">
              <div class="s-select">
                <SelectField
                  :label="SETTINGS_ITEMS.codeEditor.label"
                  hide-label
                  size="md"
                  :options="EDITOR_OPTIONS"
                  :model-value="codeEditor"
                  :described-by="hintId"
                  @update:model-value="changeActiveCodeEditor($event as IDE_KEYS)"
                />
              </div>
            </template>

            <template #extra>
              <div class="s-example">
                <span class="s-example__hint">Example link:</span>
                <code class="s-example__code">
                  {{ pathToIDEFilePath(codeEditor, '/App/Modules/Logger.php', 12) }}
                </code>
              </div>
            </template>
          </SettingsRow>

          <SettingsRow :item="SETTINGS_ITEMS.pathMapping">
            <template #default="{ hintId }">
              <SwitchField
                :model-value="isActiveFilePathMapping"
                :label="SETTINGS_ITEMS.pathMapping.label"
                hide-label
                :described-by="hintId"
                @update:model-value="changeActiveCustomMapping()"
              />
            </template>

            <template #extra>
              <div
                v-if="isActiveFilePathMapping"
                class="s-mapping"
              >
                <div
                  v-for="(pathMap, index) in customFilePathMapping"
                  :key="index"
                  class="s-mapping__row"
                >
                  <div class="s-mapping__field">
                    <span class="s-mapping__hint">Source</span>
                    <span class="s-mapping__value">{{ pathMap.source_path }}</span>
                  </div>

                  <div class="s-mapping__field">
                    <span class="s-mapping__hint">Target</span>
                    <span class="s-mapping__value">{{ pathMap.target_path }}</span>
                  </div>

                  <AppButton
                    size="form"
                    icon="times"
                    icon-only
                    label="Remove mapping"
                    @click="clearMapping(index)"
                  />
                </div>

                <div class="s-mapping__row">
                  <div class="s-mapping__field">
                    <TextField
                      v-model="newFilePathMapping.source_path"
                      label="Source"
                    />
                  </div>

                  <div class="s-mapping__field">
                    <TextField
                      v-model="newFilePathMapping.target_path"
                      label="Target"
                    />
                  </div>

                  <AppButton
                    size="form"
                    icon="plus"
                    :disabled="!isVisibleSaveButton"
                    @click="saveMapping"
                  >
                    Add
                  </AppButton>
                </div>
              </div>
            </template>
          </SettingsRow>
        </SettingsSection>

        <SettingsSection
          id="logs"
          title="Logs"
        >
          <SettingsRow
            v-slot="{ hintId }"
            :item="SETTINGS_ITEMS.monologContext"
          >
            <SwitchField
              :model-value="isMonologInlineContext"
              :label="SETTINGS_ITEMS.monologContext.label"
              hide-label
              :described-by="hintId"
              @update:model-value="changeMonologInlineContext()"
            />
          </SettingsRow>
        </SettingsSection>

        <SettingsSection
          id="email"
          title="Email relay"
        >
          <SettingsRow :item="SETTINGS_ITEMS.emailRelay">
            <template #extra>
              <SmtpRelayStatus />
            </template>
          </SettingsRow>
        </SettingsSection>

        <!-- Servers with /api/update. -->
        <SettingsSection
          v-if="updateStatus"
          id="updates"
          title="Updates"
          :dim="isDim('updates')"
        >
          <UpdatePanel
            :status="updateStatus"
            :loaded-version="loadedVersion"
            :checking="checking"
            :check-message="checkMessage"
            :starting="starting"
            :action-error="actionError"
            :restart-gave-up="restartGaveUp"
            :now="now.getTime()"
            :fallback-version="apiVersion"
            :check-available-at="checkAvailableAt"
            @check="updateStore.check()"
            @start="updateStore.start($event)"
            @reload="updateStore.reload()"
          />
        </SettingsSection>

        <SettingsSection
          id="about"
          title="About"
          :dim="isDim('about')"
        >
          <!-- An older server has no Updates section: the news is here. -->
          <p
            v-if="!updateStatus && update?.available"
            class="s-about__news"
            data-test="update-available"
          >
            Buggregator {{ update.latest }} is available (you run {{ update.current }}).
            <a
              :href="update.url"
              target="_blank"
              rel="noopener noreferrer"
            >Release notes<span class="sr-only"> (opens in a new tab)</span></a>
          </p>
          <dl class="s-about">
            <dt>Server</dt>
            <dd class="s-about__version">
              {{ serverVersion || '—' }}
              <span
                v-if="!updateStatus && update && !update.available"
                class="s-about__note"
                data-test="update-current"
              >Up to date</span>
            </dd>
            <dt>Interface</dt>
            <dd class="s-about__version">
              {{ clientVersion || '—' }}
            </dd>
            <dt>Links</dt>
            <dd class="s-about__links">
              <a
                v-for="link in LINKS"
                :key="link.href"
                :href="link.href"
                target="_blank"
                rel="noopener noreferrer"
              >{{ link.label }}<span class="sr-only"> (opens in a new tab)</span></a>
            </dd>
          </dl>
        </SettingsSection>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.settings-content {
  padding: 16px clamp(12px, 3%, 24px) 48px;
}

.settings__search {
  width: 100%;
  max-width: 260px;
}

/* The sections on the left, the cards no wider than a line reads well. */
.settings {
  display: grid;
  grid-template-columns: 170px minmax(0, 720px);
  justify-content: center;
  gap: 24px;
}

.settings--alone {
  grid-template-columns: minmax(0, 860px);
  justify-content: start;
}

.desk-side .settings__nav {
  align-self: stretch;
  padding: 8px 4px 8px 12px;
}

.settings__nav {
  position: sticky;
  top: 16px;
  display: flex;
  flex-direction: column;
  align-self: start;
  gap: 1px;
}

.settings__nav-link {
  display: flex;
  align-items: center;
  height: 28px;
  padding: 0 8px;
  border-radius: 6px;
  color: var(--text-2);
  font-size: 13px;

  &:hover {
    background: var(--field);
    color: var(--text);
  }

  &:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: -2px;
  }
}

.settings__nav-link--active,
.settings__nav-link--active:hover {
  background: var(--chosen);
  color: var(--on-chosen);
  font-weight: 500;
}

.settings__nav-link--dim {
  opacity: 0.4;
}

.settings__main {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}

.settings__empty {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  color: var(--text-2);
  font-size: 13px;
}

/* Phone: the sections are a line on top that scrolls sideways. */
@media (max-width: 767px) {
  .settings-content {
    padding: 0 12px 32px;
  }

  .settings {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .settings__nav {
    top: 0;
    z-index: 10;
    flex-direction: row;
    align-self: stretch;
    margin: 0 -12px;
    padding: 4px 12px;
    overflow-x: auto;
    border-bottom: 1px solid var(--edge);
    background: var(--page);
    scrollbar-width: none;
  }

  .settings__nav-link {
    flex: none;
    height: 40px;
    padding: 0 12px;
  }

  .settings__search {
    max-width: none;
  }
}

/* Three long names: they scroll inside the control on a phone. */
.s-wide {
  max-width: 100%;
  overflow-x: auto;
}

.s-select {
  width: 200px;
}

.s-select--narrow {
  width: 80px;
}

/* Editor: example link and path mapping, under their rows */
.s-example {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0 8px;
  margin-top: 8px;
}

.s-example__hint,
.s-mapping__hint {
  color: var(--text-3);
  font-size: 12px;
}

.s-example__code {
  @apply font-mono;

  color: var(--link);
  font-size: 12px;
  overflow-wrap: anywhere;
}

.s-mapping {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 12px;
}

.s-mapping__row {
  display: flex;
  align-items: flex-end;
  gap: 8px;
}

.s-mapping__field {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.s-mapping__value {
  @apply font-mono;

  font-size: 12.5px;
  overflow-wrap: anywhere;
}

.s-about {
  display: grid;
  grid-template-columns: 110px minmax(0, 1fr);
  gap: 6px 12px;
  padding: 8px 14px 14px;
  font-size: 13px;

  dt {
    color: var(--text-3);
  }

  a {
    color: var(--link);

    &:hover {
      text-decoration: underline;
    }

    // Phone: a line of its own height to tap.
    @media (max-width: 639px) {
      padding-block: 10px;
    }
  }
}

.s-about__version {
  @apply font-mono;

  font-size: 12.5px;
}

.s-about__note {
  margin-left: 8px;
  color: var(--ok);
}

.s-about__links {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 14px;
}

.s-about__news {
  margin: 4px 14px 0;
  padding: 9px 12px;
  border-radius: 6px;
  background: var(--chosen);
  color: var(--text);
  font-size: 13px;

  a {
    color: var(--link);
    font-weight: 500;
    text-decoration: underline;
  }
}
</style>
