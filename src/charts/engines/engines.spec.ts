import { describe, expect, it } from 'vitest'
import { resolveSpec } from '@/charts/core/resolveSpec'
import { buildHydrograph } from '@/charts/core/hydrograph'
import { at, fakeLocale, fakeTokens, T0 } from '@/charts/core/chart.fixtures'
import type { HydroPoint } from '@/charts/types/HydrographProps'
import { toEChartsOption } from './echarts'
import { toChartJsConfigs } from './chartjs'
import {
  alignedTimeTicks,
  axisTitleFits,
  fittedAxisTitle,
  layoutPanels,
  legendGroups,
  legendSample,
  niceRound,
  niceTickCount,
  ticksForHeight,
} from './types'

type Any = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any

const points = (...values: number[]): HydroPoint[] => values.map((v, i) => [at(i), v])

/** Hidrograma de referencia: 2 paneles, eje invertido, una banda, un umbral y "ahora". */
const spec = resolveSpec(
  buildHydrograph(
    {
      discharge: {
        observed: [{ id: 'o', name: 'Observado', values: points(10, 12) }],
        forecasts: [
          {
            id: 'eps',
            name: 'EPS',
            values: points(12, 20),
            percentiles: { p10: points(10, 15), p90: points(14, 26) },
          },
        ],
      },
      precipitation: { observed: [{ id: 'o', name: 'Observado', values: points(1, 2) }] },
      thresholds: [{ value: 25, level: 'rojo' }],
      now: T0,
      bands: ['p10-p90'],
    },
    fakeLocale.t,
  ),
  fakeTokens(),
  fakeLocale,
)

describe('toEChartsOption', () => {
  const option = toEChartsOption(spec, 400) as Any

  it('un grid y un eje X por panel; solo el último muestra etiquetas', () => {
    expect(option.grid).toHaveLength(2)
    expect(option.xAxis.map((x: Any) => x.axisLabel.show)).toEqual([false, true])
    expect(option.axisPointer.link).toEqual([{ xAxisIndex: 'all' }])
  })

  it('el eje de precipitación va invertido y en su panel', () => {
    expect(option.yAxis[0]).toMatchObject({ inverse: true, gridIndex: 0 })
    expect(option.yAxis[1]).toMatchObject({ inverse: false, gridIndex: 1 })
  })

  it('la banda son dos series apiladas: inferior invisible y diferencia con relleno', () => {
    const band = option.series.filter((s: Any) => s.stack === 'discharge-eps-p10-p90__band')
    expect(band.map((s: Any) => s.id)).toEqual([
      'discharge-eps-p10-p90__low',
      'discharge-eps-p10-p90',
    ])
    expect(band[1].data[1]).toEqual([at(1).getTime(), 26 - 15])
    expect(band[1].areaStyle).toBeDefined()
  })

  it('el umbral es un markLine en el eje de caudal, con el color del nivel', () => {
    const marks = option.series.find((s: Any) => s.id === '__annotations-y-1').markLine.data
    expect(marks).toEqual([
      expect.objectContaining({
        yAxis: 25,
        lineStyle: expect.objectContaining({ color: '#strong-rojo' }),
      }),
    ])
  })

  it('"Ahora" aparece en los dos paneles, con la etiqueta solo en el primero', () => {
    const now = [0, 1].map(
      (p) => option.series.find((s: Any) => s.id === `__annotations-x-${p}`).markLine.data[0],
    )
    expect(now.map((m: Any) => m.xAxis)).toEqual([T0.getTime(), T0.getTime()])
    expect(now.map((m: Any) => m.label.show)).toEqual([true, false])
  })

  it('la leyenda incluye las bandas de percentiles (y la lluvia, con su nombre completo)', () => {
    expect(option.legend.data).toEqual([
      'Precipitación · Observado',
      'EPS p10–p90',
      'Observado',
      'EPS',
    ])
  })
})

