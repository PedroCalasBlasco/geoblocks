import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, nextTick } from 'vue'
import { provideTheme } from '@/core/composables/useTheme'
import { formatArea, formatLength } from '@/core/utils/format'
import GBMapMeasure from './GBMapMeasure.vue'
import { withPointer } from './pointPopup.fixtures'
import type { MapAdapter, MapGraphic } from '@/map/types/map'
import type { MeasureProps } from '@/map/types/MeasureProps'
import { distance } from '@/map/utils/geodesy'

const A = { lat: 40, lng: -4 }
const B = { lat: 40, lng: -3.9 }
const C = { lat: 40.1, lng: -3.9 }
const CENTER = { lat: 40.05, lng: -3.95 }

function fakeAdapter() {
  return withPointer({
    getZoom: () => 10,
    setZoom: vi.fn(),
    getCenter: () => CENTER,
    on: vi.fn(),
    off: vi.fn(),
    setGraphics: vi.fn<(ownerId: string, graphics: MapGraphic[]) => void>(),
    setInteraction: vi.fn(),
  } satisfies MapAdapter)
}

const mounted: VueWrapper[] = []

function mountMeasure(props: Partial<MeasureProps> = {}) {
  const adapter = fakeAdapter()
  const wrapper = mount(GBMapMeasure, {
    attachTo: document.body,
    props: {
      mapAdapter: adapter,
      'onUpdate:tool': (tool: MeasureProps['tool']) => wrapper.setProps({ tool }),
      ...props,
    },
  })
  mounted.push(wrapper)
  return { wrapper, adapter }
}

function toolButton(wrapper: VueWrapper, label: string) {
  return wrapper.get(`button[aria-label="${label}"]`)
}

function button(wrapper: VueWrapper, label: string) {
  const found = wrapper.findAll('button').find((candidate) => candidate.text() === label)
  if (!found) throw new Error(`No hay botón «${label}»`)
  return found
}

function lastGraphics(adapter: ReturnType<typeof fakeAdapter>) {
  return adapter.setGraphics.mock.calls.at(-1)?.[1] ?? []
}

function values(wrapper: VueWrapper): Record<string, string> {
  return Object.fromEntries(
    wrapper
      .findAll('.gb-measure-panel__row')
      .map((row) => [row.get('dt').text(), row.get('dd').text()]),
  )
}

const status = (wrapper: VueWrapper) => wrapper.get('[role="status"]').text()

async function key(name: string, target: EventTarget = window) {
  target.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true }))
  await nextTick()
}

afterEach(() => {
  mounted.splice(0).forEach((wrapper) => wrapper.unmount())
})

