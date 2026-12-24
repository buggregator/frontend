<script lang="ts" setup>
import { BaseEdge, type EdgeProps, type GraphNode } from '@vue-flow/core'
import { computed } from 'vue'
import { backEdgePath } from '../../lib/vue-flow'

// A call back up to a caller of its caller: the default edges join the bottom of a node to the top of one below, and
// would run across the nodes. This one goes beside them instead.
const props = defineProps<EdgeProps>()

const box = (node: GraphNode) => ({ ...node.computedPosition, ...node.dimensions })
const path = computed(() => backEdgePath(box(props.sourceNode), box(props.targetNode)))
</script>

<template>
  <BaseEdge
    :id="id"
    :path="path"
    :marker-end="markerEnd"
  />
</template>
