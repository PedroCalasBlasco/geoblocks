import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, nextTick, ref } from 'vue'
import { provideTheme } from '@/core/composables/useTheme'
import GBMapSwipe from './GBMapSwipe.vue'
import type { MapAdapter } from '@/map/types/map'
import type { SwipeProps } from '@/map/types/SwipeProps'

/** Tamaño que jsdom no calcula: el de un mapa de 400 × 200. */
const WIDTH = 400
const HEIGHT = 200

function fakeAdapter() {
  return {
    getZoom: () => 8,
    setZoom: vi.fn(),
    getCenter: () => ({ lat: 40, lng: -3.6 }),
    on: vi.fn(),
    off: vi.fn(),
    setLayerClip: vi.fn(),
  } satisfies MapAdapter
}
type FakeAdapter = ReturnType<typeof fakeAdapter>

const mounted: VueWrapper[] = []

/** El texto con los espacios duros del formato de porcentaje como espacios normales. */
const plain = (text: string | undefined) => text?.replace(/\s/g, ' ')

function mountSwipe(props: Partial<SwipeProps> = {}, adapter = fakeAdapter()) {
  const wrapper = mount(GBMapSwipe, {
    props: { mapAdapter: adapter, leftLayers: ['before'], rightLayers: ['after'], ...props },
  })
  mounted.push(wrapper)
  return { wrapper, adapter, divider: wrapper.get('[role="slider"]') }
}

/** El último recorte de cada capa. */
function lastClips(adapter: FakeAdapter) {
  const clips = new Map<string, unknown>()
  for (const [id, rect] of adapter.setLayerClip.mock.calls) clips.set(id, rect)
  return Object.fromEntries(clips)
}

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(WIDTH)
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(HEIGHT)
})

afterEach(() => {
  mounted.splice(0).forEach((wrapper) => wrapper.unmount())
  vi.restoreAllMocks()
})

