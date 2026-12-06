import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, nextTick } from 'vue'
import { provideTheme } from '@/core/composables/useTheme'
import GBMapElevationProfile from './GBMapElevationProfile.vue'
import type { ElevationProfileProps, ElevationProvider } from '@/map/types/ElevationProfileProps'
import type {
  MapAdapter,
  MapGraphic,
  MapPointerEventType,
  MapPointerHandler,
} from '@/map/types/map'

const LINE: [number, number][] = [
  [-4, 40],
  [-3.9, 40],
]

/** Adaptador que deja lanzar eventos de puntero y guarda gráficos e interacción. */
function fakeAdapter() {
  const handlers = new Map<MapPointerEventType, Set<MapPointerHandler>>()
  const adapter = {
    getZoom: () => 10,
    setZoom: vi.fn(),
    getCenter: () => ({ lat: 40, lng: -4 }),
    on: vi.fn(),
    off: vi.fn(),
    setGraphics: vi.fn(),
    setInteraction: vi.fn(),
    onPointer: (type: MapPointerEventType, handler: MapPointerHandler) => {
      if (!handlers.has(type)) handlers.set(type, new Set())
      handlers.get(type)?.add(handler)
      return () => handlers.get(type)?.delete(handler)
    },
  } satisfies MapAdapter
  return Object.assign(adapter, {
    fire: (type: MapPointerEventType, lng = 0, lat = 0) =>
      handlers.get(type)?.forEach((handler) => handler({ type, latlng: { lat, lng } })),
    listeners: () => [...handlers.values()].reduce((sum, set) => sum + set.size, 0),
  })
}
type FakeAdapter = ReturnType<typeof fakeAdapter>

/** Alturas que suben 10 m por punto. */
const rising: ElevationProvider = async (points) => points.map((_, index) => 600 + index * 10)

const mounted: VueWrapper[] = []

function mountProfile(
  props: Partial<ElevationProfileProps> = {},
  adapter = fakeAdapter(),
  slots: Record<string, string> = {},
) {
  const wrapper = mount(GBMapElevationProfile, {
    props: { elevation: rising, mapAdapter: adapter, samples: 5, ...props },
    slots,
    attachTo: document.body,
  })
  mounted.push(wrapper)
  return { wrapper, adapter, button: wrapper.get('.gb-elevation__button') }
}

const flush = () => new Promise((resolve) => setTimeout(resolve))
const plain = (text: string) => text.replace(/\s/g, ' ')
const lastGraphics = (adapter: FakeAdapter): MapGraphic[] =>
  adapter.setGraphics.mock.lastCall?.[1] ?? []

afterEach(() => {
  mounted.splice(0).forEach((wrapper) => wrapper.unmount())
})

