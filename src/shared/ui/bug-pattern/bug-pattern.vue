<script lang="ts" setup>
import { useId } from 'vue'

// The pattern of the brand book behind a place without content: beetles in
// braces, one of them orange. It fills its positioned parent, keeps to the
// right and leaves the left side to the words. Decoration only.
const id = `bug-${useId()}`

// x, y, how strong. The orange one is at 0, 0.
const QUIET = [
  [137.67, -167.2, 0.36],
  [275.33, 0, 0.27],
  [-137.67, 167.2, 0.27],
  [137.67, 167.2, 0.3],
  [-275.33, 334.4, 0.14],
  [0, 334.4, 0.3],
  [-413, 501.6, 0.17],
  [-137.67, 501.6, 0.24]
]
</script>

<template>
  <svg
    class="bug-pattern"
    viewBox="0 0 1200 760"
    preserveAspectRatio="xMaxYMid slice"
    aria-hidden="true"
  >
    <defs>
      <g
        :id="id"
        stroke-linecap="round"
        stroke-linejoin="round"
        transform="scale(1.0258)"
      >
        <path
          v-for="side in [-1, 1]"
          :key="side"
          class="bug-pattern__brace"
          :transform="`scale(${side} 1) translate(106 0) scale(0.33)`"
          d="M-111-200C-67-188-54-158-54-109V-68Q-54-6 0 0Q-54 6-54 68V109C-54 158-67 188-111 200"
        />
        <g transform="scale(0.51)">
          <path
            class="bug-pattern__body"
            d="M-52-52A52 52 0 0 1 52-52ZM-68-41H68V-11Q68 97 0 97Q-68 97-68-11Z"
          />
          <path
            class="bug-pattern__legs"
            d="M-75-47l-24-25M75-47l24-25M-78 7h-24M78 7h24M-59 67l-22 23M59 67l22 23"
          />
          <path
            class="bug-pattern__cross"
            d="M-21-3l42 42M21-3l-42 42"
          />
        </g>
      </g>
    </defs>
    <g transform="translate(1008 228) rotate(-26.46)">
      <use
        v-for="[x, y, strength] in QUIET"
        :key="`${x} ${y}`"
        :href="`#${id}`"
        :transform="`translate(${x} ${y})`"
        :opacity="strength"
      />
      <use
        class="bug-pattern__hot"
        :href="`#${id}`"
      />
    </g>
  </svg>
</template>

<style lang="scss" scoped>
// The colours go into the copies of <use> as inherited properties.
.bug-pattern {
  --bug: rgb(var(--blue-400));
  --bug-brace: rgb(var(--blue-600));

  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}

.bug-pattern__hot {
  --bug: var(--accent);
  --bug-brace: rgb(var(--blue-300));
}

.bug-pattern__brace {
  fill: none;
  stroke: var(--bug-brace);
  stroke-width: 26;
}

.bug-pattern__body {
  fill: var(--bug);
}

.bug-pattern__legs {
  stroke: var(--bug);
  stroke-width: 17;
}

.bug-pattern__cross {
  stroke: rgb(var(--gray-950));
  stroke-width: 13;
}
</style>
