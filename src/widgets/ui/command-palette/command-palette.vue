<script lang="ts" setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import { type Command, filterCommands, hiddenMatch } from '@/shared/lib/command-palette'
import { plainCountOf } from '@/shared/lib/formats/count-text'
import { useTypedKeys } from '@/shared/lib/lazy-window'
import { AppDialog, HighlightText, IconSvg } from '@/shared/ui'
import { usePaletteCommands } from './use-palette-commands'

const emit = defineEmits<{ close: [] }>()

// Open as long as it is mounted.
const dialog = ref<InstanceType<typeof AppDialog> | null>(null)
const list = ref<HTMLElement | null>(null)
onMounted(() => dialog.value?.open())
onBeforeUnmount(() => dialog.value?.close())

const uid = useId()
const listId = `${uid}-list`
const optionId = (index: number) => `${uid}-option-${index}`

const commands = usePaletteCommands()
const query = ref(useTypedKeys())
const sections = computed(() => filterCommands(commands.value, query.value))
const flat = computed(() => sections.value.flatMap((section) => section.commands))
const activeIndex = ref(0)
const indexOf = (command: Command) => flat.value.indexOf(command)
// On the right: the hidden word a row was found by (it takes a setting's
// section place; a page keeps its «N new» after it), else the row's own note.
const noteOf = (command: Command) => {
  const word = hiddenMatch(command, query.value)
  if (!word) return command.note
  if (command.group === 'settings' || !command.note || command.note === word) return word
  return `${word} · ${command.note}`
}

watch(query, () => {
  activeIndex.value = 0
  list.value?.scrollTo?.({ top: 0 })
})

const status = computed(() => {
  const n = flat.value.length
  if (n === 0) return 'Nothing matches.'
  return `${plainCountOf(n, 'result')}.`
})

const move = async (step: number) => {
  const n = flat.value.length
  if (!n) return
  activeIndex.value = (activeIndex.value + step + n) % n
  await nextTick()
  document.getElementById(optionId(activeIndex.value))?.scrollIntoView?.({ block: 'nearest' })
}

// Close first: focus goes back to where it was, then the command moves on.
let chosen: Command | undefined
const run = (command: Command | undefined) => {
  if (!command) return
  chosen = command
  dialog.value?.close()
}
const onClosed = () => {
  emit('close')
  chosen?.run()
  chosen = undefined
}

const onKeydown = (e: KeyboardEvent) => {
  if (e.key === 'ArrowDown') {
    e.preventDefault()
    move(1)
  } else if (e.key === 'ArrowUp') {
    e.preventDefault()
    move(-1)
  } else if (e.key === 'Enter' && !e.isComposing) {
    e.preventDefault()
    run(flat.value[activeIndex.value])
  }
}
</script>

<template>
  <Teleport to="body">
    <AppDialog
      ref="dialog"
      title="Go to"
      width="sm"
      bare
      light
      data-test="command-palette"
      @closed="onClosed"
    >
      <div class="palette">
        <div class="palette__search">
          <IconSvg
            class="palette__search-icon"
            name="search"
          />
          <input
            v-model="query"
            class="palette__input"
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-autocomplete="list"
            :aria-controls="listId"
            :aria-activedescendant="flat.length ? optionId(activeIndex) : undefined"
            aria-label="Go to a page, project, setting or action"
            placeholder="Page, project, setting or action"
            autocomplete="off"
            spellcheck="false"
            @keydown="onKeydown"
          >
          <button
            type="button"
            class="palette__close"
            aria-label="Close"
            @click="dialog?.close()"
          >
            Esc
          </button>
        </div>

        <div
          :id="listId"
          ref="list"
          class="palette__list"
          role="listbox"
          aria-label="Results"
        >
          <div
            v-for="section in sections"
            :key="section.id"
            role="group"
            :aria-labelledby="`${uid}-${section.id}`"
          >
            <div
              :id="`${uid}-${section.id}`"
              class="palette__group"
            >
              {{ section.title }}
            </div>
            <div
              v-for="command in section.commands"
              :id="optionId(indexOf(command))"
              :key="command.id"
              class="palette__item"
              :class="{ 'palette__item--active': indexOf(command) === activeIndex }"
              role="option"
              :aria-selected="indexOf(command) === activeIndex"
              :data-command="command.id"
              @click="run(command)"
              @mousemove="activeIndex = indexOf(command)"
            >
              <span class="palette__item-icon">
                <IconSvg
                  v-if="command.icon"
                  :name="command.icon"
                  class="palette__icon"
                />
              </span>
              <span class="palette__item-label">
                <HighlightText
                  :text="command.label"
                  :query="query"
                />
              </span>
              <span
                v-if="noteOf(command)"
                class="palette__item-note"
              >{{ noteOf(command) }}</span>
            </div>
          </div>

          <p
            v-if="!flat.length"
            class="palette__empty"
          >
            Nothing matches «{{ query.trim() }}».
          </p>
        </div>

        <div
          class="palette__footer"
          aria-hidden="true"
        >
          <span><kbd class="palette__kbd">↑↓</kbd> choose</span>
          <span><kbd class="palette__kbd">Enter</kbd> open</span>
          <span><kbd class="palette__kbd">Esc</kbd> close</span>
        </div>

        <p
          class="sr-only"
          role="status"
        >
          {{ status }}
        </p>
      </div>
    </AppDialog>
  </Teleport>
