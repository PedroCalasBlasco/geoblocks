import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { provideLocale } from '@/core/composables/useLocale'
import { provideTheme } from '@/core/composables/useTheme'
import type { ResolvedChartSpec } from '@/charts/core/resolveSpec'
import type { AnomalyProps } from '@/charts/types/AnomalyProps'
import GBAnomalyChart from './GBAnomalyChart.vue'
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

const props: AnomalyProps = {
  values: [
    [new Date(2023, 0, 1), 14],
    [new Date(2024, 0, 1), 16.5],
    [new Date(2025, 0, 1), 15.5],
  ],
  normal: 15,
}

beforeEach(() => {
  engine.mount.mockReset()
  engine.update.mockReset()
})

const lastSpec = () =>
  (engine.update.mock.calls.at(-1)?.[0] ?? engine.mount.mock.calls.at(-1)![0]) as ResolvedChartSpec

async function mountChart(extra: Partial<AnomalyProps> = {}) {
  const wrapper = mount(GBAnomalyChart, {
    props: { ...props, ...extra },
    attachTo: document.body,
  })
  await flushPromises()
  return wrapper
}

describe('GBAnomalyChart', () => {
  it('forwards the GBChart events and exposes its methods', async () => {
    await expectForwardsChart(await mountChart())
  })

  it('draws the bars above and below the normal with the chosen engine', async () => {
    const wrapper = await mountChart({ chartLibrary: 'chartjs' })
    const spec = lastSpec()
    expect(spec.series.map((s) => s.id)).toEqual(['above', 'below'])
    expect(spec.yAxes[0]).toMatchObject({ id: 'anomaly', unit: '°C' })
    expect(spec.legend).toMatchObject({ position: 'bottom' })
    wrapper.unmount()
  })

  it('resolves the diverging colours of the theme', async () => {
    const wrapper = await mountChart()
    expect(
      lastSpec()
        .series.map((s) => s.color)
        .join(),
    ).not.toContain('var(')
    wrapper.unmount()
  })

  it('redraws in percent with the running mean when the props change', async () => {
    const wrapper = await mountChart()
    await wrapper.setProps({ mode: 'percent', runningMean: 2 })
    await flushPromises()
    const spec = lastSpec()
    expect(spec.series.map((s) => s.id)).toEqual(['above', 'below', 'running-mean'])
    expect(spec.yAxes[0]?.unit).toBe('%')
    wrapper.unmount()
  })

  it('writes its texts in the active language', async () => {
    const wrapper = mount(
      defineComponent({
        setup() {
          provideLocale('en')
          return () => h(GBAnomalyChart, props)
        },
      }),
      { attachTo: document.body },
    )
    await flushPromises()
    expect(lastSpec().series[0]?.name).toBe('Above normal')
    expect(lastSpec().yAxes[0]?.label).toBe('Temperature anomaly')
    wrapper.unmount()
  })

  it('inherits the theme from provideTheme', async () => {
    const wrapper = mount(
      defineComponent({
        setup() {
          provideTheme('light')
          return () => h(GBAnomalyChart, props)
        },
      }),
      { attachTo: document.body },
    )
    await flushPromises()
    expect(wrapper.find('.gb-chart').classes()).toContain('gb-light')
    wrapper.unmount()
  })
})