describe('GBMapMeasure', () => {
  describe('toolbar', () => {
    it('renders the four tools unpressed, anchored top-right, without panel', () => {
      const { wrapper } = mountMeasure()
      const group = wrapper.get('[role="group"]')
      expect(group.attributes('aria-label')).toBe('Medir')
      expect(group.findAll('button').map((b) => b.attributes('aria-label'))).toEqual([
        'Medir una distancia',
        'Medir un polígono',
        'Medir un rectángulo',
        'Medir un círculo',
      ])
      expect(group.findAll('[aria-pressed="true"]')).toHaveLength(0)
      expect(wrapper.get('.gb-measure').classes()).toContain('gb-measure--top-right')
      expect(wrapper.find('.gb-measure__panel').exists()).toBe(false)
    })

    it('shows only the chosen tools, in their order', () => {
      const { wrapper } = mountMeasure({ tools: ['circle', 'line'] })
      expect(
        wrapper.findAll('[role="group"] button').map((b) => b.attributes('aria-label')),
      ).toEqual(['Medir un círculo', 'Medir una distancia'])
    })

    it('activates a tool: crosshair, no double-click zoom, captured clicks and a hint', async () => {
      const { wrapper, adapter } = mountMeasure()
      await toolButton(wrapper, 'Medir una distancia').trigger('click')
      expect(wrapper.emitted('update:tool')).toEqual([['line']])
      expect(toolButton(wrapper, 'Medir una distancia').attributes('aria-pressed')).toBe('true')
      expect(adapter.setInteraction).toHaveBeenLastCalledWith(expect.any(String), {
        cursor: 'crosshair',
        doubleClickZoom: false,
        captureClicks: true,
      })
      expect(wrapper.get('.gb-measure-panel').text()).toContain('Doble clic o Intro para terminar')
    })

    it('releases the map when the active tool is clicked again', async () => {
      const { wrapper, adapter } = mountMeasure()
      await toolButton(wrapper, 'Medir un círculo').trigger('click')
      await toolButton(wrapper, 'Medir un círculo').trigger('click')
      expect(wrapper.emitted('update:tool')).toEqual([['circle'], [null]])
      expect(adapter.setInteraction).toHaveBeenLastCalledWith(expect.any(String), null)
    })

    it('follows v-model:tool without echoing it back', async () => {
      const { wrapper, adapter } = mountMeasure()
      await wrapper.setProps({ tool: 'polygon' })
      expect(toolButton(wrapper, 'Medir un polígono').attributes('aria-pressed')).toBe('true')
      expect(adapter.setInteraction).toHaveBeenCalled()
      expect(wrapper.emitted('update:tool')).toBeUndefined()
    })

    it('paints the icons with iconColor', () => {
      const { wrapper } = mountMeasure({ iconColor: 'var(--brand)' })
      expect(wrapper.get('.gb-measure').attributes('style')).toContain(
        '--gb-measure-icon: var(--brand)',
      )
    })
  })

  describe('drawing a line', () => {
    it('ignores map clicks without a tool', async () => {
      const { wrapper, adapter } = mountMeasure()
      adapter.click(A)
      await nextTick()
      expect(wrapper.emitted('measure-changed')).toBeUndefined()
    })

    it('measures live up to the cursor, dashed, with its vertices', async () => {
      const { wrapper, adapter } = mountMeasure({ tool: 'line' })
      adapter.click(A)
      adapter.hover(B)
      await nextTick()
      const result = wrapper.emitted('measure-changed')?.at(-1)?.[0] as { length: number }
      expect(result.length).toBeCloseTo(distance(A, B), 3)
      expect(values(wrapper)).toEqual({ Longitud: formatLength(distance(A, B)) })
      const graphics = lastGraphics(adapter)
      expect(graphics.map((g) => g.id)).toEqual(['preview', 'vertex-0'])
      expect(graphics[0]?.style?.dashed).toBe(true)
    })

    it('finishes with a double click, ignoring its repeated click', async () => {
      const { wrapper, adapter } = mountMeasure({ tool: 'line' })
      adapter.click(A)
      adapter.click(B)
      adapter.click({ lat: B.lat, lng: B.lng + 0.001 })
      adapter.dblclick(B)
      await nextTick()
      const completed = wrapper.emitted('measure-completed')
      expect(completed).toHaveLength(1)
      expect(
        (completed?.[0]?.[0] as { geometry: { coordinates: unknown[] } }).geometry.coordinates,
      ).toHaveLength(2)
      expect(status(wrapper)).toBe(`Medida terminada. Longitud: ${formatLength(distance(A, B))}`)
      expect(lastGraphics(adapter).map((g) => g.id)).toEqual(['done-0'])
    })

    it('finishes with Enter and undoes with Backspace', async () => {
      const { wrapper, adapter } = mountMeasure({ tool: 'line' })
      adapter.click(A)
      adapter.click(B)
      adapter.click(C)
      await key('Backspace')
      await key('Enter')
      const result = wrapper.emitted('measure-completed')?.[0]?.[0] as { length: number }
      expect(result.length).toBeCloseTo(distance(A, B), 3)
    })

    it('leaves the keys alone while typing in a field', async () => {
      const { wrapper, adapter } = mountMeasure({ tool: 'line' })
      const input = document.createElement('input')
      document.body.append(input)
      adapter.click(A)
      adapter.click(B)
      await key('Enter', input)
      expect(wrapper.emitted('measure-completed')).toBeUndefined()
      input.remove()
    })

    it('Escape cancels the shape, then drops the tool', async () => {
      const { wrapper, adapter } = mountMeasure({ tool: 'line' })
      adapter.click(A)
      adapter.hover(B)
      await nextTick()
      await key('Escape')
      expect(status(wrapper)).toBe('Medida cancelada')
      expect(wrapper.emitted('measure-changed')?.at(-1)).toEqual([null])
      expect(wrapper.emitted('update:tool')).toBeUndefined()
      await key('Escape')
      expect(wrapper.emitted('update:tool')).toEqual([[null]])
    })

    it('returns the focus to the tool button when Escape drops the tool from inside', async () => {
      const { wrapper } = mountMeasure()
      const line = toolButton(wrapper, 'Medir una distancia')
      await line.trigger('click')
      ;(line.element as HTMLElement).focus()
      await key('Escape', line.element)
      expect(document.activeElement).toBe(line.element)
    })

    it('adds the map centre from the panel, for keyboard users', async () => {
      const { wrapper } = mountMeasure({ tool: 'line' })
      await button(wrapper, 'Añadir el centro del mapa').trigger('click')
      expect(button(wrapper, 'Deshacer punto').exists()).toBe(true)
    })
  })

  describe('other shapes', () => {
    it('closes a polygon with Terminar once it has three vertices', async () => {
      const { wrapper, adapter } = mountMeasure({ tool: 'polygon' })
      adapter.click(A)
      adapter.click(B)
      await nextTick()
      expect(wrapper.findAll('button').some((b) => b.text() === 'Terminar')).toBe(false)
      adapter.click(C)
      await nextTick()
      await button(wrapper, 'Terminar').trigger('click')
      const result = wrapper.emitted('measure-completed')?.[0]?.[0] as { area: number }
      expect(values(wrapper)).toEqual({
        Perímetro: expect.any(String),
        Superficie: formatArea(result.area),
      })
    })

    it('completes a rectangle with the second click', async () => {
      const { wrapper, adapter } = mountMeasure({ tool: 'rectangle' })
      adapter.click(A)
      adapter.click(C)
      await nextTick()
      expect(wrapper.emitted('measure-completed')?.[0]?.[0]).toMatchObject({ tool: 'rectangle' })
    })

    it('shows the radius of a circle', async () => {
      const { wrapper, adapter } = mountMeasure({ tool: 'circle' })
      adapter.click(A)
      adapter.hover(B)
      await nextTick()
      expect(Object.keys(values(wrapper))).toEqual(['Radio', 'Perímetro', 'Superficie'])
      expect(values(wrapper).Radio).toBe(formatLength(distance(A, B)))
    })

    it('writes imperial units', async () => {
      const { wrapper, adapter } = mountMeasure({ tool: 'line', units: 'imperial' })
      adapter.click(A)
      adapter.hover(B)
      await nextTick()
      expect(values(wrapper).Longitud).toBe(formatLength(distance(A, B), { units: 'imperial' }))
      expect(values(wrapper).Longitud).toContain('mi')
    })
  })

  describe('measures on the map', () => {
    async function drawCircle(adapter: ReturnType<typeof fakeAdapter>, center = A) {
      adapter.click(center)
      adapter.click({ lat: center.lat, lng: center.lng + 0.05 })
      await nextTick()
    }

    it('replaces the previous measure unless multiple', async () => {
      const single = mountMeasure({ tool: 'circle' })
      await drawCircle(single.adapter)
      await drawCircle(single.adapter, C)
      expect(lastGraphics(single.adapter).filter((g) => g.id.startsWith('done'))).toHaveLength(1)

      const many = mountMeasure({ tool: 'circle', multiple: true })
      await drawCircle(many.adapter)
      await drawCircle(many.adapter, C)
      expect(lastGraphics(many.adapter).filter((g) => g.id.startsWith('done'))).toHaveLength(2)
    })

    it('keeps the measures when the tool is dropped', async () => {
      const { wrapper, adapter } = mountMeasure({ tool: 'circle' })
      await drawCircle(adapter)
      await toolButton(wrapper, 'Medir un círculo').trigger('click')
      expect(lastGraphics(adapter).map((g) => g.id)).toEqual(['done-0'])
      expect(wrapper.find('.gb-measure__panel').exists()).toBe(true)
    })

    it('clears every measure with the bin button and emits cleared', async () => {
      const { wrapper, adapter } = mountMeasure({ tool: 'circle', multiple: true })
      await drawCircle(adapter)
      await toolButton(wrapper, 'Borrar medidas').trigger('click')
      expect(wrapper.emitted('cleared')).toHaveLength(1)
      expect(lastGraphics(adapter)).toEqual([])
      expect(status(wrapper)).toBe('Medidas borradas')
      expect(wrapper.find('button[aria-label="Borrar medidas"]').exists()).toBe(false)
    })

    it('paints with accentColor', async () => {
      const { adapter } = mountMeasure({ tool: 'circle', accentColor: '#e11d48' })
      await drawCircle(adapter)
      expect(lastGraphics(adapter)[0]?.style?.color).toBe('#e11d48')
    })

    it('frees the map when unmounted', async () => {
      const { wrapper, adapter } = mountMeasure({ tool: 'circle' })
      await drawCircle(adapter)
      wrapper.unmount()
      mounted.splice(0)
      expect(adapter.setInteraction).toHaveBeenLastCalledWith(expect.any(String), null)
      expect(lastGraphics(adapter)).toEqual([])
      expect(adapter.pointerListeners()).toBe(0)
    })
  })

  describe('theme', () => {
    function mountWith(setup: () => void, props: Partial<MeasureProps> = {}) {
      const wrapper = mount(
        defineComponent({
          setup() {
            setup()
            return () => h(GBMapMeasure, { mapAdapter: fakeAdapter(), ...props })
          },
        }),
      )
      mounted.push(wrapper)
      return wrapper.get('.gb-measure')
    }

    it('uses the dark theme without prop or provideTheme', () => {
      expect(mountWith(() => {}).classes()).toContain('gb-measure--dark')
    })

    it('inherits provideTheme and the theme prop wins', () => {
      expect(mountWith(() => provideTheme('light')).classes()).toContain('gb-measure--light')
      expect(mountWith(() => provideTheme('light'), { theme: 'dark' }).classes()).toContain(
        'gb-measure--dark',
      )
    })
  })
})
