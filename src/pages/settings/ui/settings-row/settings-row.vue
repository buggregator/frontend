<script lang="ts" setup>
import { computed, ref, useId } from 'vue'
import type { SettingItem } from '@/shared/constants/settings-catalog'
import { HighlightText } from '@/shared/ui'
import { matchesQuery, useSettingMatch } from '../../lib/settings-search'

type Props = {
  item: SettingItem
}

const props = defineProps<Props>()

const { query, isMatch } = useSettingMatch(() => props.item.id)

const uid = useId()
const labelId = `${uid}-label`
const hintId = `${uid}-hint`
const moreId = `${uid}-more`

const isMoreOpen = ref(false)
// A search that hits only the long text opens it, so the match is visible.
const isMoreShown = computed(
  () =>
    isMoreOpen.value ||
    (!!props.item.more &&
      !!query.value.trim() &&
      matchesQuery(query.value, [props.item.more]) &&
      !matchesQuery(query.value, [props.item.label, props.item.hint]))
)
</script>

<template>
  <div
    class="settings-row"
    :class="{ 'settings-row--dim': !isMatch }"
    :data-setting="item.id"
  >
    <div class="settings-row__main">
      <div class="settings-row__info">
        <div
          :id="labelId"
          class="settings-row__label"
        >
          <HighlightText
            :text="item.label"
            :query="query"
          />
        </div>
        <div
          :id="hintId"
          class="settings-row__hint"
        >
          <HighlightText
            :text="item.hint"
            :query="query"
          />
          <button
            v-if="item.more"
            type="button"
            class="settings-row__more"
            :aria-expanded="isMoreShown"
            :aria-controls="moreId"
            @click="isMoreOpen = !isMoreShown"
          >
            {{ isMoreShown ? 'Less' : 'More' }}<span class="sr-only"> about {{ item.label }}</span>
          </button>
        </div>
        <p
          v-if="item.more"
          v-show="isMoreShown"
          :id="moreId"
          class="settings-row__more-text"
        >
          <HighlightText
            :text="item.more"
            :query="query"
          />
        </p>
      </div>

      <slot
        :label-id="labelId"
        :hint-id="hintId"
      />
    </div>

    <slot name="extra" />
  </div>
</template>

<style lang="scss" scoped>
.settings-row {
  padding: 12px 14px;
  transition: opacity 0.12s;

  & + & {
    border-top: 1px solid var(--edge);
  }
}

// A search hides nothing: rows that do not match fade.
.settings-row--dim {
  opacity: 0.4;
}

.settings-row__main {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.settings-row__info {
  flex: 1;
  min-width: 0;
}

.settings-row__label {
  color: var(--text);
  font-size: 13px;
  font-weight: 600;
}

.settings-row__hint,
.settings-row__more-text {
  margin-top: 2px;
  color: var(--text-2);
  font-size: 13px;
  line-height: 1.5;
}

.settings-row__more {
  margin-left: 4px;
  color: var(--link);

  &:hover {
    text-decoration: underline;
  }
}

.settings-row__more-text {
  margin-top: 6px;
}

// Phone: a wide control (the theme buttons) goes under the label instead of
// squeezing it; «More» gets 44 px to tap without breaking the line.
@media (max-width: 639px) {
  .settings-row__main {
    @apply flex-wrap gap-y-2;
  }

  .settings-row__info {
    min-width: 10rem;
  }

  .settings-row__more {
    padding: 0.875rem 0.25rem;
    margin: -0.875rem -0.25rem -0.875rem 0;
  }
}
</style>
