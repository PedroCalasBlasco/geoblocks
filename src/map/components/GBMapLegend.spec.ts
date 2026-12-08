import { describe, expect, it } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, nextTick } from 'vue'
import { provideIcons } from '@/core/composables/useIcons'
import { provideLocale } from '@/core/composables/useLocale'
import { provideTheme } from '@/core/composables/useTheme'
import type { LayerConfig } from '@/map/types/layers'
import type { LegendProps } from '@/map/types/LegendProps'
import { choropleth, proportionalSymbols } from '@/map/utils/thematic'
import GBMapLegend from './GBMapLegend.vue'

function geojsonLayer(overrides: Partial<LayerConfig> = {}): LayerConfig {
  return {
    id: 'basins',
    name: 'Cuencas',
    type: 'geojson',
    visible: true,
    options: { data: 'https://example.com/basins.geojson' },
    ...overrides,
  }
}

async function mountLegend(props: Partial<LegendProps> = {}) {
  const wrapper = mount(GBMapLegend, { props: { layers: [geojsonLayer()], ...props } })
  await flushPromises()
  return wrapper
}

function rowTexts(wrapper: Awaited<ReturnType<typeof mountLegend>>): string[] {
  return wrapper.findAll('.gb-legend-items > li').map((row) => row.text())
}

