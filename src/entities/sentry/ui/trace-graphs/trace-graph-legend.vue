<script lang="ts" setup>
// What the colours of a trace graph mean.
// `filled`: a chart whose failed bars are filled, not outlined.
defineProps<{ external?: boolean; filled?: boolean }>()
</script>

<template>
  <p class="trace-legend">
    <span><i /> worked</span>
    <span><i :class="filled ? 'trace-legend__err-fill' : 'trace-legend__err'" /> failed</span>
    <span><i class="trace-legend__longest" /> took the most time</span>
    <span v-if="external"><i class="trace-legend__external" /> sends nothing itself, known only from the call to it</span>
  </p>
</template>

<style lang="scss" scoped>
.trace-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 16px;
  padding: 0 2px;
  color: var(--text-3);
  font-size: 12px;

  i {
    display: inline-block;
    width: 12px;
    height: 8px;
    margin-right: 4px;
    border-radius: 2px;
    background: rgb(var(--blue-500));
  }

  .trace-legend__err {
    background: var(--err-bg);
    box-shadow: inset 0 0 0 1.5px var(--err);
  }

  .trace-legend__err-fill {
    background: rgb(var(--rose-400));
  }

  .trace-legend__longest {
    background: var(--accent);
  }

  .trace-legend__external {
    border: 1px dashed var(--text-3);
    background: none;
  }
}
</style>
