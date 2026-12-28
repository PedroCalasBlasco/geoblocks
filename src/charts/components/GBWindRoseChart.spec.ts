import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { provideLocale } from '@/core/composables/useLocale'
import { provideTheme } from '@/core/composables/useTheme'
import type { ResolvedChartSpec } from '@/charts/core/resolveSpec'
import type { WindRoseProps } from '@/charts/types/WindRoseProps'
import GBWindRoseChart from './GBWindRoseChart.vue'
import { expectForwardsChart } from './domainChart.fixtures'

/** El motor se simula (como en GBChart.spec.ts): aquí importa lo que la gráfica le pasa. */
const engine = vi.hoisted(() => ({ mount: vi.fn(), update: vi.fn() }))

vi.mock('@/charts/engines', () => ({
  ENGINE_PACKAGES: { echarts: ['echarts'], chartjs: ['chart.js'] },
  loadChartEngine: async (library: string) => ({
    library,
    packages: [],
    mount: async (_el: HTMLElement, spec: ResolvedChartSpec) => {
      engine.mount(spec)
      return {
        native: { library },
        update: (next: ResolvedChartSpec) => engine.update(next),
        resize: vi.fn(),
        dispose: vi.fn(),
        resetZoom: vi.fn(),
        showCursor: vi.fn(),
        zoomTo: vi.fn(),
        exportImage: vi.fn(async (format: string) => `data:${format}`),
      }
    },
  }),
}))

const props: WindRoseProps = {
  observations: [
    { direction: 0, speed: 1 },
    { direction: 90, speed: 3 },
    { direction: 270, speed: 12 },
    { direction: 180, speed: 0.2 },
  ],
}

beforeEach(() => {
  engine.mount.mockReset()
  engine.update.mockReset()
})

const lastSpec = () =>
  (engine.update.mock.calls.at(-1)?.[0] ?? engine.mount.mock.calls.at(-1)![0]) as ResolvedChartSpec

async function mountChart(extra: Partial<WindRoseProps> = {}) {
  const wrapper = mount(GBWindRoseChart, {
    props: { ...props, ...extra },
    attachTo: document.body,
  })
  await flushPromises()
  return wrapper
}

describe('GBWindRoseChart', () => {
  it('forwards the GBChart events and exposes its methods', async () => {
    await expectForwardsChart(await mountChart())
  })

  it('draws the speed classes around the circle with the calms in the centre', async () => {
    const wrapper = await mountChart({ chartLibrary: 'chartjs' })
    const spec = lastSpec()
    expect(spec.library).toBe('chartjs')
    expect(spec.series).toHaveLength(6)
    expect(spec.xAxis.type).toBe('category')
    expect(spec.polar).toMatchObject({
      centerLabel: 'Calmas\n25\u00a0%',
      center: { label: 'Calmas', value: 25 },
      hole: 0.26,
    })
    expect(spec.legend).toMatchObject({ position: 'bottom' })
    wrapper.unmount()
  })

  it('puts the calms in the CSV and in the data table', async () => {
    const wrapper = await mountChart()
    const exposed = wrapper.vm as unknown as { exportData: () => string }
    const csv = exposed.exportData().split('\r\n')
    expect(csv[0]).toMatch(/^Dirección;0 – 2/)
    expect(csv[1]).toMatch(/^N;25;0;/)
    expect(csv.at(-1)).toBe('Calmas;25')
    const footer = wrapper.findAll('table tbody tr').at(-1)!
    expect(footer.find('th').text()).toBe('Calmas')
    expect(footer.find('td').attributes('colspan')).toBe('6')
    expect(footer.find('td').text()).toBe('25\u00a0%')
    wrapper.unmount()
  })

  it('redraws with 8 directions in km/h when the props change', async () => {
    const wrapper = await mountChart()
    await wrapper.setProps({ sectors: 8, unit: 'km/h' })
    await flushPromises()
    const spec = lastSpec()
    expect(spec.series[0]?.points.map(([x]) => x)).toEqual([
      'N',
      'NE',
      'E',
      'SE',
      'S',
      'SO',
      'O',
      'NO',
    ])
    expect(spec.series[1]?.name).toBe('10 – 20\u00a0km/h')
    wrapper.unmount()
  })

  it('writes its texts in the active language', async () => {
    const wrapper = mount(
      defineComponent({
        setup() {
          provideLocale('en')
          return () => h(GBWindRoseChart, props)
        },
      }),
      { attachTo: document.body },
    )
    await flushPromises()
    expect(lastSpec().yAxes[0]?.label).toBe('Frequency')
    expect(lastSpec().polar).toMatchObject({ center: { label: 'Calm' } })
    expect(lastSpec().series[0]?.points[12]?.[0]).toBe('W')
    wrapper.unmount()
  })

  it('inherits the theme from provideTheme', async () => {
    const wrapper = mount(
      defineComponent({
        setup() {
          provideTheme('light')
          return () => h(GBWindRoseChart, props)
        },
      }),
      { attachTo: document.body },
    )
    await flushPromises()
    expect(wrapper.find('.gb-chart').classes()).toContain('gb-light')
    wrapper.unmount()
  })
})