describe('GBMapSwipe', () => {
  describe('render and ARIA', () => {
    it('is a slider with its value in percent', () => {
      const { divider } = mountSwipe({ modelValue: 0.3 })
      expect(divider.attributes()).toMatchObject({
        'aria-label': 'Cortinilla de comparación',
        'aria-valuemin': '0',
        'aria-valuemax': '100',
        'aria-valuenow': '30',
        'aria-orientation': 'horizontal',
        tabindex: '0',
      })
      expect(plain(divider.attributes('aria-valuetext'))).toBe('Izquierda 30 %, derecha 70 %')
    })

    it('says top and bottom with a horizontal bar', () => {
      const { wrapper, divider } = mountSwipe({ orientation: 'horizontal', modelValue: 0.25 })
      expect(wrapper.classes()).toContain('gb-map-swipe--horizontal')
      expect(divider.attributes('aria-orientation')).toBe('vertical')
      expect(plain(divider.attributes('aria-valuetext'))).toBe('Arriba 25 %, abajo 75 %')
    })

    it('shows the labels and names the sides with them', () => {
      const { wrapper, divider } = mountSwipe({ leftLabel: 'Antes', rightLabel: 'Después' })
      expect(wrapper.findAll('.gb-map-swipe__label').map((label) => label.text())).toEqual([
        'Antes',
        'Después',
      ])
      expect(plain(divider.attributes('aria-valuetext'))).toBe('Antes 50 %, Después 50 %')
    })

    it('shows no labels by default', () => {
      expect(mountSwipe().wrapper.find('.gb-map-swipe__label').exists()).toBe(false)
    })

    it('places the bar at the position', () => {
      const { wrapper } = mountSwipe({ modelValue: 0.3 })
      expect(wrapper.attributes('style')).toContain('--gb-map-swipe-position: 30%')
    })
  })

  describe('clipping', () => {
    it('clips each list of layers to its side of the bar', async () => {
      const { adapter } = mountSwipe({ modelValue: 0.25 })
      await nextTick()
      expect(lastClips(adapter)).toEqual({
        before: { x: 0, y: 0, width: 100, height: HEIGHT },
        after: { x: 100, y: 0, width: 300, height: HEIGHT },
      })
    })

    it('follows the bar and the orientation', async () => {
      const { wrapper, adapter } = mountSwipe()
      await wrapper.setProps({ orientation: 'horizontal', modelValue: 0.5 })
      expect(lastClips(adapter)).toEqual({
        before: { x: 0, y: 0, width: WIDTH, height: 100 },
        after: { x: 0, y: 100, width: WIDTH, height: 100 },
      })
    })

    it('unclips a layer taken out of the lists', async () => {
      const { wrapper, adapter } = mountSwipe()
      await nextTick()
      await wrapper.setProps({ rightLayers: ['other'] })
      expect(adapter.setLayerClip).toHaveBeenCalledWith('after', null)
      expect(lastClips(adapter)).toHaveProperty('other')
    })

    it('unclips every layer when unmounted', async () => {
      const { wrapper, adapter } = mountSwipe()
      await nextTick()
      wrapper.unmount()
      expect(lastClips(adapter)).toEqual({ before: null, after: null })
    })

    it('does not clip before the map has a size (it would hide the layers)', async () => {
      vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(0)
      const { adapter } = mountSwipe()
      await nextTick()
      expect(adapter.setLayerClip).not.toHaveBeenCalled()
    })
  })

  describe('keyboard and v-model', () => {
    it('moves the bar with the keys and emits update:modelValue', async () => {
      const { divider, wrapper } = mountSwipe()
      await divider.trigger('keydown', { key: 'ArrowRight' })
      await divider.trigger('keydown', { key: 'Home' })
      await divider.trigger('keydown', { key: 'Enter' })
      expect(wrapper.emitted('update:modelValue')).toEqual([[0.55], [0]])
    })

    it('does not emit when the bar is already at the edge', async () => {
      const { divider, wrapper } = mountSwipe({ modelValue: 1 })
      await divider.trigger('keydown', { key: 'End' })
      expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    })

    it('works with v-model', async () => {
      const position = ref(0.5)
      const adapter = fakeAdapter()
      const wrapper = mount(
        defineComponent({
          setup: () => () =>
            h(GBMapSwipe, {
              mapAdapter: adapter,
              modelValue: position.value,
              'onUpdate:modelValue': (value: number) => (position.value = value),
            }),
        }),
      )
      mounted.push(wrapper)
      await wrapper.get('[role="slider"]').trigger('keydown', { key: 'PageUp' })
      expect(position.value).toBe(0.25)
      position.value = 0.8
      await nextTick()
      expect(wrapper.get('[role="slider"]').attributes('aria-valuenow')).toBe('80')
    })
  })

  describe('dragging', () => {
    it('follows the pointer while it is pressed', async () => {
      const { wrapper, divider } = mountSwipe()
      wrapper.element.getBoundingClientRect = () =>
        ({ left: 0, top: 0, width: WIDTH, height: HEIGHT }) as DOMRect
      await divider.trigger('pointermove', { clientX: 300, clientY: 0 })
      await divider.trigger('pointerdown', { button: 0, pointerId: 1 })
      await divider.trigger('pointermove', { clientX: 100, clientY: 0 })
      await divider.trigger('pointerup', { pointerId: 1 })
      await divider.trigger('pointermove', { clientX: 300, clientY: 0 })
      expect(wrapper.emitted('update:modelValue')).toEqual([[0.25]])
    })

    it('ignores the secondary button', async () => {
      const { wrapper, divider } = mountSwipe()
      await divider.trigger('pointerdown', { button: 2, pointerId: 1 })
      await divider.trigger('pointermove', { clientX: 100, clientY: 0 })
      expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    })
  })

  describe('theme', () => {
    it('uses the dark theme without prop or provideTheme', () => {
      expect(mountSwipe().wrapper.classes()).toContain('gb-map-swipe--dark')
    })

    it('inherits provideTheme and lets the theme prop win', () => {
      const withTheme = (props: Partial<SwipeProps>) => {
        const wrapper = mount(
          defineComponent({
            setup() {
              provideTheme('light')
              return () => h(GBMapSwipe, { mapAdapter: fakeAdapter(), ...props })
            },
          }),
        )
        mounted.push(wrapper)
        return wrapper.get('.gb-map-swipe').classes()
      }
      expect(withTheme({})).toContain('gb-map-swipe--light')
      expect(withTheme({ theme: 'dark' })).toContain('gb-map-swipe--dark')
    })
  })
})
