import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, nextTick, ref } from 'vue'
import { provideTheme } from '@/core/composables/useTheme'
import GBMapFeatureInfo from './GBMapFeatureInfo.vue'
import type { FeatureInfoProps } from '@/map/types/FeatureInfoProps'
import type { FeatureSelectedEvent } from '@/map/types/layers'
import type { MapAdapter, MapSelectionHandler } from '@/map/types/map'

const LAYER_NAMES: Record<string, string> = { reservoirs: 'Embalses', rivers: 'Ríos' }

const RESERVOIR: FeatureSelectedEvent = {
  layerId: 'reservoirs',
  feature: {
    type: 'Feature',
    geometry: { type: 'Point', coordinates: [-3.9, 40.6] },
    properties: {},
  },
  properties: { name: 'Embalse de Santillana', volume: 41.25, full: true, web: 'https://e.org' },
  coordinates: [-3.9, 40.6],
}

const RIVER: FeatureSelectedEvent = {
  layerId: 'rivers',
  feature: {
    type: 'Feature',
    geometry: {
      type: 'LineString',
      coordinates: [
        [-3.8, 40.5],
        [-3.7, 40.4],
      ],
    },
    properties: {},
  },
  properties: { flow: 3.5 },
  coordinates: [-3.75, 40.45],
}

/** Adaptador con selección que se puede lanzar, nombres de capa y gráficos. */
function fakeAdapter() {
  const handlers = new Set<MapSelectionHandler>()
  const adapter = {
    getZoom: () => 8,
    setZoom: vi.fn(),
    getCenter: () => ({ lat: 40.4, lng: -3.7 }),
    on: vi.fn(),
    off: vi.fn(),
    setGraphics: vi.fn(),
    setSelectedFeature: vi.fn(),
    onFeatureSelected: (handler: MapSelectionHandler) => {
      handlers.add(handler)
      return () => handlers.delete(handler)
    },
    getLayerName: (layerId: string) => LAYER_NAMES[layerId],
  } satisfies MapAdapter
  return Object.assign(adapter, {
    select: (event: FeatureSelectedEvent | null) => handlers.forEach((handler) => handler(event)),
    selectionListeners: () => handlers.size,
  })
}

type FakeAdapter = ReturnType<typeof fakeAdapter>

const mounted: VueWrapper[] = []

function mountInfo(
  props: Partial<FeatureInfoProps> = {},
  adapter = fakeAdapter(),
  slots: Record<string, string> = {},
) {
  const wrapper = mount(GBMapFeatureInfo, { props: { mapAdapter: adapter, ...props }, slots })
  mounted.push(wrapper)
  return { wrapper, adapter }
}

async function select(adapter: FakeAdapter, event: FeatureSelectedEvent | null) {
  adapter.select(event)
  await nextTick()
}

const rows = (wrapper: VueWrapper) =>
  wrapper
    .findAll('.gb-feature-info__row')
    .map((row) => [row.get('dt').text(), row.get('dd').text()])
/** Las selecciones que la tarjeta ha marcado en el mapa, en orden. */
const marked = (adapter: FakeAdapter) =>
  adapter.setSelectedFeature.mock.calls.map(([value]) => value)

afterEach(() => {
  mounted.splice(0).forEach((wrapper) => wrapper.unmount())
})