describe('GBMapElevationProfile', () => {
  describe('render', () => {
    it('shows a button to draw and no panel without a line', () => {
      const { wrapper, button } = mountProfile()
      expect(button.attributes()).toMatchObject({
        'aria-label': 'Dibujar un perfil de elevación',
        'aria-pressed': 'false',
      })
      expect(wrapper.find('.gb-elevation__panel').exists()).toBe(false)
    })

    it('shows the stats and the chart of a given line', async () => {
      const { wrapper } = mountProfile({ line: LINE })
      expect(wrapper.get('.gb-elevation__message').text()).toBe('Calculando el perfil…')
      await flush()
      const stats = wrapper.findAll('.gb-elevation__stat').map((stat) => plain(stat.text()))
      expect(stats).toEqual([
        'Longitud8,52 km',
        'Mínima600 m',
        'Máxima640 m',
        'Subida40 m',
        'Bajada0 m',
      ])
      expect(wrapper.find('.gb-elevation-chart').exists()).toBe(true)
      expect(wrapper.emitted('profile-changed')?.[0]?.[0]).toMatchObject({ stats: { max: 640 } })
    })

    it('uses feet and miles with imperial units', async () => {
      const { wrapper } = mountProfile({ line: LINE, units: 'imperial' })
      await flush()
      expect(plain(wrapper.get('.gb-elevation__stats').text())).toContain('1969 ft')
    })

    it('says so when the heights fail', async () => {
      const failing: ElevationProvider = async () => {
        throw new Error('caído')
      }
      const { wrapper } = mountProfile({ line: LINE, elevation: failing })
      await flush()
      expect(wrapper.get('.gb-elevation__message').text()).toBe(
        'No se pudieron obtener las alturas',
      )
      expect(wrapper.emitted('profile-error')).toHaveLength(1)
    })

    it('says so when no height came back', async () => {
      const empty: ElevationProvider = async (points) => points.map(() => null)
      const { wrapper } = mountProfile({ line: LINE, elevation: empty })
      await flush()
      expect(wrapper.text()).toContain('Sin alturas en esta línea')
    })
  })

  describe('drawing', () => {
    it('takes the clicks while drawing and builds the line', async () => {
      const { wrapper, adapter, button } = mountProfile()
      await button.trigger('click')
      expect(button.attributes('aria-pressed')).toBe('true')
      expect(adapter.setInteraction).toHaveBeenLastCalledWith(expect.any(String), {
        cursor: 'crosshair',
        doubleClickZoom: false,
        captureClicks: true,
      })
      adapter.fire('click', -4, 40)
      adapter.fire('click', -3.9, 40)
      adapter.fire('dblclick')
      await flush()
      expect(wrapper.emitted('update:line')).toEqual([[LINE]])
      expect(adapter.setInteraction).toHaveBeenLastCalledWith(expect.any(String), null)
      expect(button.attributes('aria-pressed')).toBe('false')
    })

    it('ignores the map while not drawing', () => {
      const { wrapper, adapter } = mountProfile()
      adapter.fire('click', -4, 40)
      adapter.fire('dblclick')
      expect(wrapper.emitted('update:line')).toBeUndefined()
    })

    it('paints the line being drawn up to the cursor', async () => {
      const { adapter, button } = mountProfile()
      await button.trigger('click')
      adapter.fire('click', -4, 40)
      adapter.fire('pointermove', -3.95, 40)
      await nextTick()
      expect(lastGraphics(adapter).map((graphic) => graphic.id)).toEqual(['cursor', 'vertex-0'])
    })

    it('finishes with Enter, undoes with Backspace and cancels with Escape', async () => {
      const { wrapper, adapter, button } = mountProfile()
      await button.trigger('click')
      adapter.fire('click', -4, 40)
      adapter.fire('click', -3.9, 40)
      adapter.fire('click', -3.8, 40)
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace' }))
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
      await flush()
      expect(wrapper.emitted('update:line')).toEqual([[LINE]])

      await button.trigger('click')
      adapter.fire('click', -4, 40)
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
      await nextTick()
      expect(button.attributes('aria-pressed')).toBe('false')
      expect(wrapper.emitted('update:line')).toHaveLength(1)
    })
  })

  describe('profile and map', () => {
    it('closes the profile and emits null', async () => {
      const { wrapper } = mountProfile({ line: LINE })
      await flush()
      await wrapper.get('.gb-elevation__close').trigger('click')
      expect(wrapper.emitted('update:line')).toEqual([[null]])
      expect(wrapper.find('.gb-elevation__panel').exists()).toBe(false)
    })

    it('paints the line and marks on the map the point marked in the chart', async () => {
      const { wrapper, adapter } = mountProfile({ line: LINE })
      await flush()
      expect(lastGraphics(adapter).map((graphic) => graphic.id)).toEqual(['line'])
      await wrapper.get('.gb-elevation-chart__plot').trigger('keydown', { key: 'End' })
      expect(lastGraphics(adapter).at(-1)).toMatchObject({
        id: 'active',
        geometry: { type: 'Point', coordinates: [-3.9, 40] },
      })
    })

    it('lets the chart slot replace the chart, with the profile and a way to mark points', async () => {
      const { wrapper, adapter } = mountProfile({ line: LINE }, fakeAdapter(), {
        chart:
          '<template #chart="{ profile, setActiveIndex }"><button class="custom" @click="setActiveIndex(0)">{{ profile.points.length }}</button></template>',
      })
      await flush()
      expect(wrapper.find('.gb-elevation-chart').exists()).toBe(false)
      expect(wrapper.get('.custom').text()).toBe('5')
      await wrapper.get('.custom').trigger('click')
      expect(lastGraphics(adapter).at(-1)?.id).toBe('active')
    })

    it('follows a line given later with v-model', async () => {
      const { wrapper } = mountProfile()
      await wrapper.setProps({ line: LINE })
      await flush()
      expect(wrapper.find('.gb-elevation__stats').exists()).toBe(true)
    })

    it('stops listening and clears its graphics and interaction when unmounted', async () => {
      const { wrapper, adapter, button } = mountProfile({ line: LINE })
      await button.trigger('click')
      wrapper.unmount()
      expect(adapter.listeners()).toBe(0)
      expect(adapter.setGraphics).toHaveBeenLastCalledWith(expect.any(String), [])
      expect(adapter.setInteraction).toHaveBeenLastCalledWith(expect.any(String), null)
    })
  })

  describe('theme', () => {
    it('uses the dark theme without prop or provideTheme', () => {
      expect(mountProfile().wrapper.classes()).toContain('gb-elevation--dark')
    })

    it('inherits provideTheme and lets the theme prop win', () => {
      const withTheme = (props: Partial<ElevationProfileProps>) => {
        const wrapper = mount(
          defineComponent({
            setup() {
              provideTheme('light')
              return () =>
                h(GBMapElevationProfile, { elevation: rising, mapAdapter: fakeAdapter(), ...props })
            },
          }),
        )
        mounted.push(wrapper)
        return wrapper.get('.gb-elevation').classes()
      }
      expect(withTheme({})).toContain('gb-elevation--light')
      expect(withTheme({ theme: 'dark' })).toContain('gb-elevation--dark')
    })
  })
})
