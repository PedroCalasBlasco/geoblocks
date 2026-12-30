import type { AlertLevel } from '@/core/types/theme'
import type { DateFormat, MeasureUnit } from '@/core/utils/format'
import type { IconValue } from '@/core/types/icon'

/**
 * Motor que dibuja la gráfica. Los props son los mismos para los dos: se
 * cambia de motor sin tocar nada más (como `mapLibrary` en `GBMap`).
 *
 * - `'echarts'` (Apache-2.0, por defecto).
 * - `'chartjs'` (MIT).
 *
 * Todos son `peerDependencies` opcionales: instala solo el que uses.
 */
export type ChartLibrary = 'echarts' | 'chartjs'

/** Valor del eje X: fecha (eje temporal), número o categoría. */
export type ChartX = Date | number | string

/** Punto `[x, y]`. `y: null` deja un hueco en la línea. */
export type ChartPoint = [x: ChartX, y: number | null]

/** Punto de una banda (`type: 'range'`): `[x, inferior, superior]`. */
export type ChartRangePoint = [x: ChartX, low: number | null, high: number | null]

/**
 * Trazo de una línea: continua, discontinua (rayas), de puntos o de punto y
 * raya (`'dashdot'`, p. ej. para una tercera previsión).
 */
/** Degradado del relleno de un área (`gradient` de una serie). */
export interface ChartGradient {
  /** Opacidad junto a la línea. @default la de la serie (`opacity`) o 0,5 */
  from?: number
  /** Opacidad en la base del área. @default 0.05 */
  to?: number
}

export type ChartLineStyle = 'solid' | 'dashed' | 'dotted' | 'dashdot'

/** Eje Y. Una gráfica admite de 1 a 4. */
export interface ChartYAxis {
  id: string
  /** Título del eje. */
  label?: string
  /** Unidad: formatea los valores del eje y del tooltip con `formatUnit` (p. ej. `'m³/s'`). */
  unit?: MeasureUnit | (string & {})
  /**
   * Lado del panel. Por defecto se alternan: 1.º izquierda, 2.º derecha, 3.º
   * izquierda (desplazado hacia fuera) y 4.º derecha (desplazado).
   */
  position?: 'left' | 'right'
  /** Id del panel donde se dibuja. Por defecto, el primero. */
  panel?: string
  min?: number
  max?: number
  /**
   * Distancia entre marcas del eje, en sus unidades (p. ej. 10). Por
   * defecto, la elige el motor. Con `min` y `max` múltiplos de él, dos ejes
   * con pasos proporcionales alinean sus marcas (como el climograma de Gaussen).
   */
  step?: number
  /** Eje invertido: el 0 arriba y los valores crecen hacia abajo (p. ej. precipitación). */
  inverse?: boolean
  /** @default 'linear' */
  scale?: 'linear' | 'log'
  /** Incluir siempre el 0 en el rango. @default true */
  beginAtZero?: boolean
  /** Decimales de las etiquetas del eje. Por defecto, los de la unidad. */
  decimals?: number
  /** Líneas de rejilla de este eje. @default solo el primer eje de cada panel */
  grid?: boolean
}

/** Panel de una gráfica. Varios paneles se apilan en vertical con el eje X compartido. */
export interface ChartPanel {
  id: string
  /** Alto relativo respecto al resto de paneles. @default 1 */
  weight?: number
}

export type ChartSeriesType = 'line' | 'bar' | 'area' | 'range' | 'scatter'