describe('GBMapLegend', () => {
  describe('render', () => {
    it('shows a section per layer with the layer name', async () => {
      const wrapper = await mountLegend({
        layers: [geojsonLayer(), geojsonLayer({ id: 'b', name: 'Ríos' })],
      })
      expect(wrapper.findAll('.gb-legend__section-title').map((title) => title.text())).toEqual([
        'Cuencas',
        'Ríos',
      ])
    })

    it('shows the empty message without layers', async () => {
      const wrapper = await mountLegend({ layers: [] })
      expect(wrapper.find('.gb-legend__empty').text()).toBe('Sin leyenda disponible.')
    })

    it('uses the default title and the given one', async () => {
      expect((await mountLegend()).find('.gb-legend__title').text()).toBe('Leyenda')
      expect((await mountLegend({ title: 'Capas' })).find('.gb-legend__title').text()).toBe('Capas')
    })
  })

  describe('legend from the layer style', () => {
    it('lists the classes of a choropleth under its group title', async () => {
      const style = choropleth('rain', { breaks: [10, 50], legend: { title: 'Lluvia' } })
      const wrapper = await mountLegend({ layers: [geojsonLayer({ style })] })
      expect(wrapper.find('.gb-legend-items__group').text()).toBe('Lluvia')
      expect(rowTexts(wrapper)).toEqual(['Lluvia', 'Menos de 10', '10 – 50', '50 o más'])
    })

    it('paints each swatch with its color and the fill opacity', async () => {
      const style = { polygon: { fill: 'rgb(255, 0, 0)', fillOpacity: 0.35 } }
      const wrapper = await mountLegend({ layers: [geojsonLayer({ style })] })
      const swatch = wrapper.find('.gb-legend-items__swatch--polygon')
      expect(swatch.attributes('style')).toContain('color-mix(in srgb, rgb(255, 0, 0) 35%')
    })

    it('draws proportional circles at their size and aligns the labels', async () => {
      const style = proportionalSymbols('flow', { max: 100, maxRadius: 10, minRadius: 0 })
      const wrapper = await mountLegend({ layers: [geojsonLayer({ style })] })
      const swatches = wrapper.findAll('.gb-legend-items__swatch--circle')
      expect(swatches[0]?.attributes('style')).toContain('width: 20px')
      expect(wrapper.find('.gb-legend-items').attributes('style')).toContain(
        '--gb-legend-symbol-width: 20px',
      )
    })

    it('draws markers with the same shape and icon as on the map', async () => {
      const icon = 'M12 2L2 22h20z'
      const style = { point: { type: 'marker' as const, color: 'rgb(255, 0, 0)', icon, size: 20 } }
      const wrapper = await mountLegend({ layers: [geojsonLayer({ style })] })
      const marker = wrapper.find('.gb-legend-items__symbol svg')
      expect(marker.exists()).toBe(true)
      expect(marker.attributes('aria-hidden')).toBe('true')
      const paths = marker.findAll('path')
      expect(paths[0]?.attributes('fill')).toBe('rgb(255, 0, 0)')
      expect(paths[1]?.attributes('d')).toBe(icon)
      expect(wrapper.find('.gb-legend-items__swatch').exists()).toBe(false)
    })

    it('shrinks large markers in the same proportion, keeping their sizes comparable', async () => {
      const style = {
        point: {
          type: 'marker' as const,
          size: { property: 'caudal', steps: [[100, 40]] as [number, number][], default: 20 },
        },
      }
      const wrapper = await mountLegend({ layers: [geojsonLayer({ style })] })
      const widths = wrapper
        .findAll('.gb-legend-items__symbol svg')
        .map((marker) => Number(marker.attributes('width')))
      // El mayor (40 px) se queda en 20 y el otro (20 px) en 10: la caja de cada
      // uno (con borde y margen) es 44 y 24 px, a la mitad.
      expect(widths).toEqual([12, 22])
    })

    it('resolves icon names with provideIcons, as GBMap does', async () => {
      const icon = 'M12 2L2 22h20z'
      const Host = defineComponent({
        setup() {
          provideIcons((name) => (name === 'mdi:gauge' ? { path: icon } : undefined))
          const style = { point: { type: 'marker' as const, icon: 'mdi:gauge' } }
          return () => h(GBMapLegend, { layers: [geojsonLayer({ style })] })
        },
      })
      const wrapper = mount(Host)
      await flushPromises()
      expect(wrapper.findAll('.gb-legend-items__symbol path')[1]?.attributes('d')).toBe(icon)
    })

    it('draws the pattern of a polygon over its fill', async () => {
      const style = {
        polygon: { fill: 'red', pattern: { kind: 'horizontal' as const, color: 'blue' } },
      }
      const wrapper = await mountLegend({ layers: [geojsonLayer({ style })] })
      const swatch = wrapper.find('.gb-legend-items__swatch--polygon').attributes('style')
      expect(swatch).toContain('repeating-linear-gradient(0deg')
      expect(swatch).toContain('blue')
    })

    it('draws the casing and the gradient of a line in its swatch', async () => {
      const style = {
        line: {
          casing: { color: 'black', width: 1 },
          gradient: [
            [0, 'white'],
            [1, 'red'],
          ] as [number, string][],
        },
      }
      // Un estilo solo con `line` se lee como una capa de líneas.
      const wrapper = await mountLegend({ layers: [geojsonLayer({ style })] })
      const swatch = wrapper.find('.gb-legend-items__swatch--line').attributes('style')
      expect(swatch).toContain('box-shadow: 0 0 0 1px black')
      expect(swatch).toContain('linear-gradient(to right, white 0%, red 100%)')
    })

    it('draws an interpolated color as a gradient with its labels', async () => {
      const style = {
        polygon: {
          fill: {
            property: 'rain',
            interpolate: [
              [0, 'white'],
              [100, 'black'],
            ] as [number, string][],
          },
        },
      }
      const wrapper = await mountLegend({ layers: [geojsonLayer({ style })] })
      expect(wrapper.find('.gb-legend-items__ramp-bar').attributes('style')).toContain(
        'linear-gradient(to right, white 0%, black 100%)',
      )
      expect(wrapper.findAll('.gb-legend-items__ramp-labels span').map((s) => s.text())).toEqual([
        '0',
        '100',
      ])
    })

    it('updates when the style changes', async () => {
      const wrapper = await mountLegend()
      await wrapper.setProps({
        layers: [geojsonLayer({ style: choropleth('rain', { breaks: [5] }) })],
      })
      await flushPromises()
      expect(rowTexts(wrapper)).toContain('5 o más')
    })
  })

  describe('collapse', () => {
    it('hides the body and updates aria-expanded', async () => {
      const wrapper = await mountLegend()
      const toggle = wrapper.find('.gb-legend__toggle')
      expect(toggle.attributes('aria-expanded')).toBe('true')
      await toggle.trigger('click')
      expect(toggle.attributes('aria-expanded')).toBe('false')
      expect(wrapper.find('.gb-legend__body').exists()).toBe(false)
    })

    it('has no toggle when it is not collapsible', async () => {
      const wrapper = await mountLegend({ collapsible: false })
      expect(wrapper.find('.gb-legend__toggle').exists()).toBe(false)
    })
  })

  describe('locale', () => {
    it('writes the class labels in the active language', async () => {
      const wrapper = mount(
        defineComponent({
          setup() {
            provideLocale('en')
            return () =>
              h(GBMapLegend, {
                layers: [geojsonLayer({ style: choropleth('rain', { breaks: [1500] }) })],
              })
          },
        }),
      )
      await flushPromises()
      expect(wrapper.findAll('.gb-legend-items > li').map((row) => row.text())).toEqual([
        'rain',
        'Below 1,500',
        '1,500 or more',
      ])
    })

    it('changes the labels when the language changes', async () => {
      const Harness = defineComponent({
        setup() {
          const { setLocale } = provideLocale('es')
          return { setLocale }
        },
        render() {
          return h(GBMapLegend, {
            layers: [geojsonLayer({ style: choropleth('rain', { breaks: [10] }) })],
          })
        },
      })
      const wrapper = mount(Harness)
      await flushPromises()
      expect(wrapper.text()).toContain('10 o más')
      wrapper.vm.setLocale('en')
      await nextTick()
      await flushPromises()
      expect(wrapper.text()).toContain('10 or more')
    })
  })

  describe('theme', () => {
    it('inherits the theme from provideTheme and the prop takes priority', async () => {
      function withTheme(props: Partial<LegendProps>) {
        return mount(
          defineComponent({
            setup() {
              provideTheme('light')
              return () => h(GBMapLegend, { layers: [], ...props })
            },
          }),
        )
      }
      expect(withTheme({}).find('.gb-legend').classes()).toContain('gb-legend--light')
      expect(withTheme({ theme: 'dark' }).find('.gb-legend').classes()).toContain('gb-legend--dark')
    })
  })
})
