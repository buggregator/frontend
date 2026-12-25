import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, ref } from 'vue'
import type { CallGraph } from '../../lib/call-graph'
import RenderGraph from './render-graph.vue'

const flow = vi.hoisted(() => ({ api: {} as Record<string, unknown>, moveStart: (_: unknown) => {} }))
vi.mock('@vue-flow/core', () => ({
  VueFlow: defineComponent({ name: 'VueFlow', emits: ['nodes-initialized'], template: '<div />' }),
  useVueFlow: () => flow.api,
  BaseEdge: { template: '<i />' },
  Handle: { template: '<i />' },
  Position: {},
  MarkerType: {}
}))
vi.mock('../../lib/vue-flow', () => ({
  NODE_WIDTH: 200,
  NODE_HEIGHT: 50,
  mapToVueFlow: () => ({ nodes: [{ id: 'main', position: { x: 400, y: 0 } }], edges: [] })
}))
vi.mock('../../lib/profile-traits', () => ({ useProfileTraits: () => ref({}), countText: () => '' }))

// The whole of this graph is always at 21 %.
const WHOLE = { zoom: 0.21, x: 0, y: 0 }
const viewport = ref({ ...WHOLE })
const dimensions = ref({ width: 0, height: 0 })
const fitView = vi.fn(async () => void (viewport.value = { ...WHOLE }))

type Canvas = { fit: () => void; zoomIn: () => void }
const openAt = async (width: number) => {
  dimensions.value = { width, height: 600 }
  const w = mount(RenderGraph, { props: { graph: { nodes: [], calls: [] } as unknown as CallGraph, metric: 'wt', path: ['main'], selected: '', height: 600 } })
  w.getComponent({ name: 'VueFlow' }).vm.$emit('nodes-initialized')
  await flushPromises()
  return w.vm as unknown as Canvas
}
const resize = async (width: number) => {
  dimensions.value = { width, height: 600 }
  await flushPromises()
}

enableAutoUnmount(afterEach)

describe('RenderGraph: how it opens', () => {
  beforeEach(() => {
    fitView.mockClear()
    flow.api = {
      viewport, dimensions, fitView,
      setViewport: (to: typeof WHOLE) => (viewport.value = to),
      setCenter: vi.fn(),
      zoomIn: () => (viewport.value = { ...viewport.value, zoom: 0.5 }),
      zoomOut: vi.fn(),
      onMoveStart: (fn: typeof flow.moveStart) => (flow.moveStart = fn)
    }
  })

  it('a narrow pane: at the start of the path, to be read', async () => {
    await openAt(390)
    expect(viewport.value).toEqual({ zoom: 0.8, x: 195 - 500 * 0.8, y: 24 })
  })

  it('a wide pane too, and again once a side column makes it narrow', async () => {
    await openAt(982)
    expect(viewport.value).toMatchObject({ zoom: 0.8, x: 491 - 500 * 0.8 })
    await resize(654)
    expect(viewport.value).toMatchObject({ zoom: 0.8, x: 327 - 500 * 0.8 })
  })

  it('after «Fit» a new width fits again', async () => {
    const canvas = await openAt(390)
    canvas.fit()
    await resize(360)
    expect(viewport.value.zoom).toBe(0.21)
    expect(fitView).toHaveBeenCalledTimes(3)
  })

  it('what the person moved stays; a move of its own is none', async () => {
    const canvas = await openAt(390)
    flow.moveStart({ event: { sourceEvent: null } })
    await resize(380)
    expect(fitView).toHaveBeenCalledTimes(2)
    canvas.zoomIn()
    await resize(370)
    expect(viewport.value.zoom).toBe(0.5)
  })

  it('a drag is a move of the person', async () => {
    await openAt(390)
    flow.moveStart({ event: { sourceEvent: {} } })
    fitView.mockClear()
    await resize(350)
    expect(fitView).not.toHaveBeenCalled()
  })
})
