import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { defineComponent, h } from 'vue'
import { provideLocale } from '@/core/composables/useLocale'
import type { LayerStyle } from '@/map/types/style'
import {
  ANIMATION_CONTROL_SECTIONS,
  LABEL_CONTROL_SECTIONS,
  LINE_CONTROL_SECTIONS,
  CLUSTER_CONTROL_SECTIONS,
  HEATMAP_CONTROL_SECTIONS,
  MARKER_CONTROL_SECTIONS,
  STATE_CONTROL_SECTIONS,
  POLYGON_CONTROL_SECTIONS,
  RASTER_CONTROL_SECTIONS,
  STYLE_CONTROL_SECTIONS,
} from '../utils/styleControls'
import { summarizeProperties } from '../utils/styleDataControls'
import StyleControls from './StyleControls.vue'

const FIXED: LayerStyle = {
  color: 'var(--gb-data-cat-2)',
  point: { radius: 7, stroke: { color: '#ffffff', width: 1.5 } },
  line: { width: 3 },
  polygon: { fillOpacity: 0.2, stroke: { width: 1, dash: [4, 2] } },
}

const PROPERTIES = summarizeProperties([
  { properties: { kind: 'aforo', flow: 10 } },
  { properties: { kind: 'embalse', flow: 500 } },
])

function mountControls(styleValue: LayerStyle = FIXED, sections = STYLE_CONTROL_SECTIONS) {
  return mount(StyleControls, { props: { styleValue, sections, properties: PROPERTIES } })
}

function lastChange(wrapper: ReturnType<typeof mountControls>): LayerStyle {
  const events = wrapper.emitted('change') ?? []
  return events[events.length - 1]?.[0] as LayerStyle
}

