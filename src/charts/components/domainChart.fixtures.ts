import { expect, vi } from 'vitest'
import type { VueWrapper } from '@vue/test-utils'
import type { ChartExposed } from '@/charts/types/chart'
import GBChart from './GBChart.vue'

/** Eventos de `GBChart` que toda gráfica de dominio reenvía tal cual. */
const FORWARDED_EVENTS = [
  'point-click',
  'x-click',
  'range-change',
  'ready',
  'time-select',
  'update:currentTime',
  'toolbar-action',
  'toolbar-change',
] as const

/**
 * Comprueba que una gráfica de dominio (envoltorio fino de `GBChart`) reenvía todos sus eventos
 * y expone sus mismos métodos. El motor tiene que estar simulado con `exportImage` → `data:<formato>`.
 */
export async function expectForwardsChart(wrapper: VueWrapper): Promise<void> {
  const chart = wrapper.findComponent(GBChart)
  for (const event of FORWARDED_EVENTS) {
    const payload = { event }
    chart.vm.$emit(event, payload)
    expect(wrapper.emitted(event)?.at(-1)).toEqual([payload])
  }

  const exposed = wrapper.vm as unknown as ChartExposed
  expect(await exposed.exportImage('svg')).toBe('data:svg')
  expect(exposed.exportData()).not.toBe('')
  expect(exposed.getInstance()).toBeDefined()
  expect(() => exposed.resetZoom()).not.toThrow()
  expect(() => exposed.refresh()).not.toThrow()
  // jsdom no implementa la API de pantalla completa.
  const request = vi.fn(async () => {})
  Object.defineProperty(HTMLElement.prototype, 'requestFullscreen', {
    value: request,
    configurable: true,
  })
  await exposed.toggleFullscreen()
  expect(request).toHaveBeenCalled()
  Reflect.deleteProperty(HTMLElement.prototype, 'requestFullscreen')
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  await exposed.download('png')
  expect(click).toHaveBeenCalled()
  click.mockRestore()
}
