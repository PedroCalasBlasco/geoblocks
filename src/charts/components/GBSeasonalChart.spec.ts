import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { provideLocale } from '@/core/composables/useLocale'
import { provideTheme } from '@/core/composables/useTheme'
import type { ResolvedChartSpec } from '@/charts/core/resolveSpec'
import type { HydroPoint } from '@/charts/types/HydrographProps'
import type { SeasonalProps } from '@/charts/types/SeasonalProps'
import GBSeasonalChart from './GBSeasonalChart.vue'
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
  [day(2023, 10, 1), 4],
  [day(2023, 10, 2), 6],
  [day(2024, 10, 1), 8],
  [day(2024, 10, 2), 12],
  [day(2025, 10, 1), 5],
  [day(2025, 10, 2), 7],
]
const props: SeasonalProps = { history }

beforeEach(() => {
  engine.mount.mockReset()
  engine.update.mockReset()
})

const lastSpec = () =>
  (engine.update.mock.calls.at(-1)?.[0] ?? engine.mount.mock.calls.at(-1)![0]) as ResolvedChartSpec

async function mountChart(extra: Partial<SeasonalProps> = {}) {
  const wrapper = mount(GBSeasonalChart, {
    props: { ...props, ...extra },
    attachTo: document.body,
  })
  await flushPromises()
  return wrapper
}

describe('GBSeasonalChart', () => {
  it('forwards the GBChart events and exposes its methods', async () => {
    await expectForwardsChart(await mountChart())
  })

  it('draws the bands, the median and the current year with the chosen engine', async () => {
    const wrapper = await mountChart({ chartLibrary: 'chartjs' })
    const spec = lastSpec()
    expect(spec.series.map((s) => s.id)).toEqual(['band-10-90', 'band-25-75', 'median', 'current'])
    expect(spec.yAxes[0]).toMatchObject({ id: 'value', unit: 'm³/s', scale: 'linear' })
    expect(spec.legend).toMatchObject({ position: 'bottom' })
    wrapper.unmount()
  })

  it('resolves the context grey of the history to a real colour', async () => {
    const wrapper = await mountChart()
    expect(lastSpec().series[0]?.color).not.toContain('var(')
    wrapper.unmount()
  })

  it('redraws on a log scale with other bands when the props change', async () => {
    const wrapper = await mountChart()
    await wrapper.setProps({ logScale: true, bands: [[0, 100]], median: false, previousYear: true })
    await flushPromises()
    const spec = lastSpec()
    expect(spec.series.map((s) => s.id)).toEqual(['band-0-100', 'previous', 'current'])
    expect(spec.yAxes[0]).toMatchObject({ scale: 'log' })
    wrapper.unmount()
  })

  it('writes its texts in the active language', async () => {
    const wrapper = mount(
      defineComponent({
        setup() {
          provideLocale('en')
          return () => h(GBSeasonalChart, props)
        },
      }),
      { attachTo: document.body },
    )
    await flushPromises()
    expect(lastSpec().series[2]?.name).toBe('Historical median')
    expect(lastSpec().yAxes[0]?.label).toBe('Flow')
    wrapper.unmount()
  })

  it('inherits the theme from provideTheme', async () => {
    const wrapper = mount(
      defineComponent({
        setup() {
          provideTheme('light')
          return () => h(GBSeasonalChart, props)
        },
      }),
      { attachTo: document.body },
    )
    await flushPromises()
    expect(wrapper.find('.gb-chart').classes()).toContain('gb-light')
    wrapper.unmount()
  })
})