/** Serie de datos. */
export interface ChartSeries {
  id: string
  name: string
  /** `'range'` dibuja una banda entre `low` y `high` (p. ej. percentiles de una previsión). */
  type: ChartSeriesType
  /** `ChartPoint[]`, o `ChartRangePoint[]` si `type: 'range'`. */
  data: ChartPoint[] | ChartRangePoint[]
  /** Id del eje Y. Por defecto, el primero. */
  yAxis?: string
  /**
   * Color CSS, o `'var(--gb-data-cat-N)'` para fijar un color de la paleta
   * del tema (se resuelve al color real en claro u oscuro), o
   * `'var(--gb-color-text-muted)'` para el gris de contexto. Por defecto, la
   * paleta categórica en orden.
   */
  color?: string
  /** @default 'solid' */
  lineStyle?: ChartLineStyle
  /** Grosor de línea en px. @default 2 */
  lineWidth?: number
  /** Línea escalonada. @default false */
  step?: false | 'start' | 'middle' | 'end'
  /** Marcar cada punto. @default false (true en scatter) */
  showPoints?: boolean
  /** Opacidad del relleno de `area`, `range` y `bar`. */
  opacity?: number
  /**
   * Relleno de un `area` en degradado vertical: de la opacidad `from` junto
   * a la línea a la opacidad `to` en la base (p. ej. una previsión de
   * lluvia que se desvanece). `true` usa los valores por defecto. Con
   * `patterns`, manda la trama.
   * @default false
   */
  gradient?: boolean | ChartGradient
  /**
   * Dibuja un `area` en columnas separadas, como un hietograma: cada valor
   * ocupa el intervalo que termina en su instante (desde el punto anterior;
   * el primero, con el intervalo típico de la serie), con un hueco entre
   * columnas. Solo cambia el dibujo: el tooltip, la leyenda, la tabla y el
   * CSV siguen con los puntos reales. `gap` es la fracción del intervalo que
   * queda libre (0–0,9; por defecto 0,15); `width`, un ancho fijo en unidades
   * del eje X (ms en un eje de tiempo) en vez de la distancia entre puntos.
   * En ejes de categorías no se aplica.
   * @default false
   */
  columns?: boolean | { gap?: number; width?: number }
  /** Apilar las barras/áreas con el mismo `stack`. */
  stack?: string
  /** Mostrar en la leyenda. @default true */
  legend?: boolean
  /**
   * Grupo de la leyenda: las series de un grupo van en su propia línea (o
   * bloque, con la leyenda a un lado), encabezada por el nombre del grupo.
   * Las series sin grupo van primero, sin título.
   * @example 'Precipitación'
   */
  legendGroup?: string
  /** Texto en la leyenda, si debe ser más corto que `name` (p. ej. dentro de su grupo). Por defecto, `name`. */
  legendLabel?: string
  /** Mostrar en el tooltip. @default true */
  tooltip?: boolean
  /**
   * Texto extra de cada punto, en el orden de `data`, que el tooltip añade
   * tras su valor (p. ej. el desvío de un aforo respecto a la curva:
   * "+4,2 %"). `null` en los puntos sin nota.
   */
  notes?: (string | null)[]
}

interface AnnotationStyle {
  label?: string
  /** Color CSS. En las anotaciones Y, por defecto el del `level` (o el color de texto atenuado). */
  color?: string
  /** @default 'dashed' */
  lineStyle?: ChartLineStyle
}

/** Anotación vertical: una línea en un instante (p. ej. t0) o un intervalo sombreado. */
export type ChartXAnnotation =
  | (AnnotationStyle & { type?: 'line'; value: ChartX })
  | (AnnotationStyle & { type: 'range'; from: ChartX; to: ChartX })

/** Anotación horizontal: un umbral o una franja de valores, sobre un eje Y. */
export type ChartYAnnotation =
  | (AnnotationStyle & {
      type?: 'line'
      /** Eje Y. Por defecto, el primero. */
      yAxis?: string
      value: number
      /** Nivel de aviso: colorea la anotación con los tokens `--gb-alert-<nivel>`. */
      level?: AlertLevel | (string & {})
    })
  | (AnnotationStyle & {
      type: 'range'
      yAxis?: string
      from: number
      to: number
      level?: AlertLevel | (string & {})
    })

export interface ChartAnnotations {
  x?: ChartXAnnotation[]
  y?: ChartYAnnotation[]
}

export interface ChartXAxisConfig {
  /** @default 'time' */
  type?: 'time' | 'category' | 'value'
  label?: string
  min?: ChartX
  max?: ChartX
  /**
   * Unidad de un eje numérico (`type: 'value'`): formatea sus marcas, el
   * tooltip y la tabla con `formatUnit` (p. ej. `'%'` → "50 %") y va en la
   * cabecera del CSV. En los demás ejes no se aplica.
   */
  unit?: MeasureUnit | (string & {})
  /**
   * Escala de un eje numérico (`type: 'value'`): `'log'` para datos de
   * varios órdenes de magnitud (p. ej. caudales). En ella, los valores ≤ 0 no
   * cuentan para el rango y el proyecto debe dejarlos fuera de los datos.
   * @default 'linear'
   */
  scale?: 'linear' | 'log'
  /** Formato de las fechas del eje temporal. @default 'datetimeShort' */
  format?: DateFormat
  /**
   * Formato de la fecha en el tooltip, la descripción accesible y los
   * anuncios del teclado (p. ej. `{ year: 'numeric' }` en una serie anual).
   * @default 'datetime'
   */
  tooltipFormat?: DateFormat
}

