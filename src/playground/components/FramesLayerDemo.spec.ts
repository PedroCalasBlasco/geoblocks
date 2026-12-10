import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import type { FramesOptions, LayerConfig } from '@/map/types/layers'
import FramesLayerDemo from './FramesLayerDemo.vue'

/** `GBMap` simulado: pinta su slot y guarda las capas que recibe. */
const MapStub = defineComponent({
  name: 'GBMap',
  props: { layers: { type: Array, default: () => [] } },
  setup:
    (_props, { slots }) =>
    () =>
      h('div', slots.default?.()),
})
const ControlsStub = defineComponent({
  name: 'GBMapTimeControls',
  props: {
    timeline: { type: Array, default: () => [] },
    currentTimeIndex: { type: Number, default: 0 },
    isPlaying: { type: Boolean, default: false },
    stepMs: { type: Number, default: 0 },
  },
  emits: ['update:currentTimeIndex', 'update:isPlaying'],
  setup: () => () => h('div'),
})

const RADAR: LayerConfig = {
  id: 'radar',
  name: 'Radar',
  type: 'frames',
  visible: true,
  options: {
    frames: ['2026-12-08T10:00Z', '2026-12-08T10:10Z', '2026-12-08T10:20Z'].map((time) => ({
      time,
      url: `${time}/{z}/{x}/{y}.png`,
    })),
    current: 1,
  },
}

function mountDemo(layers: LayerConfig[] = [RADAR]) {
  return mount(FramesLayerDemo, {
    props: { center: [41, -1] as [number, number], zoom: 7, layers },
    global: {
      stubs: { GBMap: MapStub, GBMapTimeControls: ControlsStub },
    },
  })
}

function shownCurrent(wrapper: ReturnType<typeof mountDemo>): number {
  const layers = wrapper.findComponent(MapStub).props('layers') as LayerConfig[]
  return (layers[0]?.options as FramesOptions).current
}

describe('FramesLayerDemo', () => {
  it('gives the controls the times of the frames and starts at the current frame', () => {
    const wrapper = mountDemo()
    const controls = wrapper.findComponent(ControlsStub)
    expect(controls.props('timeline')).toEqual(
      (RADAR.options as FramesOptions).frames.map(({ time }) => new Date(time)),
    )
    expect(controls.props('currentTimeIndex')).toBe(1)
    expect(shownCurrent(wrapper)).toBe(1)
  })

  it('shows the frame the controls choose', async () => {
    const wrapper = mountDemo()
    await wrapper.findComponent(ControlsStub).vm.$emit('update:currentTimeIndex', 2)
    expect(shownCurrent(wrapper)).toBe(2)
  })

  it('has no controls without a frames layer', () => {
    const tiles = { ...RADAR, type: 'tiles', options: { url: 'x/{z}/{x}/{y}' } } as LayerConfig
    expect(mountDemo([tiles]).findComponent(ControlsStub).exists()).toBe(false)
  })
})