describe('StyleControls', () => {
  describe('render', () => {
    it('groups the controls in labelled sections', () => {
      const legends = mountControls()
        .findAll('legend')
        .map((legend) => legend.text())
      expect(legends).toEqual(['General', 'Puntos', 'Líneas', 'Polígonos'])
    })

    it('shows the sections, labels and options in English with an English locale', () => {
      const wrapper = mount(
        defineComponent({
          setup() {
            provideLocale('en')
            return () =>
              h(StyleControls, {
                styleValue: FIXED,
                sections: STYLE_CONTROL_SECTIONS,
                properties: PROPERTIES,
              })
          },
        }),
      )
      const legends = wrapper.findAll('legend').map((legend) => legend.text())
      expect(legends).toEqual(['General', 'Points', 'Lines', 'Polygons'])
      expect(wrapper.find('label[for="st-control-point-radius"]').text()).toBe('Radius (px)')
      expect(wrapper.find('#st-control-color optgroup').attributes('label')).toBe('Theme')
      expect(wrapper.text()).toContain('Fixed')
    })

    it('reflects the current values of the style', () => {
      const wrapper = mountControls()
      const radius = wrapper.find<HTMLInputElement>('#st-control-point-radius')
      expect(radius.element.value).toBe('7')
      expect(wrapper.find<HTMLSelectElement>('#st-control-color').element.value).toBe(
        'var(--gb-data-cat-2)',
      )
      expect(wrapper.find('output[for="st-control-point-radius"]').text()).toBe('7')
    })

    it('shows the library default when a slider property is missing', () => {
      const wrapper = mountControls({})
      expect(wrapper.find<HTMLInputElement>('#st-control-line-width').element.value).toBe('2')
      expect(
        wrapper.find<HTMLButtonElement>('[aria-label="Grosor (px): volver al valor por defecto"]')
          .element.disabled,
      ).toBe(true)
    })

    it('edits a data expression with the data controls', () => {
      const wrapper = mountControls({
        point: { radius: { property: 'kind', match: { aforo: 4 }, default: 2 } },
      })
      expect(wrapper.find('[aria-label="Radio (px): propiedad"]').exists()).toBe(true)
      expect(wrapper.find('[aria-label="Radio (px) de aforo"]').exists()).toBe(true)
    })

    it('points to the JSON for an expression the controls cannot edit', () => {
      const wrapper = mountControls({ point: { color: { zoom: [[6, '#ffffff']] } } })
      expect(wrapper.find('#st-control-point-color').element.tagName).toBe('SELECT')
      expect(wrapper.text()).toContain('edítalo en el JSON')
    })

    it('edits a numeric zoom value with its stops instead of the JSON', () => {
      const wrapper = mountControls({
        point: {
          radius: {
            zoom: [
              [6, 2],
              [12, 12],
            ],
          },
        },
      })
      expect(wrapper.find('[aria-label="Radio (px) en zoom 12"]').exists()).toBe(true)
      expect(wrapper.text()).not.toContain('edítalo en el JSON')
    })
  })

  describe('changes', () => {
    it('emits a copy with the new slider value', async () => {
      const wrapper = mountControls()
      await wrapper.find('#st-control-point-radius').setValue('12')
      expect(lastChange(wrapper).point).toEqual({
        radius: 12,
        stroke: { color: '#ffffff', width: 1.5 },
      })
      expect(FIXED.point?.radius).toBe(7)
    })

    it('removes the property when reset to the default', async () => {
      const wrapper = mountControls()
      await wrapper.find('[aria-label="Grosor (px): volver al valor por defecto"]').trigger('click')
      expect(lastChange(wrapper).line).toBeUndefined()
    })

    it('switches a color to a theme token, a custom hex or back to inherited', async () => {
      const wrapper = mountControls({})
      const select = wrapper.find('#st-control-line-color')
      await select.setValue('var(--gb-data-cat-5)')
      expect(lastChange(wrapper)).toEqual({ line: { color: 'var(--gb-data-cat-5)' } })

      await select.setValue('custom')
      expect(lastChange(wrapper).line?.color).toMatch(/^#[0-9a-f]{6}$/i)

      await wrapper.setProps({ styleValue: { line: { color: '#123456' } } })
      const picker = wrapper.find('[aria-label="Color: color personalizado"]')
      expect((picker.element as HTMLInputElement).value).toBe('#123456')
      await picker.setValue('#abcdef')
      expect(lastChange(wrapper)).toEqual({ line: { color: '#abcdef' } })

      await wrapper.find('#st-control-line-color').setValue('')
      expect(lastChange(wrapper)).toEqual({})
    })

    it('sets and clears the dash pattern', async () => {
      const wrapper = mountControls()
      const select = wrapper.find('#st-control-line-dash')
      await select.setValue('3')
      expect(lastChange(wrapper).line).toEqual({ width: 3, dash: [1, 3] })

      await wrapper.find('#st-control-polygon-stroke-dash').setValue('0')
      expect(lastChange(wrapper).polygon).toEqual({ fillOpacity: 0.2, stroke: { width: 1 } })
    })
  })

  describe('line pieces', () => {
    function mountLines(styleValue: LayerStyle) {
      return mountControls(styleValue, LINE_CONTROL_SECTIONS)
    }

    it('hides the fields of a piece until its checkbox is on', () => {
      const wrapper = mountLines({ line: { width: 3 } })
      expect(wrapper.find('#st-control-line-casing-width').exists()).toBe(false)
      expect(wrapper.find('#st-control-line-width').exists()).toBe(true)

      const on = mountLines({ line: { casing: true } })
      expect(on.find<HTMLInputElement>('#st-control-line-casing-width').element.value).toBe('1.5')
    })

    it('turns a piece on with its initial value and off by removing it', async () => {
      const wrapper = mountLines({ line: { width: 3 } })
      const casing = wrapper.findAll('fieldset')[1]?.find('input[type="checkbox"]')
      await casing?.setValue(true)
      expect(lastChange(wrapper)).toEqual({ line: { width: 3, casing: true } })

      await wrapper.setProps({ styleValue: { line: { width: 3, casing: { width: 2 } } } })
      await wrapper.findAll('fieldset')[1]?.find('input[type="checkbox"]').setValue(false)
      expect(lastChange(wrapper)).toEqual({ line: { width: 3 } })
    })

    it('treats casing: false as off', () => {
      const wrapper = mountLines({ line: { casing: false } })
      expect(
        wrapper.findAll('fieldset')[1]?.find<HTMLInputElement>('input[type="checkbox"]').element
          .checked,
      ).toBe(false)
    })

    it('writes a sub-field over casing: true', async () => {
      const wrapper = mountLines({ line: { casing: true } })
      await wrapper.find('#st-control-line-casing-width').setValue('3')
      expect(lastChange(wrapper)).toEqual({ line: { casing: { width: 3 } } })
    })

    it('flips the arrows with a checkbox and keeps them on when the flag is removed', async () => {
      const wrapper = mountLines({ line: { arrows: { size: 10 } } })
      await wrapper.find('#st-control-line-arrows-reverse').setValue(true)
      expect(lastChange(wrapper)).toEqual({ line: { arrows: { size: 10, reverse: true } } })

      await wrapper.setProps({ styleValue: { line: { arrows: { reverse: true } } } })
      await wrapper.find('#st-control-line-arrows-reverse').setValue(false)
      expect(lastChange(wrapper)).toEqual({ line: { arrows: true } })
    })

    it('starts a gradient on the sequential ramp and edits its stops', async () => {
      const wrapper = mountLines({ line: { width: 5 } })
      await wrapper.findAll('fieldset')[3]?.find('input[type="checkbox"]').setValue(true)
      const gradient = (lastChange(wrapper).line as { gradient: unknown }).gradient
      expect(gradient).toEqual([
        [0, 'var(--gb-data-seq-200)'],
        [1, 'var(--gb-data-seq-700)'],
      ])

      await wrapper.setProps({ styleValue: lastChange(wrapper) })
      await wrapper.find('[aria-label="Color en 1"]').setValue('var(--gb-data-div-warm-3)')
      expect(lastChange(wrapper).line?.gradient?.[1]).toEqual([1, 'var(--gb-data-div-warm-3)'])
    })

    it('keeps the casing on when its last field goes back to the default', async () => {
      const wrapper = mountLines({ line: { casing: { width: 3 } } })
      await wrapper
        .find('[aria-label="Grosor a cada lado (px): volver al valor por defecto"]')
        .trigger('click')
      expect(lastChange(wrapper)).toEqual({ line: { casing: true } })
    })

    it('offers only the fixed mode for the properties the library takes as constants', () => {
      const wrapper = mountLines({ line: { casing: true, arrows: true } })
      expect(wrapper.find('[aria-label="Grosor a cada lado (px): modo"]').exists()).toBe(false)
      expect(wrapper.find('[aria-label="Tamaño (px): modo"]').exists()).toBe(true)
    })
  })

  describe('polygon pieces', () => {
    it('edits the pattern kind from a list, without an option to remove it', async () => {
      const wrapper = mountControls(
        { polygon: { pattern: { kind: 'diagonal' } } },
        POLYGON_CONTROL_SECTIONS,
      )
      const kind = wrapper.find<HTMLSelectElement>('#st-control-polygon-pattern-kind')
      expect(kind.element.value).toBe('diagonal')
      expect(kind.findAll('option').map((o) => o.text())).not.toContain('Por defecto')
      await kind.setValue('grid')
      expect(lastChange(wrapper)).toEqual({ polygon: { pattern: { kind: 'grid' } } })
    })

    it('turns the extrusion on with a visible height', async () => {
      const wrapper = mountControls({ polygon: { fill: '#ff0000' } }, POLYGON_CONTROL_SECTIONS)
      await wrapper.findAll('fieldset')[3]?.find('input[type="checkbox"]').setValue(true)
      expect(lastChange(wrapper)).toEqual({
        polygon: { fill: '#ff0000', extrusion: { height: 2000 } },
      })
    })
  })

  describe('marker fields', () => {
    function mountMarkers(styleValue: LayerStyle) {
      return mountControls(styleValue, MARKER_CONTROL_SECTIONS)
    }

    it('shows the fields of the point type only', () => {
      const circle = mountMarkers({})
      expect(circle.find('#st-control-point-radius').exists()).toBe(true)
      expect(circle.find('#st-control-point-shape').exists()).toBe(false)
      expect(circle.find('#st-control-point-icon').exists()).toBe(false)

      const marker = mountMarkers({ point: { type: 'marker' } })
      expect(marker.find('#st-control-point-radius').exists()).toBe(false)
      expect(marker.find<HTMLSelectElement>('#st-control-point-shape').element.value).toBe('')
      expect(marker.find('#st-control-point-iconColor').exists()).toBe(true)

      const icon = mountMarkers({ point: { type: 'icon' } })
      expect(icon.find('#st-control-point-shape').exists()).toBe(false)
      expect(icon.find('#st-control-point-iconColor').exists()).toBe(false)
      expect(icon.find('#st-control-point-icon').exists()).toBe(true)
    })

    it('shows the stroke width default of each type', () => {
      const marker = mountMarkers({ point: { type: 'marker' } })
      expect(marker.find<HTMLInputElement>('#st-control-point-stroke-width').element.value).toBe(
        '1.5',
      )
      const icon = mountMarkers({ point: { type: 'icon' } })
      expect(icon.find<HTMLInputElement>('#st-control-point-stroke-width').element.value).toBe('0')
    })

    it('switches the point type', async () => {
      const wrapper = mountMarkers({})
      await wrapper.find('#st-control-point-type').setValue('marker')
      expect(lastChange(wrapper)).toEqual({ point: { type: 'marker' } })
    })

    it('shows the current icon by name and removes it', async () => {
      const wrapper = mountMarkers({ point: { type: 'marker', icon: 'mdi:gauge' } })
      expect(wrapper.find('.st-icon__name').text()).toBe('mdi:gauge')
      await wrapper.find('[aria-label="Icono: sin icono"]').trigger('click')
      expect(lastChange(wrapper)).toEqual({ point: { type: 'marker' } })
    })

    it('labels a custom SVG path without printing it', () => {
      const wrapper = mountMarkers({ point: { type: 'icon', icon: `M0 0 ${'L1 1 '.repeat(20)}Z` } })
      expect(wrapper.find('.st-icon__name').text()).toBe('Trazado propio')
    })

    it('does not offer zoom for the marker border', () => {
      const wrapper = mountMarkers({ point: { type: 'marker' } })
      const modes = wrapper
        .find('[aria-label="Grosor del borde (px): modo"]')
        .findAll('option')
        .map((o) => o.text())
      expect(modes).not.toContain('Por zoom')
      expect(modes).toContain('Por categorías')
    })
  })

  describe('colors outside the list', () => {
    it('keeps a CSS color that is neither a theme token nor a hex', () => {
      const wrapper = mountControls({ color: 'rgb(10, 20, 30)' })
      const select = wrapper.find<HTMLSelectElement>('#st-control-color')
      expect(select.element.value).toBe('other')
      expect(select.find('option[value="other"]').text()).toBe('rgb(10, 20, 30)')
      expect(wrapper.find('[aria-label="Color común: color personalizado"]').exists()).toBe(false)
    })
  })

  describe('label fields', () => {
    function mountLabels(styleValue: LayerStyle) {
      return mountControls(styleValue, LABEL_CONTROL_SECTIONS)
    }

    it('shows only the label checkbox while there are no labels', () => {
      const wrapper = mountLabels({})
      expect(wrapper.findAll('legend').map((l) => l.text())).toEqual(['Etiqueta'])
      expect(wrapper.find('#st-control-label-text').exists()).toBe(false)
    })

    it('turns labels on with the name of each feature', async () => {
      const wrapper = mountLabels({})
      await wrapper.find('input[type="checkbox"]').setValue(true)
      expect(lastChange(wrapper)).toEqual({ label: { text: '{name}' } })
    })

    it('shows every section and edits the text once labels are on', async () => {
      const wrapper = mountLabels({ label: { text: '{name}' } })
      expect(wrapper.findAll('legend').map((l) => l.text())).toEqual([
        'Etiqueta',
        'Posición',
        'Contorno',
      ])
      await wrapper.find('#st-control-label-text').setValue('{name} ({kind})')
      expect(lastChange(wrapper)).toEqual({ label: { text: '{name} ({kind})' } })
    })

    it('shows a word instead of a number for defaults that are not fixed', () => {
      const wrapper = mountLabels({ label: { text: '{name}' } })
      expect(wrapper.find('output[for="st-control-label-offset"]').text()).toBe('auto')
      expect(wrapper.find('output[for="st-control-label-minZoom"]').text()).toBe('todos')
    })

    it('keeps the halo on by default and turns it off with false', async () => {
      const wrapper = mountLabels({ label: { text: '{name}' } })
      const halo = wrapper.findAll('fieldset')[2]?.find<HTMLInputElement>('input[type="checkbox"]')
      expect(halo?.element.checked).toBe(true)
      expect(wrapper.find('#st-control-label-halo-width').exists()).toBe(true)
      await halo?.setValue(false)
      expect(lastChange(wrapper)).toEqual({ label: { text: '{name}', halo: false } })
    })

    it('makes the labels bold with a checkbox', async () => {
      const wrapper = mountLabels({ label: { text: '{name}' } })
      await wrapper.find('#st-control-label-bold').setValue(true)
      expect(lastChange(wrapper)).toEqual({ label: { text: '{name}', bold: true } })
    })
  })

  describe('state fields', () => {
    function mountStates(styleValue: LayerStyle) {
      return mountControls(styleValue, STATE_CONTROL_SECTIONS)
    }

    function stateToggle(wrapper: ReturnType<typeof mountStates>, index: number) {
      return wrapper.findAll('fieldset')[index]?.find<HTMLInputElement>('input[type="checkbox"]')
    }

    it('edits the tooltip', async () => {
      const wrapper = mountStates({})
      await wrapper.find('#st-control-tooltip').setValue('{name}')
      expect(lastChange(wrapper)).toEqual({ tooltip: '{name}' })
    })

    it('has hover and selected on by default and the rest not dimmed', () => {
      const wrapper = mountStates({})
      expect(stateToggle(wrapper, 1)?.element.checked).toBe(true)
      expect(stateToggle(wrapper, 2)?.element.checked).toBe(true)
      expect(stateToggle(wrapper, 3)?.element.checked).toBe(false)
      expect(wrapper.find('#st-control-states-dimmed-opacity').exists()).toBe(false)
    })

    it('turns the hover change off with false', async () => {
      const wrapper = mountStates({})
      await stateToggle(wrapper, 1)?.setValue(false)
      expect(lastChange(wrapper)).toEqual({ states: { hover: false } })
    })

    it('dims the rest with true and shows its defaults', async () => {
      const wrapper = mountStates({})
      await stateToggle(wrapper, 3)?.setValue(true)
      expect(lastChange(wrapper)).toEqual({ states: { dimmed: true } })

      await wrapper.setProps({ styleValue: { states: { dimmed: true } } })
      expect(
        wrapper.find<HTMLInputElement>('#st-control-states-dimmed-opacity').element.value,
      ).toBe('0.35')
    })

    it('writes a state field and keeps dimming on when it goes back to the default', async () => {
      const wrapper = mountStates({ states: { dimmed: true } })
      await wrapper.find('#st-control-states-dimmed-opacity').setValue('0.2')
      expect(lastChange(wrapper)).toEqual({ states: { dimmed: { opacity: 0.2 } } })

      await wrapper.setProps({ styleValue: { states: { dimmed: { opacity: 0.2 } } } })
      await wrapper
        .findAll('fieldset')[3]
        ?.find('[aria-label="Opacidad: volver al valor por defecto"]')
        .trigger('click')
      expect(lastChange(wrapper)).toEqual({ states: { dimmed: true } })
    })

    it('grows the hovered feature', async () => {
      const wrapper = mountStates({})
      await wrapper.find('#st-control-states-hover-grow').setValue('3')
      expect(lastChange(wrapper)).toEqual({ states: { hover: { grow: 3 } } })
    })
  })

  describe('cluster fields', () => {
    function mountClusters(styleValue: LayerStyle) {
      return mountControls(styleValue, CLUSTER_CONTROL_SECTIONS)
    }

    it('shows only the cluster checkbox until points are grouped', async () => {
      const wrapper = mountClusters({})
      expect(wrapper.findAll('legend').map((l) => l.text())).toEqual(['Agrupar'])
      await wrapper.find('input[type="checkbox"]').setValue(true)
      expect(lastChange(wrapper)).toEqual({ cluster: true })
    })

    it('shows every section once grouped, with the defaults', () => {
      const wrapper = mountClusters({ cluster: true })
      expect(wrapper.findAll('legend').map((l) => l.text())).toEqual([
        'Agrupar',
        'Resúmenes',
        'Círculo',
        'Número',
        'Anillo por categorías',
      ])
      expect(wrapper.find<HTMLInputElement>('#st-control-cluster-radius').element.value).toBe('50')
      expect(wrapper.find('output[for="st-control-cluster-size"]').text()).toBe('por puntos')
      expect(
        wrapper.find<HTMLInputElement>('#st-control-cluster-zoomOnClick').element.checked,
      ).toBe(true)
    })

    it('turns zoom on click off with false and back on by removing it', async () => {
      const wrapper = mountClusters({ cluster: true })
      await wrapper.find('#st-control-cluster-zoomOnClick').setValue(false)
      expect(lastChange(wrapper)).toEqual({ cluster: { zoomOnClick: false } })

      await wrapper.setProps({ styleValue: { cluster: { zoomOnClick: false } } })
      await wrapper.find('#st-control-cluster-zoomOnClick').setValue(true)
      expect(lastChange(wrapper)).toEqual({ cluster: true })
    })

    it('sizes the groups by point_count or a summary, not by zoom', async () => {
      const wrapper = mountClusters({ cluster: { aggregate: { total: ['sum', 'flow'] } } })
      const modes = wrapper
        .find('[aria-label="Radio (px): modo"]')
        .findAll('option')
        .map((o) => o.text())
      expect(modes).not.toContain('Por zoom')

      await wrapper.find('[aria-label="Radio (px): modo"]').setValue('steps')
      expect(lastChange(wrapper).cluster).toMatchObject({ size: { property: 'point_count' } })

      await wrapper.setProps({ styleValue: lastChange(wrapper) })
      const property = wrapper.find('[aria-label="Radio (px): propiedad"]')
      expect(property.findAll('option').map((o) => o.text())).toEqual(['point_count', 'total'])
    })

    it('adds a summary of a numeric property', async () => {
      const wrapper = mountClusters({ cluster: true })
      await wrapper.find('.st-stops__add').trigger('click')
      expect(lastChange(wrapper)).toEqual({ cluster: { aggregate: { resumen1: ['max', 'flow'] } } })
    })

    it('starts the donut from the first categorical property and edits it as categories', async () => {
      const wrapper = mountClusters({ cluster: true })
      await wrapper.findAll('fieldset')[4]?.find('input[type="checkbox"]').setValue(true)
      expect(lastChange(wrapper)).toEqual({
        cluster: {
          donut: {
            property: 'kind',
            colors: { aforo: 'var(--gb-data-cat-1)', embalse: 'var(--gb-data-cat-2)' },
          },
        },
      })

      await wrapper.setProps({ styleValue: lastChange(wrapper) })
      await wrapper.find('[aria-label="Color de aforo"]').setValue('var(--gb-data-cat-7)')
      expect(lastChange(wrapper).cluster).toEqual({
        donut: {
          property: 'kind',
          colors: { aforo: 'var(--gb-data-cat-7)', embalse: 'var(--gb-data-cat-2)' },
        },
      })
    })

    it('hides the count with false', async () => {
      const wrapper = mountClusters({ cluster: true })
      await wrapper.findAll('fieldset')[3]?.find('input[type="checkbox"]').setValue(false)
      expect(lastChange(wrapper)).toEqual({ cluster: { count: false } })
    })
  })

  describe('heatmap fields', () => {
    function mountHeatmap(styleValue: LayerStyle) {
      return mountControls(styleValue, HEATMAP_CONTROL_SECTIONS)
    }

    it('turns the heatmap on and shows its defaults', async () => {
      const wrapper = mountHeatmap({})
      expect(wrapper.findAll('legend').map((l) => l.text())).toEqual(['Mancha'])
      await wrapper.find('input[type="checkbox"]').setValue(true)
      expect(lastChange(wrapper)).toEqual({ heatmap: true })

      await wrapper.setProps({ styleValue: { heatmap: true } })
      expect(wrapper.find<HTMLInputElement>('#st-control-heatmap-radius').element.value).toBe('20')
      expect(wrapper.find('output[for="st-control-heatmap-maxZoom"]').text()).toBe('nunca')
    })

    it('lets the radius follow the zoom and the weight follow the data', () => {
      const wrapper = mountHeatmap({ heatmap: true })
      const options = (label: string) =>
        wrapper
          .find(`[aria-label="${label}: modo"]`)
          .findAll('option')
          .map((o) => o.text())
      expect(options('Radio (px)')).toEqual(['Fijo', 'Por zoom'])
      expect(options('Peso de cada punto')).toEqual([
        'Fijo',
        'Por categorías',
        'Por clases',
        'Rampa continua',
      ])
    })

    it('starts a custom ramp on the sequential tokens and keeps rgba colors', async () => {
      const wrapper = mountHeatmap({ heatmap: true })
      await wrapper.findAll('fieldset')[1]?.find('input[type="checkbox"]').setValue(true)
      expect(lastChange(wrapper)).toEqual({
        heatmap: {
          colors: [
            [0.15, 'var(--gb-data-seq-200)'],
            [0.55, 'var(--gb-data-seq-400)'],
            [1, 'var(--gb-data-seq-700)'],
          ],
        },
      })

      const custom = mountHeatmap({
        heatmap: {
          colors: [
            [0, 'rgba(255, 237, 160, 0)'],
            [1, '#800026'],
          ],
        },
      })
      expect(custom.find<HTMLSelectElement>('[aria-label="Color en 0"]').element.value).toBe(
        'other',
      )
    })

    it('sets the legend title without offering properties', async () => {
      const wrapper = mountHeatmap({ heatmap: true })
      expect(wrapper.find('[aria-label$="insertar propiedad"]').exists()).toBe(false)
      await wrapper.find('#st-control-heatmap-legend-title').setValue('Concentración')
      expect(lastChange(wrapper)).toEqual({ heatmap: { legend: { title: 'Concentración' } } })
    })
  })

  describe('raster fields', () => {
    it('adjusts the image with fixed values around 0', async () => {
      const wrapper = mountControls({}, RASTER_CONTROL_SECTIONS)
      const saturation = wrapper.find<HTMLInputElement>('#st-control-raster-saturation')
      expect(saturation.element.value).toBe('0')
      expect(saturation.attributes('min')).toBe('-1')
      expect(wrapper.find('[aria-label="Saturación: modo"]').exists()).toBe(false)
      await saturation.setValue('-1')
      expect(lastChange(wrapper)).toEqual({ raster: { saturation: -1 } })
    })

    it('switches the resampling to blocks', async () => {
      const wrapper = mountControls({ raster: { saturation: -0.3 } }, RASTER_CONTROL_SECTIONS)
      await wrapper.find('#st-control-raster-resampling').setValue('nearest')
      expect(lastChange(wrapper)).toEqual({ raster: { saturation: -0.3, resampling: 'nearest' } })
    })
  })

  describe('animation controls', () => {
    function legendsOf(styleValue: LayerStyle): string[] {
      return mountControls(styleValue, ANIMATION_CONTROL_SECTIONS)
        .findAll('legend')
        .map((legend) => legend.text())
    }

    it('shows only the effects of the geometry the layer paints', () => {
      expect(legendsOf({ line: { width: 3 } })).toEqual(
        expect.arrayContaining(['Línea', 'Control de la capa']),
      )
      expect(legendsOf({ line: { width: 3 } }).join()).not.toMatch(/Punto|Pulso/)
      expect(legendsOf({ point: { radius: 6 } }).join()).not.toMatch(/Línea|Flujo|Oleaje/)
    })

    it('turns the flow on as true and edits its speed', async () => {
      const wrapper = mountControls({ line: { width: 3 } }, ANIMATION_CONTROL_SECTIONS)
      const toggle = wrapper.findAll('input[type="checkbox"]').find((input) => {
        return input.element.parentElement?.textContent?.includes('Con flujo')
      })
      await toggle?.setValue(true)
      expect(lastChange(wrapper)).toEqual({ line: { width: 3, flow: true } })

      await wrapper.setProps({ styleValue: { line: { width: 3, flow: true } } })
      await wrapper.find('#st-control-line-flow-speed').setValue('2')
      expect(lastChange(wrapper)).toEqual({ line: { width: 3, flow: { speed: 2 } } })
    })
  })
})