export interface ChartTooltipConfig {
  /** `'shared'`: todas las series en el instante bajo el cursor; `'item'`: solo el punto señalado. @default 'shared' */
  mode?: 'shared' | 'item'
  /**
   * Qué muestra: `'values'`, la fecha y el valor de cada serie; `'time'`,
   * solo la fecha (p. ej. con los valores en la leyenda, `legendValues`).
   * @default 'values'
   */
  content?: 'values' | 'time'
}

/** Lado de la gráfica donde va la leyenda. */
export type ChartLegendPosition = 'top' | 'bottom' | 'left' | 'right'

export interface ChartLegendConfig {
  /** @default 'top' */
  position?: ChartLegendPosition
}

/** Acciones de la barra de herramientas de la gráfica. */
export interface ChartToolbarConfig {
  /** Descargar la gráfica como imagen PNG. @default true */
  png?: boolean
  /** Descargar la gráfica como SVG (vectorial en ECharts; ver ADR 0001). @default true */
  svg?: boolean
  /** Descargar los datos en CSV. @default true */
  csv?: boolean
  /** Botón "Restablecer zoom" (solo si hay `zoom`). @default true */
  resetZoom?: boolean
  /** Botón de pantalla completa (si el navegador lo permite). @default true */
  fullscreen?: boolean
  /** @deprecated Usa `png`. Se mantiene por compatibilidad: `download: false` oculta el PNG. */
  download?: boolean
  /**
   * Agrupa las descargas (PNG, SVG, CSV) en un menú "Descargar". Con
   * `false`, un botón por formato.
   * @default true
   */
  downloadMenu?: boolean
  /**
   * Elementos propios del proyecto (botones, selectores, menús, textos), a
   * la izquierda de los de la librería. Son controlados: la barra emite
   * `toolbar-action` y `toolbar-change`, y el proyecto actualiza los items.
   */
  items?: ChartToolbarItem[]
}

/** Datos comunes de los elementos de la barra que se pueden pulsar. */
interface ChartToolbarControl {
  /** Identificador único en la barra: vuelve en los eventos. */
  id: string
  /** Texto, o nombre accesible y tooltip si lleva `icon`. */
  label: string
  /** Icono: trazado SVG (`@mdi/js`), componente o nombre (ver `IconValue`). Con él, el botón es solo icono. */
  icon?: IconValue
  disabled?: boolean
  /** Por qué está deshabilitado (tooltip). */
  disabledReason?: string
}

/** Botón: emite `toolbar-action` con su `id`. Con `pressed`, es un interruptor. */
export interface ChartToolbarButton extends ChartToolbarControl {
  type: 'button'
  pressed?: boolean
}

/** Opción de un `ChartToolbarSelect`. */
export interface ChartToolbarOption {
  value: string
  label: string
  disabled?: boolean
}

/**
 * Selector: menú de casillas (`multiple`) o de radios. Emite
 * `toolbar-change` con el valor nuevo.
 */
export interface ChartToolbarSelect extends ChartToolbarControl {
  type: 'select'
  options: ChartToolbarOption[]
  /** Valor elegido: un array con `multiple`. */
  value: string | string[]
  multiple?: boolean
  /** Con `multiple`, una opción "Todas" que marca o desmarca todas. */
  selectAll?: boolean
  /** Muestra en el botón cuántas opciones hay marcadas (o la elegida, sin `multiple`). */
  showCount?: boolean
}

/** Opción de un `ChartToolbarMenu`. */
export interface ChartToolbarMenuItem {
  id: string
  label: string
  icon?: IconValue
  description?: string
  /** Si se pasa, la opción es una casilla marcada o no (p. ej. "Percentiles de caudal"). */
  pressed?: boolean
  disabled?: boolean
}

