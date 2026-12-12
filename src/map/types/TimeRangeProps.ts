import type { TimeControlsPosition, TimeControlsTheme } from './TimelineProps'
import type { DateFormat } from '@/core/utils/format'

/**
 * Props de `GBMapTimeRangeControls`.
 *
 * Hermano de {@link TimelineProps} (usado por `GBMapTimeControls`): en vez de
 * seleccionar un único instante, selecciona un **rango** `[inicio, fin]`
 * dentro de la misma `timeline`. Comparte la misma filosofía — componente
 * controlado y agnóstico de cualquier fuente de datos o store — y el mismo
 * conjunto de props de apariencia (`position`, `theme`, `accentColor`, `width`),
 * más el color de la barra (`trackColor`) y los formatos de fecha y hora.
 * A diferencia de `GBMapTimeControls`, no tiene reproducción automática.
 *
 * @example
 * ```vue
 * <GBMapTimeRangeControls v-model:current-range="range" :timeline="timeline"
 *   track-color="#334155" :date-format="{ pattern: 'EEE d MMM' }" :time-format="false" />
 * ```
 */
export interface TimeRangeProps {
  /** Instantes de tiempo disponibles, ordenados cronológicamente. */
  timeline: Date[]
  /** Índices `[inicio, fin]` (dentro de `timeline`) del rango seleccionado. */
  currentRange: [number, number]
  /** Lado del contenedor donde se ancla el widget. @default 'bottom' */
  position?: TimeControlsPosition
  /**
   * Tema visual. Si se omite, hereda el de `provideTheme` y, si no hay
   * ninguno, `'dark'`.
   */
  theme?: TimeControlsTheme
  /**
   * Color de acento para el rango actual (CSS válido: hex, rgb, hsl...).
   * Igual que en `GBMapTimeControls`: pensado para recibir el resultado de
   * una escala de color propia del proyecto consumidor. Si se omite, usa el
   * color primario del tema.
   */
  accentColor?: string
  /**
   * Color de la barra de fondo, la parte fuera del rango (CSS válido: hex,
   * rgb, hsl...). Si se omite, el color de borde del tema.
   */
  trackColor?: string
  /**
   * Formato de la fecha de inicio y de fin: un preset (`'date'`,
   * `'dateMedium'`...), opciones de `Intl.DateTimeFormat` o un patrón de
   * date-fns (`{ pattern: 'EEE d MMM' }`). Siempre en el idioma activo.
   * @default 'dateMedium'
   */
  dateFormat?: DateFormat
  /**
   * Formato de la hora, junto a cada fecha, con las mismas opciones que
   * `dateFormat`. `false` la oculta (p. ej. en una línea de tiempo diaria).
   * @default 'time'
   */
  timeFormat?: DateFormat | false
  /**
   * Formato de las etiquetas bajo la barra: el primer y el último instante de
   * `timeline`, con las mismas opciones que `dateFormat`.
   * @default 'datetimeShort'
   */
  limitsFormat?: DateFormat
  /**
   * Ancho del widget. Un `number` se interpreta en píxeles; un `string` se
   * usa tal cual (admite cualquier unidad CSS válida: `'90%'`, `'40rem'`...).
   * Si se omite, usa el ancho responsive por defecto según `position`.
   */
  width?: string | number
}

/**
 * Contrato de eventos de `GBMapTimeRangeControls`, útil para tipar listeners
 * externos sin duplicar las firmas declaradas en el propio componente.
 */
export interface TimeRangeEmits {
  /** Nuevo rango `[inicio, fin]` propuesto (arrastre de un manejador o paso manual). */
  'update:currentRange': [range: [number, number]]
  /** Se emite cuando el par de instantes resuelto (`timeline[inicio]`/`timeline[fin]`) cambia. */
  'range-changed': [range: { start: Date; end: Date }]
}