describe('GBMapFeatureInfo', () => {
  describe('opening', () => {
    it('stays closed until a feature is selected', () => {
      const { wrapper } = mountInfo()
      expect(wrapper.find('section').exists()).toBe(false)
      expect(wrapper.classes()).toContain('gb-feature-info--top-right')
    })

    it('shows the title, the layer and every other attribute of the clicked feature', async () => {
      const { wrapper, adapter } = mountInfo()
      await select(adapter, RESERVOIR)
      const card = wrapper.get('section')
      expect(wrapper.get('.gb-feature-info__title').text()).toBe('Embalse de Santillana')
      expect(wrapper.get('.gb-feature-info__layer').text()).toBe('Embalses')
      expect(card.attributes('aria-labelledby')).toBe(
        wrapper.get('.gb-feature-info__title').attributes('id'),
      )
      expect(rows(wrapper)).toEqual([
        ['volume', '41,25'],
        ['full', 'Sí'],
        ['web', 'https://e.org'],
      ])
      expect(wrapper.get('[role="status"]').text()).toBe('Información de Embalse de Santillana')
      expect(wrapper.emitted('update:feature')).toEqual([[RESERVOIR]])
    })

    it('uses the layer name as title when there is no title attribute', async () => {
      const { wrapper, adapter } = mountInfo()
      await select(adapter, RIVER)
      expect(wrapper.get('.gb-feature-info__title').text()).toBe('Ríos')
      expect(wrapper.find('.gb-feature-info__layer').exists()).toBe(false)
    })

    it('fills the title template of the layer and hides the layer name with showLayerName false', async () => {
      const { wrapper, adapter } = mountInfo({
        layers: [{ id: 'reservoirs', title: '{name} · {volume} hm³' }],
        showLayerName: false,
      })
      await select(adapter, RESERVOIR)
      expect(wrapper.get('.gb-feature-info__title').text()).toBe(
        'Embalse de Santillana · 41,25 hm³',
      )
      expect(wrapper.find('.gb-feature-info__layer').exists()).toBe(false)
      expect(rows(wrapper).map(([label]) => label)).toEqual(['full', 'web'])
    })

    it('falls back to the layer name when the title template has no values', async () => {
      const { wrapper, adapter } = mountInfo({ layers: [{ id: 'rivers', title: 'Río {name}' }] })
      await select(adapter, RIVER)
      expect(wrapper.get('.gb-feature-info__title').text()).toBe('Ríos')
    })

    it('only opens for the layers in the list', async () => {
      const { wrapper, adapter } = mountInfo({ layers: [{ id: 'reservoirs' }] })
      await select(adapter, RIVER)
      expect(wrapper.find('section').exists()).toBe(false)
      expect(wrapper.emitted('update:feature')).toBeUndefined()
      await select(adapter, RESERVOIR)
      expect(wrapper.find('section').exists()).toBe(true)
    })

    it('opens for no layer with an empty list', async () => {
      const { wrapper, adapter } = mountInfo({ layers: [] })
      await select(adapter, RESERVOIR)
      expect(wrapper.find('section').exists()).toBe(false)
    })

    it('shows a feature of an unlisted layer given by v-model with everything automatic', () => {
      const { wrapper } = mountInfo({ layers: [{ id: 'reservoirs' }], feature: RIVER })
      expect(wrapper.get('.gb-feature-info__title').text()).toBe('Ríos')
      expect(rows(wrapper)).toEqual([['flow', '3,5']])
    })
  })

  describe('fields', () => {
    it('shows the fields of each layer with their labels and units', async () => {
      const { wrapper, adapter } = mountInfo({
        layers: [
          {
            id: 'reservoirs',
            fields: [{ key: 'volume', label: 'Volumen', unit: 'hm³', maximumFractionDigits: 1 }],
          },
          { id: 'rivers' },
        ],
      })
      await select(adapter, RESERVOIR)
      expect(rows(wrapper)).toEqual([['Volumen', '41,3 hm³']])
      await select(adapter, RIVER)
      expect(rows(wrapper)).toEqual([['flow', '3,5']])
    })

    it('says so when the feature has no attributes to show', async () => {
      const { wrapper, adapter } = mountInfo({ layers: [{ id: 'reservoirs', fields: [] }] })
      await select(adapter, RESERVOIR)
      expect(wrapper.get('.gb-feature-info__empty').text()).toBe('Sin atributos')
    })

    it('links web addresses only', async () => {
      const { wrapper, adapter } = mountInfo({
        layers: [{ id: 'reservoirs', fields: [{ key: 'web' }, { key: 'evil', type: 'link' }] }],
      })
      await select(adapter, {
        ...RESERVOIR,
        properties: { ...RESERVOIR.properties, evil: 'javascript:alert(1)' },
      })
      const links = wrapper.findAll('a')
      expect(links).toHaveLength(1)
      expect(links[0]?.attributes()).toMatchObject({
        href: 'https://e.org',
        target: '_blank',
        rel: 'noopener noreferrer',
      })
    })
  })

  describe('closing', () => {
    it('closes with the close button and with Escape', async () => {
      const { wrapper, adapter } = mountInfo()
      await select(adapter, RESERVOIR)
      await wrapper.get('button[aria-label="Cerrar"]').trigger('click')
      expect(wrapper.find('section').exists()).toBe(false)
      expect(wrapper.emitted('update:feature')?.at(-1)).toEqual([null])
      await select(adapter, RESERVOIR)
      await wrapper.get('section').trigger('keydown', { key: 'Escape' })
      expect(wrapper.find('section').exists()).toBe(false)
    })

    it('closes with a click on an empty spot unless closeOnMapClick is false', async () => {
      const { wrapper, adapter } = mountInfo()
      await select(adapter, RESERVOIR)
      await select(adapter, null)
      expect(wrapper.find('section').exists()).toBe(false)

      const kept = mountInfo({ closeOnMapClick: false })
      await select(kept.adapter, RESERVOIR)
      await select(kept.adapter, null)
      expect(kept.wrapper.find('section').exists()).toBe(true)
    })

    it('does not emit for an empty click while closed', async () => {
      const { wrapper, adapter } = mountInfo()
      await select(adapter, null)
      expect(wrapper.emitted('update:feature')).toBeUndefined()
    })
  })

  describe('selection on the map', () => {
    it('marks the shown feature as selected and unmarks it on close', async () => {
      const { wrapper, adapter } = mountInfo()
      await select(adapter, RIVER)
      await select(adapter, RESERVOIR)
      await wrapper.get('button[aria-label="Cerrar"]').trigger('click')
      expect(marked(adapter)).toEqual([RIVER, RESERVOIR, null])
    })

    it('marks a feature given by v-model on mount', () => {
      const { adapter } = mountInfo({ feature: RIVER })
      expect(marked(adapter)).toEqual([RIVER])
    })

    it('does not touch the selection while it has marked nothing', async () => {
      const { adapter } = mountInfo()
      await select(adapter, null)
      expect(adapter.setSelectedFeature).not.toHaveBeenCalled()
    })

    it('marks nothing with highlight false, and unmarks when it is turned off', async () => {
      const { wrapper, adapter } = mountInfo({ highlight: false })
      await select(adapter, RIVER)
      expect(adapter.setSelectedFeature).not.toHaveBeenCalled()
      await wrapper.setProps({ highlight: true })
      await wrapper.setProps({ highlight: false })
      expect(marked(adapter)).toEqual([RIVER, null])
    })
  })

  describe('slots', () => {
    it('replaces the list, each value and the actions', async () => {
      const adapter = fakeAdapter()
      const wrapper = mount(GBMapFeatureInfo, {
        props: { mapAdapter: adapter },
        slots: {
          value: '<template #value="{ row }"><b>{{ row.key }}={{ row.text }}</b></template>',
          actions:
            '<template #actions="{ feature, close }"><button class="see" @click="close">{{ feature.layerId }}</button></template>',
        },
      })
      mounted.push(wrapper)
      await select(adapter, RIVER)
      expect(wrapper.get('dd b').text()).toBe('flow=3,5')
      expect(wrapper.get('.see').text()).toBe('rivers')
      await wrapper.get('.see').trigger('click')
      expect(wrapper.find('section').exists()).toBe(false)

      const custom = mountInfo({}, fakeAdapter(), {
        default:
          '<template #default="{ title, rows }"><p class="custom">{{ title }}: {{ rows.length }}</p></template>',
      })
      await select(custom.adapter, RESERVOIR)
      expect(custom.wrapper.get('.custom').text()).toBe('Embalse de Santillana: 3')
      expect(custom.wrapper.find('dl').exists()).toBe(false)
    })
  })

  describe('footer', () => {
    const ACTIONS = {
      actions: '<template #actions><button class="see">Ver ficha</button></template>',
    }

    it('shows the actions in the footer by default', async () => {
      const { wrapper, adapter } = mountInfo({}, fakeAdapter(), ACTIONS)
      await select(adapter, RIVER)
      expect(wrapper.get('footer .see').text()).toBe('Ver ficha')
    })

    it('hides the footer with showFooter false, and shows it again when turned on', async () => {
      const { wrapper, adapter } = mountInfo({ showFooter: false }, fakeAdapter(), ACTIONS)
      await select(adapter, RIVER)
      expect(wrapper.find('footer').exists()).toBe(false)
      await wrapper.setProps({ showFooter: true })
      expect(wrapper.find('footer .see').exists()).toBe(true)
    })

    it('has no footer without the actions slot', async () => {
      const { wrapper, adapter } = mountInfo({ showFooter: true })
      await select(adapter, RIVER)
      expect(wrapper.find('footer').exists()).toBe(false)
    })
  })

  it('works with v-model:feature', async () => {
    const adapter = fakeAdapter()
    const feature = ref<FeatureSelectedEvent | null>(RIVER)
    const wrapper = mount(
      defineComponent({
        setup: () => () =>
          h(GBMapFeatureInfo, {
            mapAdapter: adapter,
            feature: feature.value,
            'onUpdate:feature': (value: FeatureSelectedEvent | null) => (feature.value = value),
          }),
      }),
    )
    mounted.push(wrapper)
    expect(wrapper.get('.gb-feature-info__title').text()).toBe('Ríos')
    await select(adapter, RESERVOIR)
    expect(feature.value).toEqual(RESERVOIR)
    feature.value = null
    await nextTick()
    expect(wrapper.find('section').exists()).toBe(false)
  })

  it('applies width, position, offset and iconColor', () => {
    const { wrapper } = mountInfo({
      width: 360,
      position: 'bottom-left',
      offset: 8,
      iconColor: '#16a34a',
    })
    const style = wrapper.attributes('style')
    expect(style).toContain('width: 360px')
    expect(style).toContain('bottom: 8px')
    expect(style).toContain('left: 8px')
    expect(style).toContain('max-height: calc(100% - 2 * 8px)')
    expect(style).toContain('--gb-feature-info-icon: #16a34a')
  })

  it('stops listening and unmarks its feature when unmounted', async () => {
    const { wrapper, adapter } = mountInfo()
    await select(adapter, RESERVOIR)
    wrapper.unmount()
    mounted.splice(mounted.indexOf(wrapper), 1)
    expect(adapter.selectionListeners()).toBe(0)
    expect(marked(adapter)).toEqual([RESERVOIR, null])
  })

  it('inherits provideTheme and lets the theme prop win', () => {
    const adapter = fakeAdapter()
    const wrapper = mount(
      defineComponent({
        setup() {
          provideTheme('light')
          return () => h(GBMapFeatureInfo, { mapAdapter: adapter })
        },
      }),
    )
    mounted.push(wrapper)
    expect(wrapper.get('.gb-feature-info').classes()).toContain('gb-feature-info--light')
    expect(mountInfo({ theme: 'light' }).wrapper.classes()).toContain('gb-feature-info--light')
    expect(mountInfo().wrapper.classes()).toContain('gb-feature-info--dark')
  })
})