describe('toChartJsConfigs', () => {
  const configs = toChartJsConfigs(spec) as unknown as [Any, Any]

  it('un lienzo por panel; solo el último muestra las etiquetas del eje X', () => {
    expect(configs).toHaveLength(2)
    expect(configs.map((c) => c.options.scales.x.ticks.display)).toEqual([false, true])
  })

  it('el eje de precipitación va invertido', () => {
    expect(configs[0].options.scales.precipitation.reverse).toBe(true)
    expect(configs[1].options.scales.discharge.reverse).toBe(false)
  })

  it('la banda son dos datasets: el superior rellena hasta el inferior', () => {
    const band = configs[1].data.datasets.filter((d: Any) =>
      d.gbId.startsWith('discharge-eps-p10-p90'),
    )
    expect(band.map((d: Any) => d.fill)).toEqual([false, '-1'])
  })

  it('el umbral y "Ahora" son anotaciones; la etiqueta de "Ahora" solo en el primer panel', () => {
    const annotations = configs.map((c) => c.options.plugins.annotation.annotations)
    expect(annotations[1].y0).toMatchObject({
      scaleID: 'discharge',
      value: 25,
      borderColor: '#strong-rojo',
    })
    expect(annotations.map((a) => a.x0.value)).toEqual([T0.getTime(), T0.getTime()])
    expect(annotations.map((a) => a.x0.label.display)).toEqual([true, false])
  })

  it('draws the label of a vertical line over the surface, so the line does not cross it', () => {
    const label = configs[0].options.plugins.annotation.annotations.x0.label
    expect(label.backgroundColor).toBe('#ffffff')
  })

  it('usa la leyenda HTML común (la nativa, desactivada)', () => {
    expect(configs.every((c) => c.options.plugins.legend.display === false)).toBe(true)
  })
})

describe('equivalencia entre motores', () => {
  it('los dos dibujan las mismas series de usuario en cada panel', () => {
    const echarts = (toEChartsOption(spec, 400) as Any).series.filter(
      (s: Any) => !s.id.startsWith('__') && !s.id.endsWith('__low'),
    )
    const chartjs = (toChartJsConfigs(spec) as Any[]).flatMap((c) =>
      c.data.datasets.filter((d: Any) => !d.gbId.endsWith('__low')),
    )
    expect(echarts).toHaveLength(spec.series.length)
    expect(chartjs).toHaveLength(spec.series.length)
  })
})

describe('utilidades de maquetación', () => {
  it('layoutPanels reparte el alto según las fracciones, con hueco entre paneles', () => {
    expect(layoutPanels([0.25, 0.75], 410, 10, 10)).toEqual([
      { top: 10, height: 100 },
      { top: 120, height: 300 },
    ])
  })

  it('niceRound redondea a la mitad del orden de magnitud', () => {
    expect(niceRound(212.7, 'up')).toBe(250)
    expect(niceRound(27, 'down')).toBe(25)
    expect(niceRound(0, 'up')).toBe(0)
  })

  it.each([
    [651.62, 'up', 0.3, 651.65],
    [651.31, 'down', 0.3, 651.3],
    [651.6, 'up', 0.3, 651.6],
    [212.7, 'up', 212.7, 250],
    [812.4, 'down', 15, 810],
    [5, 'up', 0, 5],
  ] as const)(
    'niceRound(%s, %s, rango %s) → %s: el paso sale del rango',
    (value, dir, span, expected) => {
      expect(niceRound(value, dir, span)).toBe(expected)
    },
  )

  it('ticksForHeight: una marca cada ~40 px, entre 2 y 6', () => {
    expect(ticksForHeight(60)).toBe(2)
    expect(ticksForHeight(160)).toBe(4)
    expect(ticksForHeight(900)).toBe(6)
  })

  it('niceTickCount elige un número de marcas con pasos redondos', () => {
    expect(niceTickCount(0, 250, 3)).toBe(2) // 125 no vale con 3 (83,33): 2 intervalos de 125
    expect(niceTickCount(0, 250, 5)).toBe(5) // 50
    expect(niceTickCount(0, 30, 6)).toBe(6) // 5
  })

  it('fittedAxisTitle: el título entero si cabe; si no, solo la unidad; si tampoco, ninguno', () => {
    const axis = { title: 'Precipitación (mm/h)', unit: 'mm/h' }
    expect(fittedAxisTitle(axis, 200)).toBe('Precipitación (mm/h)')
    expect(fittedAxisTitle(axis, 80)).toBe('mm/h')
    expect(fittedAxisTitle(axis, 20)).toBeUndefined()
    expect(fittedAxisTitle({ title: 'Precipitación' }, 80)).toBeUndefined()
  })

  it('axisTitleFits oculta los títulos que no caben enteros en el panel', () => {
    expect(axisTitleFits('Precipitación (mm)', 80)).toBe(false)
    expect(axisTitleFits('Precipitación (mm)', 200)).toBe(true)
    expect(axisTitleFits(undefined, 200)).toBe(false)
  })

  it('alignedTimeTicks pone las marcas a medianoche en rangos de varios días', () => {
    const ticks = alignedTimeTicks(at(-50).getTime(), at(70).getTime())
    expect(ticks.every((t) => new Date(t).getHours() === 0)).toBe(true)
    expect(ticks).toContain(T0.getTime())
  })
})