</template>

<style lang="scss" scoped>
.palette {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  color: var(--text);
}

.palette__search {
  display: flex;
  flex: none;
  align-items: center;
  gap: 9px;
  height: 38px;
  margin: 10px;
  padding: 0 10px;
  border-radius: 6px;
  outline: 2px solid var(--focus);
  outline-offset: -2px;
  background: var(--field);
}

.palette__search-icon {
  flex: none;
  width: 16px;
  height: 16px;
  color: var(--text-3);
}

.palette__input {
  flex: 1;
  min-width: 0;
  outline: none;
  background: transparent;
  color: var(--text);
  font-size: 14px;

  &::placeholder {
    color: var(--text-3);
  }

  // 16 px: iOS zooms into a smaller field.
  @media (max-width: 639px) {
    font-size: 16px;
  }
}

.palette__close,
.palette__kbd {
  @apply font-mono;

  padding: 0 5px;
  border: 1px solid var(--line);
  border-radius: 4px;
  color: var(--text-2);
  font-size: 11px;
  line-height: 17px;
}

.palette__close {
  flex: none;

  &:hover {
    background: var(--field-hover);
  }

  &:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: 2px;
  }

  @media (max-width: 639px) {
    min-width: 44px;
    height: 38px;
    border: 0;
  }
}

.palette__list {
  flex: 1;
  max-height: 380px;
  padding: 0 10px 10px;
  overflow-y: auto;
  overscroll-behavior: contain;

  @media (max-width: 639px) {
    max-height: none;
  }
}

.palette__group {
  padding: 8px 8px 3px;
  color: var(--text-3);
  font-size: 12px;
  font-weight: 500;
}

.palette__item {
  display: flex;
  align-items: center;
  gap: 9px;
  min-height: 30px;
  padding: 4px 8px;
  border-radius: 6px;
  font-size: 13px;
  cursor: pointer;

  @media (max-width: 639px) {
    min-height: 44px;
  }
}

.palette__item--active {
  background: var(--chosen);
  color: var(--on-chosen);
  font-weight: 500;

  .palette__item-icon,
  .palette__item-note {
    color: inherit;
  }
}

.palette__item-icon {
  flex: none;
  width: 16px;
  height: 16px;
  color: var(--text-2);
}

.palette__icon {
  width: 16px;
  height: 16px;
}

.palette__item-label {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.palette__item-note {
  flex: none;
  color: var(--text-3);
  font-size: 12px;
  font-weight: 400;
}

.palette__empty {
  padding: 24px 16px;
  color: var(--text-2);
  font-size: 13px;
  text-align: center;
}

// No key hints on a phone: no keyboard.
.palette__footer {
  display: flex;
  flex: none;
  gap: 18px;
  padding: 8px 18px;
  border-top: 1px solid var(--edge);
  color: var(--text-3);
  font-size: 12px;

  @media (max-width: 639px) {
    display: none;
  }
}
</style>
