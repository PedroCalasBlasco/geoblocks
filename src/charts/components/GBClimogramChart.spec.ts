import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { provideLocale } from '@/core/composables/useLocale'
import { provideTheme } from '@/core/composables/useTheme'
import type { ResolvedChartSpec } from '@/charts/core/resolveSpec'
import type { ClimogramProps } from '@/charts/types/ClimogramProps'
import GBClimogramChart from './GBClimogramChart.vue'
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

const props: ClimogramProps = {
  months: [
    { month: 6, precipitation: 18, temperature: 23 },
    { month: 7, precipitation: 6, temperature: 26 },
    { month: 8, precipitation: 30, temperature: 12 },
  ],
}

beforeEach(() => {
  engine.mount.mockReset()
  engine.update.mockReset()
})

const lastSpec = () =>
  (engine.update.mock.calls.at(-1)?.[0] ?? engine.mount.mock.calls.at(-1)![0]) as ResolvedChartSpec

async function mountChart(extra: Partial<ClimogramProps> = {}) {
  const wrapper = mount(GBClimogramChart, {
    props: { ...props, ...extra },
    attachTo: document.body,
  })
  await flushPromises()
  return wrapper
}

describe('GBClimogramChart', () => {
  it('forwards the GBChart events and exposes its methods', async () => {
    await expectForwardsChart(await mountChart())
  })

  it('draws the precipitation bars and the temperature line with the chosen engine', async () => {
    const wrapper = await mountChart({ chartLibrary: 'chartjs' })
    const spec = lastSpec()
    expect(spec.series.map((s) => s.id)).toEqual(['precipitation', 'temperature'])
    expect(spec.xAxis.type).toBe('category')
    expect(spec.yAxes.map((axis) => axis.id)).toEqual(['precipitation', 'temperature'])
    expect(spec.legend).toMatchObject({ position: 'bottom' })
    wrapper.unmount()
  })

  it('resolves the series colours of the theme', async () => {
    const wrapper = await mountChart()
    expect(lastSpec().series[0]?.color).not.toContain('var(')
    wrapper.unmount()
  })

  it('redraws with the Gaussen scale and the dry period when the props change', async () => {
    const wrapper = await mountChart()
    await wrapper.setProps({ gaussen: true })
    await flushPromises()
    const spec = lastSpec()
    expect(spec.series.map((s) => s.id)).toEqual(['precipitation', 'dry', 'temperature'])
    expect(spec.yAxes.map((axis) => axis.step)).toEqual([10, 5])
    wrapper.unmount()
  })

  it('writes its texts in the active language', async () => {
    const wrapper = mount(
      defineComponent({
        setup() {
          provideLocale('en')
          return () => h(GBClimogramChart, props)
        },
      }),
      { attachTo: document.body },
    )
    await flushPromises()
    expect(lastSpec().series[0]?.name).toBe('Precipitation')
    expect(lastSpec().yAxes[1]?.label).toBe('Temperature')
    wrapper.unmount()
  })

  it('inherits the theme from provideTheme', async () => {
    const wrapper = mount(
      defineComponent({
        setup() {
          provideTheme('light')
          return () => h(GBClimogramChart, props)
        },
      }),
      { attachTo: document.body },
    )
    await flushPromises()
    expect(wrapper.find('.gb-chart').classes()).toContain('gb-light')
    wrapper.unmount()
  })
})