describe('trazos de línea en los dos motores', () => {
  /** Una serie por trazo, para comparar la traducción de cada motor. */
  const styles = ['solid', 'dashed', 'dotted', 'dashdot'] as const
  const lines = resolveSpec(
    {
      series: styles.map((lineStyle) => ({
        id: lineStyle,
        name: lineStyle,
        type: 'line' as const,
        data: points(1, 2),
        lineStyle,
        lineWidth: 3,
      })),
    },
    fakeTokens(),
    fakeLocale,
  )

  it('ECharts: tipos con nombre y el punto y raya como patrón; el grosor, tal cual', () => {
    const series = (toEChartsOption(lines, 400) as Any).series
    expect(series.map((s: Any) => s.lineStyle.type)).toEqual([
      'solid',
      'dashed',
      'dotted',
      [8, 3, 2, 3],
    ])
    expect(series.every((s: Any) => s.lineStyle.width === 3)).toBe(true)
  })

  it('Chart.js: borderDash distinto para cada trazo', () => {
    const datasets = (toChartJsConfigs(lines)[0] as Any).data.datasets
    const dashes = datasets.map((d: Any) => JSON.stringify(d.borderDash))
    expect(dashes).toEqual(['[]', '[6,4]', '[2,3]', '[8,3,2,3]'])
    expect(new Set(dashes).size).toBe(4)
  })
})

describe('legendSample', () => {
  const series = [
    { name: 'EPS', type: 'bar', legend: true },
    { name: 'Observado', type: 'line', legend: true },
    { name: 'EPS', type: 'line', legend: true },
  ]

  it('la muestra de un nombre con línea es la línea (para ver su trazo)', () => {
    expect(legendSample(series, series[0]!)).toBe(series[2])
  })

  it('sin línea con ese nombre, la propia serie', () => {
    const bars = [{ name: 'Lluvia', type: 'bar', legend: true }]
    expect(legendSample(bars, bars[0]!)).toBe(bars[0])
  })
})

describe('legendGroups', () => {
  it('una entrada por nombre: sin grupo primero y después cada grupo por orden de aparición', () => {
    const series = [
      { name: 'Lluvia A', type: 'bar', legend: true, legendGroup: 'Precipitación' },
      { name: 'EPS p10–p90', type: 'range', legend: true },
      { name: 'Caudal', type: 'line', legend: true },
      { name: 'Caudal', type: 'line', legend: true },
      { name: 'Oculta', type: 'line', legend: false },
      { name: 'Lluvia B', type: 'bar', legend: true, legendGroup: 'Precipitación' },
    ]
    expect(
      legendGroups(series).map(({ group, entries }) => [group, entries.map((e) => e.name)]),
    ).toEqual([
      // Las bandas, al final de su línea aunque se dibujen antes.
      [undefined, ['Caudal', 'EPS p10–p90']],
      ['Precipitación', ['Lluvia A', 'Lluvia B']],
    ])
  })
})

describe('degradado de un área en los dos motores', () => {
  const gradientSpec = resolveSpec(
    {
      series: [
        {
          id: 'p',
          name: 'Previsión',
          type: 'area',
          data: points(1, 3),
          color: '#ff0000',
          gradient: { from: 0.6, to: 0.1 },
        },
      ],
    },
    fakeTokens(),
    fakeLocale,
  )

  it('ECharts: LinearGradient vertical de la opacidad from a to', () => {
    const area = (toEChartsOption(gradientSpec, 400) as Any).series[0].areaStyle
    expect(area.color).toMatchObject({ type: 'linear', x: 0, y: 0, x2: 0, y2: 1 })
    expect(area.color.colorStops).toEqual([
      { offset: 0, color: 'rgba(255, 0, 0, 0.6)' },
      { offset: 1, color: 'rgba(255, 0, 0, 0.1)' },
    ])
  })

  it('Chart.js: degradado de canvas sobre el área del gráfico (color liso antes de conocerla)', () => {
    const background = (toChartJsConfigs(gradientSpec)[0] as Any).data.datasets[0].backgroundColor
    expect(typeof background).toBe('function')
    expect(background({ chart: { ctx: {} } })).toBe('rgba(255, 0, 0, 0.6)')
    const stops: [number, string][] = []
    const ctx = {
      createLinearGradient: () => ({
        addColorStop: (offset: number, color: string) => stops.push([offset, color]),
      }),
    }
    background({ chart: { ctx, chartArea: { top: 10, bottom: 200 } } })
    expect(stops).toEqual([
      [0, 'rgba(255, 0, 0, 0.6)'],
      [1, 'rgba(255, 0, 0, 0.1)'],
    ])
  })
})