/** Menú de acciones: emite `toolbar-action` con su `id` y el `itemId` elegido. */
export interface ChartToolbarMenu extends ChartToolbarControl {
  type: 'menu'
  items: ChartToolbarMenuItem[]
}

/** Etiqueta informativa (p. ej. la fecha de la simulación que se muestra). */
export interface ChartToolbarChip {
  type: 'chip'
  id: string
  label: string
  /**
   * `primary` destaca la etiqueta con el color principal.
   * @default 'neutral'
   */
  tone?: 'neutral' | 'primary'
}

/** Datos destacados: pares etiqueta/valor, formateados con el idioma activo. */
export interface ChartToolbarInfo {
  type: 'info'
  id: string
  /** Título del grupo (p. ej. "Avenida"). */
  label?: string
  values: { label: string; value: number | null; unit?: string }[]
}

/** Elemento propio de la barra de herramientas. */
export type ChartToolbarItem =
  ChartToolbarButton | ChartToolbarSelect | ChartToolbarMenu | ChartToolbarChip | ChartToolbarInfo

/** Evento `toolbar-action`: botón pulsado u opción de menú elegida. */
export interface ChartToolbarActionEvent {
  /** `id` del elemento de la barra. */
  id: string
  /** En un menú, `id` de la opción elegida. */
  itemId?: string
}

/** Evento `toolbar-change`: valor nuevo de un selector. */
export interface ChartToolbarChangeEvent {
  id: string
  value: string | string[]
}

/** Formato de `exportImage()`. */
export type ChartImageFormat = 'png' | 'svg'

/** Opciones de `exportData()`. */
export interface ChartCsvOptions {
  /** Separador de columnas. @default `';'` si el idioma usa coma decimal (español); si no, `','` */
  separator?: string
  /** Separador decimal. @default el del idioma activo (`','` en español) */
  decimalSeparator?: '.' | ','
}

/**
 * Métodos que `GBChart` y `GBHydrographChart` exponen (con `ref`), para
 * usarlos desde fuera, p. ej. con botones propios en vez de la barra de herramientas.
 *
 * @example
 * ```ts
 * const chart = ref<ChartExposed>()
 * const png = await chart.value!.exportImage()          // data URL
 * const csv = chart.value!.exportData()                  // texto CSV
 * ```
 */
export interface ChartExposed {
  /** La gráfica (con su leyenda) como data URL: PNG por defecto, o SVG. */
  exportImage: (format?: ChartImageFormat) => Promise<string>
  /** Todos los datos en CSV (una columna por serie), con los separadores del idioma. */
  exportData: (options?: ChartCsvOptions) => string
  /** Descarga la imagen o el CSV como archivo (`fileName` + extensión). */
  download: (format: ChartImageFormat | 'csv') => Promise<void>
  /** Entra o sale de pantalla completa. */
  toggleFullscreen: () => Promise<void>
  /** Vuelve al rango X completo tras un zoom. */
  resetZoom: () => void
  /** Objeto(s) nativo(s) del motor (instancia de ECharts o de Chart.js). */
  getInstance: () => unknown
  /** Vuelve a leer los colores del tema, si cambió por una vía distinta de `provideTheme`. */
  refresh: () => void
}

/** Un valor en el centro de una gráfica polar (`polar.center`), p. ej. las calmas de una rosa de vientos. */
export interface ChartPolarCenter {
  /** Qué es (p. ej. "Calmas"). */
  label: string
  /** El valor, en las unidades del primer eje Y. */
  value: number
}

/** Coordenadas polares (`polar` de `GBChart`), p. ej. para una rosa de vientos. */
export interface ChartPolarConfig {
  /**
   * Texto en el centro. Deja un hueco para él; cada `\n` empieza una línea.
   * Solo se dibuja: para un dato que deba salir también en la tabla, el CSV
   * y la descripción, usa `center`.
   * @example 'Calmas\n4 %'
   */
  centerLabel?: string
  /**
   * Un valor en el centro (p. ej. las calmas de una rosa de vientos): se
   * escribe en el hueco con el formato del primer eje Y ("Calmas", "4 %"),
   * salvo que haya `centerLabel`, y sale en la tabla de datos, el CSV y la descripción.
   * @example { label: 'Calmas', value: 4 }
   */
  center?: ChartPolarCenter
  /**
   * Hueco central, en fracción del radio (de 0 a 0,5).
   * @default 0.26 con `centerLabel` o `center`; si no, 0
   */
  hole?: number
}

