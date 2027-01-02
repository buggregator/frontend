<script lang="ts" setup>
import { useIntersectionObserver } from '@vueuse/core'
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { numberText } from '@/shared/lib/formats/count-text'
import { MAX_KIND, useEventsStore } from '@/shared/stores'

// The end of a list of one kind, while the server has older events: they come
// by themselves when the end is near, or by the button.
const props = defineProps<{
  // What scrolls.
  root?: HTMLElement | null
  // A search or a filter of the page is on: it would load all there is to find
  // nothing, so only the button does.
  isNarrowed?: boolean
}>()
const emit = defineEmits<{ load: [] }>()

const store = useEventsStore()
const isLoading = computed(() => !!store.kind?.isLoadingOlder)
const error = computed(() => store.kind?.olderError)
const count = computed(() => store.kindEvents.length)
const isFull = computed(() => count.value >= MAX_KIND)

const el = ref<HTMLElement>()
const isNear = ref(false)
useIntersectionObserver(el, ([entry]) => (isNear.value = entry.isIntersecting), {
  root: computed(() => props.root ?? undefined),
  rootMargin: '800px 0px'
})
// What has just come moves the end away: the observer needs a moment to see it.
let timer: ReturnType<typeof setTimeout> | undefined
watch(
  () => isNear.value && !props.isNarrowed && !isLoading.value && !error.value && !isFull.value,
  (is) => {
    clearTimeout(timer)
    if (is) timer = setTimeout(() => emit('load'), 150)
  }
)
onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <div
    ref="el"
    class="feed-older"
    data-test="feed-older"
  >
    <p role="status">
      <template v-if="isLoading">
        Loading older events
      </template>
      <template v-else-if="error">
        Could not load older events. {{ error }}
      </template>
      <template v-else-if="isFull">
        The newest {{ numberText(count) }} are here. Filter the list to reach older ones.
      </template>
      <template v-else-if="isNarrowed">
        Looked through the newest {{ numberText(count) }}.
      </template>
    </p>
    <button
      v-if="!isLoading && !isFull"
      type="button"
      class="feed-older__button"
      @click="emit('load')"
    >
      {{ error ? 'Try again' : isNarrowed ? 'Look through older ones' : 'Show older events' }}
    </button>
  </div>
</template>

<style lang="scss" scoped>
.feed-older {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  align-items: center;
  justify-content: center;
  min-height: 48px;
  padding: 8px 12px;
  color: var(--text-2);
  font-size: 12.5px;
}

.feed-older__button {
  color: var(--link);

  &:hover {
    text-decoration: underline;
  }

  @media (max-width: 700px) {
    min-height: 40px;
  }
}
</style>
