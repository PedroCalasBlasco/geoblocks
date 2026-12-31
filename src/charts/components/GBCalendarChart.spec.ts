import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { provideLocale } from '@/core/composables/useLocale'
import { provideTheme } from '@/core/composables/useTheme'
import type { ResolvedChartSpec } from '@/charts/core/resolveSpec'
import type { CalendarChartProps } from '@/charts/types/CalendarChartProps'
import GBCalendarChart from './GBCalendarChart.vue'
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

const props: CalendarChartProps = {
  values: [
    [new Date(2026, 0, 5, 8), 2],
    [new Date(2026, 0, 5, 20), 3],
    [new Date(2026, 0, 6), 12],
    [new Date(2026, 0, 7), 0],
  ],
  thresholds: [1, 10],
  unit: 'mm',
}

beforeEach(() => {
  engine.mount.mockReset()
  engine.update.mockReset()
})

const lastSpec = () =>
  (engine.update.mock.calls.at(-1)?.[0] ?? engine.mount.mock.calls.at(-1)![0]) as ResolvedChartSpec

async function mountChart(extra: Partial<CalendarChartProps> = {}) {
  const wrapper = mount(GBCalendarChart, {
    props: { ...props, ...extra },
    attachTo: document.body,
  })
  await flushPromises()
  return wrapper
}

function mountWith(provide: () => void) {
  return mount(
    defineComponent({
      setup() {
        provide()
        return () => h(GBCalendarChart, props)
      },
    }),
    { attachTo: document.body },
  )
}

describe('GBCalendarChart', () => {
  it('forwards the GBChart events and exposes its methods', async () => {
    await expectForwardsChart(await mountChart())
  })

  it('draws a calendar with one series per class', async () => {
    const wrapper = await mountChart({ chartLibrary: 'chartjs' })
    const spec = lastSpec()
    expect(spec.library).toBe('chartjs')
    expect(spec.calendar).toMatchObject({ orient: 'auto', firstDay: 1 })
    expect(spec.calendar && spec.calendar.periods.map((p) => p.label)).toEqual(['2026'])
    expect(spec.series.map((s) => s.name)).toEqual([
      'Menos de 1\u00a0mm',
      '1 – 10\u00a0mm',
      '10\u00a0mm o más',
    ])
    expect(spec.series[1]?.points).toEqual([[new Date(2026, 0, 5).getTime(), 5]])
    expect(spec.legend).toMatchObject({ position: 'bottom' })
    wrapper.unmount()
  })

  it('puts every day in the CSV', async () => {
    const wrapper = await mountChart()
    const exposed = wrapper.vm as unknown as { exportData: () => string }
    const csv = exposed.exportData().split('\r\n')
    expect(csv[0]).toMatch(/^Día;Menos de 1/)
    expect(csv).toHaveLength(4)
    wrapper.unmount()
  })

  it('redraws with hydrological years and custom classes when the props change', async () => {
    const wrapper = await mountChart()
    await wrapper.setProps({
      startMonth: 10,
      classes: [
        { from: 0, level: 'normal' },
        { from: 10, level: 'rojo' },
      ],
    })
    await flushPromises()
    const spec = lastSpec()
    expect(spec.calendar && spec.calendar.periods.map((p) => p.label)).toEqual(['2025-26'])
    expect(spec.series.map((s) => s.name)).toEqual(['Normal', 'Rojo'])
    wrapper.unmount()
  })

  it('writes its texts in the active language', async () => {
    const wrapper = mountWith(() => provideLocale('en'))
    await flushPromises()
    expect(lastSpec().series[0]?.name).toBe('Below 1\u00a0mm')
    wrapper.unmount()
  })

  it('inherits the theme from provideTheme', async () => {
    const wrapper = mountWith(() => provideTheme('light'))
    await flushPromises()
    expect(wrapper.find('.gb-chart').classes()).toContain('gb-light')
    wrapper.unmount()
  })
})
