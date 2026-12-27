import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { provideLocale } from '@/core/composables/useLocale'
import { provideTheme } from '@/core/composables/useTheme'
import type { ResolvedChartSpec } from '@/charts/core/resolveSpec'
import type { FlowDurationProps } from '@/charts/types/FlowDurationProps'
import GBFlowDurationChart from './GBFlowDurationChart.vue'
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

const props: FlowDurationProps = {
  values: [3, 8, 1, 12, 5, 20, 2].map((value, i) => [new Date(2024, 0, 1 + i), value]),
}

beforeEach(() => {
  engine.mount.mockReset()
  engine.update.mockReset()
})

const lastSpec = () =>
  (engine.update.mock.calls.at(-1)?.[0] ?? engine.mount.mock.calls.at(-1)![0]) as ResolvedChartSpec

async function mountChart(extra: Partial<FlowDurationProps> = {}) {
  const wrapper = mount(GBFlowDurationChart, {
    props: { ...props, ...extra },
    attachTo: document.body,
  })
  await flushPromises()
  return wrapper
}

describe('GBFlowDurationChart', () => {
  it('forwards the GBChart events and exposes its methods', async () => {
    await expectForwardsChart(await mountChart())
  })

  it('draws the curve and the characteristic flows with the chosen engine', async () => {
    const wrapper = await mountChart({ chartLibrary: 'chartjs' })
    const spec = lastSpec()
    expect(spec.library).toBe('chartjs')
    expect(spec.series.map((s) => s.id)).toEqual(['curve', 'quantiles'])
    expect(spec.yAxes[0]).toMatchObject({ id: 'flow', unit: 'm³/s', scale: 'log' })
    expect(spec.xAxis).toMatchObject({ type: 'value', unit: '%', min: 0, max: 100 })
    expect(spec.xAxis.formatTick(50)).toBe('50\u00a0%')
    expect(spec.annotations.x.map((a) => a.label)).toEqual([
      expect.stringMatching(/^Q10: /),
      expect.stringMatching(/^Q50: /),
      expect.stringMatching(/^Q90: /),
    ])
    expect(spec.legend).toMatchObject({ position: 'bottom' })
    wrapper.unmount()
  })

  it('puts the exceedance unit in the CSV header', async () => {
    const wrapper = await mountChart()
    const exposed = wrapper.vm as unknown as { exportData: () => string }
    expect(exposed.exportData().split('\n')[0]).toMatch(/^Tiempo en que se supera \(%\);2024/)
    wrapper.unmount()
  })

  it('redraws with a compared curve on a linear axis when the props change', async () => {
    const wrapper = await mountChart()
    await wrapper.setProps({
      logScale: false,
      quantiles: [],
      compare: [{ id: 'b', name: 'B', values: [[new Date(2023, 0, 1), 4]] }],
    })
    await flushPromises()
    const spec = lastSpec()
    expect(spec.series.map((s) => s.id)).toEqual(['curve', 'compare-b'])
    expect(spec.yAxes[0]?.scale).toBe('linear')
    wrapper.unmount()
  })

  it('writes its texts in the active language', async () => {
    const wrapper = mount(
      defineComponent({
        setup() {
          provideLocale('en')
          return () => h(GBFlowDurationChart, props)
        },
      }),
      { attachTo: document.body },
    )
    await flushPromises()
    expect(lastSpec().yAxes[0]?.label).toBe('Discharge')
    expect(lastSpec().xAxis.label).toBe('Time exceeded')
    expect(lastSpec().series[1]?.name).toBe('Characteristic flows')
    wrapper.unmount()
  })

  it('inherits the theme from provideTheme', async () => {
    const wrapper = mount(
      defineComponent({
        setup() {
          provideTheme('light')
          return () => h(GBFlowDurationChart, props)
        },
      }),
      { attachTo: document.body },
    )
    await flushPromises()
    expect(wrapper.find('.gb-chart').classes()).toContain('gb-light')
    wrapper.unmount()
  })
})
