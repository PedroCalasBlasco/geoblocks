import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { provideLocale } from '@/core/composables/useLocale'
import { provideTheme } from '@/core/composables/useTheme'
import type { ResolvedChartSpec } from '@/charts/core/resolveSpec'
import type { RatingCurveProps } from '@/charts/types/RatingCurveProps'
import GBRatingCurveChart from './GBRatingCurveChart.vue'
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

const props: RatingCurveProps = {
  curves: [{ id: 'c', segments: [{ a: 10, h0: 0.2, b: 2 }], validFrom: new Date(2020, 0, 1) }],
  gaugings: [
    { date: new Date(2022, 3, 1), level: 1.2, discharge: 11 },
    { date: new Date(2023, 3, 1), level: 2.2, discharge: 40 },
  ],
}

beforeEach(() => {
  engine.mount.mockReset()
  engine.update.mockReset()
})

const lastSpec = () =>
  (engine.update.mock.calls.at(-1)?.[0] ?? engine.mount.mock.calls.at(-1)![0]) as ResolvedChartSpec

async function mountChart(extra: Partial<RatingCurveProps> = {}) {
  const wrapper = mount(GBRatingCurveChart, {
    props: { ...props, ...extra },
    attachTo: document.body,
  })
  await flushPromises()
  return wrapper
}

describe('GBRatingCurveChart', () => {
  it('forwards the GBChart events and exposes its methods', async () => {
    await expectForwardsChart(await mountChart())
  })

  it('draws the curve and the gaugings with the chosen engine', async () => {
    const wrapper = await mountChart({ chartLibrary: 'chartjs' })
    const spec = lastSpec()
    expect(spec.library).toBe('chartjs')
    expect(spec.series.map((s) => s.id)).toEqual(['curve-c', 'gaugings-c'])
    expect(spec.xAxis).toMatchObject({ type: 'value', unit: 'm³/s', scale: 'linear' })
    expect(spec.yAxes[0]).toMatchObject({ id: 'level', unit: 'm' })
    expect(spec.tooltip).toMatchObject({ mode: 'item' })
    expect(spec.series[1]?.notes).toEqual(['desvío +10\u00a0%', 'desvío 0\u00a0%'])
    wrapper.unmount()
  })

  it('redraws with the band, the current level and log axes when the props change', async () => {
    const wrapper = await mountChart()
    await wrapper.setProps({ tolerance: 10, current: 1.2, logScale: true })
    await flushPromises()
    const spec = lastSpec()
    expect(spec.series.map((s) => s.id)).toEqual(['tolerance', 'curve-c', 'gaugings-c', 'current'])
    expect(spec.xAxis.scale).toBe('log')
    expect(spec.yAxes[0]?.scale).toBe('log')
    expect(spec.annotations.y[0]?.label).toMatch(/^Ahora: 1,2/)
    wrapper.unmount()
  })

  it('writes its texts in the active language', async () => {
    const wrapper = mount(
      defineComponent({
        setup() {
          provideLocale('en')
          return () => h(GBRatingCurveChart, props)
        },
      }),
      { attachTo: document.body },
    )
    await flushPromises()
    expect(lastSpec().yAxes[0]?.label).toBe('Stage')
    expect(lastSpec().xAxis.label).toBe('Discharge')
    expect(lastSpec().series[1]?.notes?.[0]).toBe('deviation +10%')
    wrapper.unmount()
  })

  it('inherits the theme from provideTheme', async () => {
    const wrapper = mount(
      defineComponent({
        setup() {
          provideTheme('light')
          return () => h(GBRatingCurveChart, props)
        },
      }),
      { attachTo: document.body },
    )
    await flushPromises()
    expect(wrapper.find('.gb-chart').classes()).toContain('gb-light')
    wrapper.unmount()
  })
})