describe('columnas (columns) en los dos motores: dibujan drawPoints sin escalón', () => {
  const columnsSpec = resolveSpec(
    { series: [{ id: 'p', name: 'Lluvia', type: 'area', data: points(1, 2, 3), columns: true }] },
    fakeTokens(),
    fakeLocale,
  )
  const drawn = columnsSpec.series[0]!.drawPoints!

  it('ECharts: los puntos de dibujo, sin escalón ni muestreo LTTB (se comería los laterales)', () => {
    const series = (toEChartsOption(columnsSpec, 400) as Any).series[0]
    expect(series.data).toEqual(drawn)
    expect(series.step).toBeUndefined()
    expect(series.sampling).toBeUndefined()
  })

  it('Chart.js: los puntos de dibujo y sin stepped', () => {
    const dataset = (toChartJsConfigs(columnsSpec)[0] as Any).data.datasets[0]
    expect(dataset.data).toHaveLength(drawn.length)
    expect(dataset.stepped).toBe(false)
  })
})

describe('paso fijo de un eje Y (step) en los dos motores', () => {
  const stepped = resolveSpec(
    {
      series: [{ id: 't', name: 'T', type: 'line', data: points(3, 27), yAxis: 'temperature' }],
      yAxes: [{ id: 'temperature', min: 0, max: 40, step: 10 }],
    },
    fakeTokens(),
    fakeLocale,
  )

  it('ECharts: interval con el paso', () => {
    expect((toEChartsOption(stepped, 400) as Any).yAxis[0]).toMatchObject({
      min: 0,
      max: 40,
      interval: 10,
    })
  })

  it('Chart.js: stepSize con el paso y sin límite de marcas', () => {
    const scale = (toChartJsConfigs(stepped, [400])[0] as Any).options.scales.temperature
    expect(scale.ticks).toMatchObject({ stepSize: 10, maxTicksLimit: undefined })
  })
})

describe('log scale on a numeric X axis in both engines', () => {
  const logX = resolveSpec(
    {
      xAxis: { type: 'value', scale: 'log' },
      series: [
        {
          id: 'h',
          name: 'H',
          type: 'line',
          data: [
            [0, 0.1],
            [2, 1],
            [200, 3],
          ],
        },
      ],
    },
    fakeTokens(),
    fakeLocale,
  )

  it('leaves the values ≤ 0 out of the range', () => {
    expect(logX.xAxis).toMatchObject({ scale: 'log', min: 2, max: 200 })
  })

  it('ECharts: a log axis', () => {
    expect((toEChartsOption(logX, 400) as Any).xAxis[0]).toMatchObject({ type: 'log', min: 2 })
  })

  it('Chart.js: a logarithmic scale', () => {
    expect((toChartJsConfigs(logX, [400])[0] as Any).options.scales.x.type).toBe('logarithmic')
  })

  it('stays linear by default and on other axis types', () => {
    const linear = resolveSpec(
      { xAxis: { type: 'value' }, series: [{ id: 'h', name: 'H', type: 'line', data: [[1, 1]] }] },
      fakeTokens(),
      fakeLocale,
    )
    expect(linear.xAxis.scale).toBe('linear')
    expect((toChartJsConfigs(linear, [400])[0] as Any).options.scales.x.type).toBe('linear')
    expect((toEChartsOption(linear, 400) as Any).xAxis[0].type).toBe('value')
    expect(
      resolveSpec({ xAxis: { scale: 'log' }, series: [] }, fakeTokens(), fakeLocale).xAxis.scale,
    ).toBe('linear')
  })
})

describe('eje X de categorías en Chart.js', () => {
  const months = resolveSpec(
    {
      xAxis: { type: 'category' },
      series: [
        {
          id: 'p',
          name: 'P',
          type: 'bar',
          data: [
            ['ene', 40],
            ['feb', 30],
          ],
        },
        { id: 't', name: 'T', type: 'line', data: [['ene', 8]] },
      ],
    },
    fakeTokens(),
    fakeLocale,
  )
  const config = toChartJsConfigs(months)[0] as Any

  it('pone las categorías en data.labels, en su orden', () => {
    expect(config.data.labels).toEqual(['ene', 'feb'])
  })

  it('nombra las marcas por su categoría y deja medio hueco a cada lado', () => {
    const x = config.options.scales.x
    expect(x.offset).toBe(true)
    expect(x.ticks.callback(1)).toBe('feb')
  })

  it('no toca los ejes de tiempo', () => {
    expect((toChartJsConfigs(spec)[0] as Any).data.labels).toBeUndefined()
  })
})
