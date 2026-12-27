import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { provideLocale } from '@/core/composables/useLocale'
import { provideTheme } from '@/core/composables/useTheme'
import type { ResolvedChartSpec } from '@/charts/core/resolveSpec'
import type { HydroPoint } from '@/charts/types/HydrographProps'
import type { ReservoirProps } from '@/charts/types/ReservoirProps'
import GBReservoirChart from './GBReservoirChart.vue'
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

const day = (year: number, month: number, date: number): Date => new Date(year, month - 1, date)
const history: HydroPoint[] = [
  [day(2024, 10, 1), 600],
  [day(2024, 10, 2), 620],
  [day(2025, 10, 1), 500],
  [day(2025, 10, 2), 510],
]
const props: ReservoirProps = { capacity: 1000, history }

beforeEach(() => {
  engine.mount.mockReset()
  engine.update.mockReset()
})

const lastSpec = () =>
  (engine.update.mock.calls.at(-1)?.[0] ?? engine.mount.mock.calls.at(-1)![0]) as ResolvedChartSpec

async function mountChart(extra: Partial<ReservoirProps> = {}) {
  const wrapper = mount(GBReservoirChart, {
    props: { ...props, ...extra },
    attachTo: document.body,
  })
  await flushPromises()
  return wrapper
}

describe('GBReservoirChart', () => {
  it('forwards the GBChart events and exposes its methods', async () => {
    await expectForwardsChart(await mountChart())
  })

  it('draws the band, the mean and the current year in hm³ with the chosen engine', async () => {
    const wrapper = await mountChart({ chartLibrary: 'chartjs' })
    const spec = lastSpec()
    expect(spec.series.map((s) => s.id)).toEqual(['range', 'mean', 'current'])
    expect(spec.yAxes[0]?.id).toBe('volume')
    expect(spec.annotations.y[0]).toMatchObject({ value: 1000 })
    expect(spec.legend).toMatchObject({ position: 'bottom' })
    wrapper.unmount()
  })

  it('resolves the context grey of the history to a real colour', async () => {
    const wrapper = await mountChart()
    expect(lastSpec().series[0]?.color).not.toContain('var(')
    wrapper.unmount()
  })

  it('redraws in % and with the previous year when the props change', async () => {
    const wrapper = await mountChart()
    await wrapper.setProps({ display: 'percent', previousYear: true })
    await flushPromises()
    const spec = lastSpec()
    expect(spec.series.map((s) => s.id)).toEqual(['range', 'mean', 'previous', 'current'])
    expect(spec.annotations.y[0]).toMatchObject({ value: 100 })
    wrapper.unmount()
  })

  it('writes its texts in the active language', async () => {
    const wrapper = mount(
      defineComponent({
        setup() {
          provideLocale('en')
          return () => h(GBReservoirChart, props)
        },
      }),
      { attachTo: document.body },
    )
    await flushPromises()
    expect(lastSpec().series[1]?.name).toBe('Historical mean')
    wrapper.unmount()
  })

  it('inherits the theme from provideTheme', async () => {
    const wrapper = mount(
      defineComponent({
        setup() {
          provideTheme('light')
          return () => h(GBReservoirChart, props)
        },
      }),
      { attachTo: document.body },
    )
    await flushPromises()
    expect(wrapper.find('.gb-chart').classes()).toContain('gb-light')
    wrapper.unmount()
  })
})