/** Orientación de un calendario (`calendar.orient` de `GBChart`). */
export type ChartCalendarOrient = 'auto' | 'horizontal' | 'vertical'

/** Calendario de calor (`calendar` de `GBChart`), p. ej. la lluvia de cada día del año. */
export interface ChartCalendarConfig {
  /**
   * Mes (1–12) con el que empieza cada año del calendario: 1 para años
   * naturales, 10 para años hidrológicos (octubre a septiembre).
   * @default 1
   */
  startMonth?: number
  /**
   * Primer día de la semana: 0 domingo, 1 lunes.
   * @default el del idioma (lunes en `es` y `en`, domingo en `en-US`)
   */
  firstDay?: 0 | 1
  /**
   * `'horizontal'`: cada año en una fila, con las semanas en columnas y los
   * días de la semana en vertical. `'vertical'`: cada año en una columna,
   * con las semanas hacia abajo (para pantallas estrechas). `'auto'` elige
   * la que deja las casillas más grandes.
   * @default 'auto'
   */
  orient?: ChartCalendarOrient
}

export interface ChartZoomConfig {
  /** Barra de zoom bajo la gráfica, además de la rueda / el arrastre. @default true */
  slider?: boolean
}

/** Props de `GBChart`. */
export interface ChartProps {
  /** Motor de gráficas. @default 'echarts' */
  chartLibrary?: ChartLibrary
  series: ChartSeries[]
  /** Eje X. @default { type: 'time' } */
  xAxis?: ChartXAxisConfig
  /** De 1 a 4 ejes Y. Sin indicar, uno automático. */
  yAxes?: ChartYAxis[]
  /**
   * Coordenadas polares: las categorías del eje X se reparten alrededor del
   * círculo (la primera arriba y en el sentido de las agujas del reloj, como
   * los rumbos) y el primer eje Y es el radio. Las series son barras (las que
   * comparten `stack`, apiladas); un solo panel, sin zoom ni anotaciones.
   * `true` usa los valores por defecto.
   * @default false
   */
  polar?: boolean | ChartPolarConfig
  /**
   * Calendario de calor: cada punto es un día (X temporal) y su casilla toma
   * el color de su serie; para colorear por tramos de valor, una serie por
   * tramo (como hace `GBCalendarChart`). Un año por fila, con las semanas en
   * columnas; un solo panel, sin zoom ni anotaciones, y el tooltip, de cada
   * casilla. No se combina con `polar` (si llegan los dos, manda `polar`).
   * `true` usa los valores por defecto.
   * @default false
   */
  calendar?: boolean | ChartCalendarConfig
  /** Paneles apilados con el eje X compartido. Sin indicar, uno. */
  panels?: ChartPanel[]
  /** Umbrales (Y) e instantes o intervalos (X) marcados sobre la gráfica. */
  annotations?: ChartAnnotations
  /**
   * Atajo para marcar el instante actual (t0) con una línea vertical
   * "Ahora": `true` usa la hora actual. @default false
   */
  now?: Date | boolean
  /**
   * Instante seleccionado (p. ej. el de `GBMapTimeControls`): se marca con
   * una línea vertical. Con `v-model:current-time`, un clic en la gráfica lo
   * cambia. Solo en ejes temporales.
   */
  currentTime?: Date | number
  /**
   * Grupo de sincronización: las gráficas con el mismo valor comparten
   * cursor, tooltip y zoom (aunque usen motores distintos). Útil para varias
   * gráficas de la misma estación o de varias estaciones en paralelo.
   */
  syncGroup?: string
  /**
   * Tooltip al pasar el cursor: `true` (fecha y valores), `false` (ninguno),
   * `'time'` (solo la fecha) o su configuración (`ChartTooltipConfig`).
   * @default true (modo `'shared'`)
   */
  tooltip?: boolean | 'time' | ChartTooltipConfig
  /**
   * Leyenda: `false` la oculta; una posición (`'top'`, `'bottom'`, `'left'`,
   * `'right'`) la coloca. @default `'top'` si hay 2 o más series en la leyenda
   */
  legend?: boolean | ChartLegendPosition | ChartLegendConfig
  /**
   * Muestra en la leyenda el valor de cada serie en el instante bajo el
   * cursor. Combínalo con `:tooltip="false"` para ver los valores en la
   * leyenda en vez de en el tooltip. @default false
   */
  legendValues?: boolean
  /** Zoom horizontal (rueda, arrastre y barra). @default false */
  zoom?: boolean | ChartZoomConfig
  /**
   * Barra de herramientas encima de la gráfica (igual en los dos motores):
   * `true` muestra descargar PNG, SVG y CSV, pantalla completa y, con zoom,
   * "Restablecer zoom"; `false` la oculta; un objeto elige las acciones.
   * @default solo "Restablecer zoom", y solo si hay `zoom`
   */
  toolbar?: boolean | ChartToolbarConfig
  /** Nombre (sin extensión) de los archivos descargados. @default 'grafica' (traducido) */
  fileName?: string
  /**
   * Tramas en los rellenos (barras, áreas y bandas), además del color, para
   * distinguir series sin depender del color: daltonismo e impresión en B/N.
   * Las líneas se distinguen por la leyenda y su estilo (`lineStyle`). @default false
   */
  patterns?: boolean
  /** Alto total (px, o CSS si es string). @default 320 */
  height?: number | string
  /** @default true */
  animation?: boolean
  /** Muestra un indicador de carga en lugar de la gráfica. @default false */
  loading?: boolean
  /** Texto si no hay datos. Por defecto, el traducido ("Sin datos"). */
  emptyText?: string
  /** Mensaje de error en lugar de la gráfica. */
  error?: string
  /**
   * Tema. Si se omite, hereda el de `provideTheme` y, si no hay ninguno, el
   * de la página (la gráfica no fuerza ninguno).
   */
  theme?: 'light' | 'dark'
  /**
   * Nombre accesible de la gráfica. Por defecto se genera con el tipo y las
   * series: "Gráfica de líneas y barras: Caudal, Precipitación".
   */
  ariaLabel?: string
  /**
   * Descripción para lectores de pantalla. Por defecto se genera: rango del
   * eje X, mínimo y máximo de cada serie y umbrales con nombre.
   */
  description?: string
  /**
   * Tabla con todos los datos, oculta a la vista pero accesible a los
   * lectores de pantalla (alternativa a la gráfica). Con muchos puntos solo
   * incluye las primeras filas; el CSV siempre los lleva todos. @default true
   */
  dataTable?: boolean
  /**
   * Vía de escape: recibe las opciones nativas ya generadas para el motor
   * (opción de ECharts o configuración de Chart.js) y
   * devuelve las que se usarán. Úsala para lo que los props no cubren; el
   * código queda atado a ese motor.
   */
  nativeOptions?: (options: unknown, library: ChartLibrary) => unknown
}

