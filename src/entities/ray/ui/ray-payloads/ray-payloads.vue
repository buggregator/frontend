<script lang="ts" setup>
import { computed } from 'vue'
import { rayColorBorderClass, rayColorClass } from '../../lib/ray-color'
import { buildRayItems, type RayItem } from '../../lib/ray-items'
import { COMPONENT_TYPE_MAP } from '../../lib/use-ray/config'
import { RayEventTypes, type RayPayload } from '../../types'

type Props = {
  payloads: RayPayload[]
}

const props = defineProps<Props>()

const getComponent = (type: string) => COMPONENT_TYPE_MAP[type as RayEventTypes]

const built = computed(() => buildRayItems(props.payloads || []))

const items = computed(() =>
  built.value.items.filter((item) => item.payload.type && getComponent(item.payload.type))
)

// A bare ray()->green() / ->large(): nothing to style, say what was sent.
const orphanModifiers = computed(() => {
  if (items.value.length) return ''
  const { color, size } = built.value.modifiers
  return [color && `color: ${color}`, size && `size: ${size}`].filter(Boolean).join(', ')
})

const itemClasses = (item: RayItem) => [
  ...(item.color ? ['ray-payloads__item--colored', ...rayColorBorderClass(item.color), ...rayColorClass(item.color)] : []),
  ...(item.size ? [`ray-payloads__item--${item.size}`] : [])
]
</script>

<template>
  <div class="ray-payloads">
    <div
      v-for="(item, i) in items"
      :key="`${i}-${item.payload.type}`"
      class="ray-payloads__item"
      :class="itemClasses(item)"
      :data-color="item.color"
      :data-size="item.size"
    >
      <Component
        :is="getComponent(item.payload.type).view"
        v-bind="{ ...getComponent(item.payload.type).getProps(item.payload) }"
      />
    </div>

    <p
      v-if="orphanModifiers"
      class="ray-payloads__modifiers"
    >
      {{ orphanModifiers }}
    </p>
  </div>
</template>

<style lang="scss" scoped>
.ray-payloads {
  @apply flex flex-col gap-2;
}

.ray-payloads__item {
  @apply min-w-0;
}

// The frames and notes inside write in --text: here that is the colour of the item.
.ray-payloads__item--colored {
  --text: currentColor;

  @apply border-l-4 pl-2;
}

/* ->small() / ->large(): Ray scales the text of the entry; snippets and dumps
   set their own size, so it is set on them too. */
.ray-payloads__item--sm,
.ray-payloads__item--sm :deep(code.hljs),
.ray-payloads__item--sm :deep(pre) {
  @apply text-2xs;
}

.ray-payloads__item--lg,
.ray-payloads__item--lg :deep(code.hljs),
.ray-payloads__item--lg :deep(pre) {
  @apply text-lg;
}

.ray-payloads__modifiers {
  color: var(--text-3);
  font-size: 12px;
  font-style: italic;
}
</style>
