<script lang="ts" setup>
import { computed, onMounted, ref, toRef, useId, watch } from 'vue'
import { errorLine } from '@/shared/lib/plugin-words'
import { AppButton, IconSvg, SegmentedControl } from '@/shared/ui'
import { CodeArea, TextField } from '@/shared/ui/fields'
import { isPluginName, NAME_RULE, usePluginDraft } from '../../lib'
import type { PluginFile, PluginSample } from '../../types'
import PluginOutcome from './plugin-outcome.vue'

// The text of a plugin, what it makes of caught requests while it is typed,
// and the save.
type Props = {
  samples: PluginSample[]
  // The text of a saved plugin: its name stays.
  existing?: boolean
}
const props = defineProps<Props>()
const name = defineModel<string>('name', { required: true })
const source = defineModel<string>('source', { required: true })
const emit = defineEmits<{ saved: [plugin: PluginFile] }>()

const { outcomes, isTrying, verdict, tryAll, isSaving, saveError, isNameTaken, save } = usePluginDraft({
  name,
  source,
  samples: toRef(props, 'samples')
})
onMounted(tryAll)

const picked = ref('')
watch(
  () => props.samples,
  (samples) => {
    if (!samples.some((s) => s.id === picked.value)) picked.value = samples[0]?.id ?? ''
  },
  { immediate: true }
)
const options = computed(() => props.samples.map(({ id, label }) => ({ value: id, label })))
const outcome = computed(() => outcomes.value[picked.value])
const badLine = computed(() => {
  const now = outcome.value
  return now && 'result' in now ? errorLine(now.result.error) : null
})

const summary = computed(() => {
  const { total, cards } = verdict.value
  if (!total) return null
  if (cards === total) {
    return { tone: 'ok', icon: 'check', text: total === 1 ? 'Makes a card' : `Makes a card of all ${total} requests` } as const
  }
  return { tone: 'warn', icon: 'alert', text: total === 1 ? 'Makes no card' : `Makes a card of ${cards} of ${total} requests` } as const
})

const nameError = computed(() => (isPluginName(name.value) ? '' : NAME_RULE))
const isNameShown = ref(false)
const submit = async (overwrite = !!props.existing) => {
  isNameShown.value = true
  if (nameError.value) return
  const plugin = await save(overwrite)
  if (plugin) emit('saved', plugin)
}

const outcomeId = useId()
</script>

<template>
  <div class="plugin-editor">
    <div
      v-if="!existing"
      class="plugin-editor__name"
    >
      <TextField
        v-model="name"
        label="Name"
        mono
        suffix=".lua"
        spellcheck="false"
        autocomplete="off"
        :error="isNameShown ? nameError : ''"
        data-test="plugin-name-field"
      />
    </div>

    <div class="plugin-editor__panes">
      <CodeArea
        v-model="source"
        label="Text of the plugin"
        :bad-line="badLine"
        :invalid="!!badLine"
        :described-by="outcomeId"
        data-test="plugin-source"
      />
      <div class="plugin-editor__right">
        <div
          v-if="samples.length"
          class="plugin-editor__try"
        >
          <b>Try on</b>
          <SegmentedControl
            v-if="samples.length > 1"
            v-model="picked"
            :options="options"
            label="Try on"
            class="plugin-editor__samples"
          />
          <span v-else>{{ samples[0].label }}</span>
          <span
            class="plugin-editor__verdict"
            :class="summary && !isTrying && `plugin-editor__verdict--${summary.tone}`"
            role="status"
            data-test="plugin-verdict"
          >
            <template v-if="isTrying">Trying it…</template>
            <template v-else-if="summary"><IconSvg
              :name="summary.icon"
              size="xs"
            />{{ summary.text }}</template>
          </span>
        </div>
        <p
          v-else
          class="plugin-editor__hint"
        >
          There is no caught request to try it on. The file is still checked when you save it.
        </p>

        <div
          :id="outcomeId"
          class="plugin-editor__outcome"
          :aria-busy="isTrying"
        >
          <PluginOutcome
            v-if="outcome"
            :outcome="outcome"
            :name="name"
          />
        </div>
      </div>
    </div>

    <div class="plugin-editor__foot">
      <p
        v-if="saveError"
        class="rule-callout"
        role="alert"
        data-test="plugin-save-error"
      >
        {{ saveError }}
      </p>
      <p
        v-if="isNameTaken"
        class="rule-callout"
        role="alert"
        data-test="plugin-name-taken"
      >
        <span>There is a plugin «{{ name }}» already. Give another name, or replace it: its text stays among the
          earlier versions.</span>
        <AppButton
          :busy="isSaving"
          @click="submit(true)"
        >
          Replace it
        </AppButton>
      </p>
      <p class="plugin-editor__hint">
        It works from the next request, no restart.
      </p>
      <AppButton
        size="form"
        variant="primary"
        :busy="isSaving"
        data-test="plugin-save"
        @click="submit()"
      >
        {{ isSaving ? 'Saving…' : 'Save' }}
      </AppButton>
    </div>
  </div>
</template>

<style lang="scss" scoped>
@use 'src/shared/ui/rule-kit/rule-kit' as *;

.plugin-editor {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
}

.plugin-editor__name {
  width: min(22rem, 100%);
}

.plugin-editor__try {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  font-size: 13px;
}

// Code on the left, its card on the right; each scrolls by itself. Under
// 1000 px one stands under the other and the window scrolls.
.plugin-editor__panes,
.plugin-editor__right {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-content: start;
  gap: 12px;
}

@media (min-width: 1000px) {
  .plugin-editor {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
  }

  .plugin-editor__panes {
    --code-area-h: 100%;

    flex: 1;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    grid-template-rows: minmax(0, 1fr);
    align-content: stretch;
    gap: 16px;
    min-height: 0;
  }

  .plugin-editor__right {
    grid-template-rows: auto minmax(0, 1fr);
    min-height: 0;
  }

  .plugin-editor__outcome {
    overflow: auto;
  }
}

// Many requests: their row scrolls, not the window.
.plugin-editor__samples {
  max-width: 100%;
  overflow-x: auto;
}

.plugin-editor__verdict {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--text-3);
  font-size: 12.5px;
}

.plugin-editor__verdict--ok {
  color: var(--ok);
}

.plugin-editor__verdict--warn {
  color: var(--warn);
}

// The card of the text before stays until the new one is there.
.plugin-editor__outcome[aria-busy='true'] {
  opacity: 0.6;
}

.plugin-editor__hint {
  flex: 1;
  color: var(--text-3);
  font-size: 12.5px;
}

// Under the text at every height of the window.
.plugin-editor__foot {
  position: sticky;
  bottom: -16px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  margin: 0 calc(-1 * var(--dlg-side, 16px)) -16px;
  padding: 10px var(--dlg-side, 16px);
  border-top: 1px solid var(--dlg-line, var(--seg-line));
  background: var(--pop);

  .rule-callout {
    flex: 1 0 100%;
  }
}
</style>