export interface ChartPointClickEvent {
  seriesId: string
  x: ChartX
  y: number | null
}

export interface ChartRangeChangeEvent {
  start: ChartX
  end: ChartX
}

/** Contrato de eventos de `GBChart`. */
export interface ChartEmits {
  /** Click sobre un punto, barra o banda de una serie. */
  'point-click': [event: ChartPointClickEvent]
  /** Click sobre el área de la gráfica: el valor del eje X bajo el cursor (p. ej. para elegir un instante). */
  'x-click': [event: { x: ChartX }]
  /** El rango visible del eje X cambió por zoom. */
  'range-change': [event: ChartRangeChangeEvent]
  /** El motor terminó de crear la gráfica. `instance` es el objeto nativo del motor. */
  ready: [event: { library: ChartLibrary; instance: unknown }]
  /** Click sobre la gráfica en un eje temporal: el instante elegido (p. ej. para mover `GBMapTimeControls`). */
  'time-select': [event: { time: Date }]
  /** Para `v-model:current-time`: el instante elegido con un click. */
  'update:currentTime': [time: Date]
  /** Se pulsó un botón propio de la barra o una opción de un menú propio (`toolbar.items`). */
  'toolbar-action': [event: ChartToolbarActionEvent]
  /** Cambió el valor de un selector propio de la barra (`toolbar.items`). */
  'toolbar-change': [event: ChartToolbarChangeEvent]
}
