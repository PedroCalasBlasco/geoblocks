import type { AlertLevel } from '@/core/types/theme'
import type { CalendarAggregate } from '@/charts/core/calendarClasses'
import type {
  ChartCalendarOrient,
  ChartEmits,
  ChartProps,
  ChartSeries,
  ChartToolbarConfig,
  ChartYAxis,
} from './chart'
import type { HydroPoint } from './HydrographProps'

export type { CalendarAggregate }

/**
 * Una clase del calendario: los días con valor desde `from` hasta el `from`
 * de la siguiente.
 *
 * @example
 * ```ts
 * { from: 0, level: 'normal' }
 * { from: 120, level: 'amarillo', name: 'Aviso (Q ≥ 120 m³/s)' }
 * { from: 10, name: 'Lluvia fuerte', color: '#1d4ed8' }
 * ```
 */
export interface CalendarClass {
  /** Límite inferior. La primera clase recoge también lo que quede por debajo. */
  from: number
  /**
   * Nivel de aviso: pone el nombre del nivel ("Amarillo") y su color
   * (`--gb-alert-<nivel>`) si no llegan `name` o `color`.
   */
  level?: AlertLevel
  /** Nombre en la leyenda, el tooltip, la tabla y el CSV. Por defecto, el tramo ("5 – 10 mm") o el del nivel. */
  name?: string
  /** Color CSS. Por defecto, el del nivel o un paso de la paleta secuencial. */
  color?: string
}

/**
 * Props de `GBCalendarChart`.
 *
 * @example
 * ```vue
 * <GBCalendarChart :values="lluviaDiaria" />
 * <GBCalendarChart :values="lluvia10min" :thresholds="[1, 10, 30]" :start-month="10" />
 * <GBCalendarChart
 *   :values="caudal"
 *   aggregate="max"
 *   unit="m³/s"
 *   :classes="[{ from: 0, level: 'normal' }, { from: 120, level: 'amarillo' }]"
 * />
 * ```
 */
export interface CalendarChartProps extends Pick<
  ChartProps,
  | 'chartLibrary'
  | 'fileName'
  | 'patterns'
  | 'description'
  | 'dataTable'
  | 'syncGroup'
  | 'animation'
  | 'loading'
  | 'emptyText'
  | 'error'
  | 'theme'
  | 'ariaLabel'
  | 'nativeOptions'
> {
  /**
   * Puntos `[instante, valor]`. Si hay varios en un día (datos horarios,
   * diezminutales...), se juntan con `aggregate`; `null` no cuenta.
   */
  values?: HydroPoint[]
  /**
   * Cómo se juntan los valores de un día: suma (lluvia), media (caudal,
   * temperatura), máximo o mínimo.
   * @default 'sum'
   */
  aggregate?: CalendarAggregate
  /**
   * Umbrales entre clases, de menor a mayor: con `[1, 10]`, "Menos de 1",
   * "1 – 10" y "10 o más". Por defecto, umbrales redondos a partir de los
   * datos (`calendarThresholds`). Con `classes`, no se usa.
   */
  thresholds?: number[]
  /**
   * Las clases, con su nombre y color (p. ej. niveles de aviso). Mandan
   * sobre `thresholds`.
   */
  classes?: CalendarClass[]
  /** Unidad de los valores: en los nombres de las clases, el tooltip y la tabla. */
  unit?: ChartYAxis['unit']
  /** Mes con el que empieza cada fila (1 = enero; 10, año hidrológico). @default 1 */
  startMonth?: number
  /** Primer día de la semana (0 = domingo, 1 = lunes). Por defecto, el del idioma. */
  firstDay?: 0 | 1
  /**
   * Un año por fila (`'horizontal'`) o por columna (`'vertical'`);
   * `'auto'` elige la que deja las casillas más grandes.
   * @default 'auto'
   */
  orient?: ChartCalendarOrient
  /** Tooltip, como en `GBChart`. @default true */
  tooltip?: ChartProps['tooltip']
  /** Leyenda, como en `GBChart`. @default 'bottom' */
  legend?: ChartProps['legend']
  /** Barra de herramientas, como en `GBChart`. */
  toolbar?: boolean | ChartToolbarConfig
  /** Alto total (px, o CSS si es string). @default 320 */
  height?: number | string
  /**
   * Retoques de las series generadas, por id: `'class-<i>'`, una por clase
   * desde la 0 (p. ej. otra trama).
   */
  seriesOverrides?: Record<string, Partial<Omit<ChartSeries, 'id' | 'data'>>>
  /** Retoques del eje generado: `'value'` (nombre y formato de los valores). */
  yAxisOverrides?: Record<string, Partial<Omit<ChartYAxis, 'id'>>>
}

/** Eventos de `GBCalendarChart`: los de `GBChart` (en `x`, el día). */
export type CalendarChartEmits = ChartEmits
