import type { EventDoc, PropField } from './propTypes'
import type { LiveBindings } from './registry'

/**
 * Campos, eventos y listeners comunes a las entradas de gráficas del
 * playground (`GBChart` y las gráficas de dominio), para que las de
 * `registry.ts` y las de `registryCharts.ts` los compartan.
 */

/** Campos comunes a las gráficas: motor, tema y opciones de interacción. */
export const CHART_LIBRARY_FIELD: PropField = {
  key: 'chartLibrary',
  label: { es: 'Motor de gráficas', en: 'Chart engine' },
  type: 'select',
  options: ['echarts', 'chartjs'],
  default: 'echarts',
  description: {
    es: 'Mismos props con cualquier motor.',
    en: 'The same props with either engine.',
  },
}
export const CHART_THEME_FIELD: PropField = {
  key: 'theme',
  label: { es: 'Tema', en: 'Theme' },
  type: 'select',
  options: ['', 'dark', 'light'],
  default: '',
  description: {
    es: 'Vacío: hereda el tema global (provideTheme) o el de la página.',
    en: "Empty: inherits the global theme (provideTheme) or the page's.",
  },
}
export const CHART_INTERACTION_FIELDS: PropField[] = [
  {
    key: 'tooltip',
    label: { es: 'Tooltip', en: 'Tooltip' },
    type: 'select',
    options: ['true', 'time', 'false'],
    default: 'true',
    docType: "boolean | 'time' | ChartTooltipConfig",
    description: {
      es: "true: fecha y valores; 'time': solo la fecha (p. ej. con los valores en la leyenda); false: sin tooltip.",
      en: "true: date and values; 'time': only the date (e.g. with the values in the legend); false: no tooltip.",
    },
  },
  {
    key: 'legend',
    label: { es: 'Posición de la leyenda', en: 'Legend position' },
    type: 'select',
    options: ['top', 'bottom', 'left', 'right'],
    default: 'top',
    description: { es: 'Para ocultarla, :legend="false".', en: 'To hide it, :legend="false".' },
  },
  {
    key: 'legendValues',
    label: { es: 'Valores en la leyenda', en: 'Values in the legend' },
    type: 'boolean',
    default: false,
    description: {
      es: 'Muestra en la leyenda el valor de cada serie bajo el cursor. Desactiva el tooltip para verlos solo ahí.',
      en: "Shows each series' value under the cursor in the legend. Turn off the tooltip to see them only there.",
    },
  },
  {
    key: 'zoom',
    label: { es: 'Zoom', en: 'Zoom' },
    type: 'boolean',
    default: false,
    description: {
      es: 'Rueda/pellizco para acercar; barra de zoom en ECharts.',
      en: 'Wheel/pinch to zoom; zoom bar in ECharts.',
    },
  },
  {
    key: 'toolbar',
    label: { es: 'Barra de herramientas', en: 'Toolbar' },
    type: 'boolean',
    default: true,
    description: {
      es: 'Iconos para restablecer zoom (con zoom) y pantalla completa, y un menú "Descargar" con PNG, SVG y CSV. Admite elementos propios (toolbar.items): ver "GBHydrographChart: barra a medida". Sin ella, solo aparece "Restablecer zoom" si hay zoom. También desde fuera: exportImage(), exportData() y toggleFullscreen().',
      en: 'Icons to reset the zoom (with zoom) and for fullscreen, and a "Download" menu with PNG, SVG and CSV. It accepts custom items (toolbar.items): see "GBHydrographChart: custom toolbar". Without it, only "Reset zoom" shows when zoomed. Also from outside: exportImage(), exportData() and toggleFullscreen().',
    },
  },
  {
    key: 'fileName',
    label: { es: 'Nombre de los archivos', en: 'File name' },
    type: 'string',
    default: '',
    description: {
      es: 'Sin extensión. Vacío: "grafica".',
      en: 'Without extension. Empty: "grafica" ("chart" in English).',
    },
  },
  {
    key: 'patterns',
    label: { es: 'Tramas (daltonismo)', en: 'Patterns (color blindness)' },
    type: 'boolean',
    default: false,
    description: {
      es: 'Una trama distinta en cada relleno (barras, áreas, bandas), además del color, también en la leyenda y en las imágenes exportadas.',
      en: 'A different pattern in each fill (bars, areas, bands), on top of the color, also in the legend and in exported images.',
    },
  },
  {
    key: 'dataTable',
    label: { es: 'Tabla para lectores de pantalla', en: 'Table for screen readers' },
    type: 'boolean',
    default: true,
    description: {
      es: 'Tabla oculta con todos los datos. Con el foco en la gráfica, las flechas recorren los valores (prueba con Tab y →).',
      en: 'Hidden table with all the data. With the focus on the chart, the arrow keys walk through the values (try Tab and →).',
    },
  },
  {
    key: 'ariaLabel',
    label: { es: 'Nombre accesible', en: 'Accessible name' },
    type: 'string',
    default: '',
    description: {
      es: 'Vacío: se genera ("Gráfica de líneas y barras: Caudal, Nivel, Lluvia").',
      en: 'Empty: it is generated ("Line and bar chart: Flow, Level, Rain").',
    },
  },
  {
    key: 'description',
    label: { es: 'Descripción accesible', en: 'Accessible description' },
    type: 'string',
    default: '',
    description: {
      es: 'Vacío: se genera con el rango del eje X, mínimos y máximos y umbrales.',
      en: 'Empty: it is generated with the X axis range, minimums and maximums and thresholds.',
    },
  },
  { key: 'animation', label: { es: 'Animación', en: 'Animation' }, type: 'boolean', default: true },
]
export const CHART_EVENTS: EventDoc[] = [
  {
    name: 'point-click',
    payload: '{ seriesId, x, y }',
    description: {
      es: 'Click sobre un punto, barra o banda.',
      en: 'Click on a point, bar or band.',
    },
  },
  {
    name: 'x-click',
    payload: '{ x }',
    description: {
      es: 'Click sobre el área de la gráfica: el instante bajo el cursor (p. ej. para enlazar con GBMapTimeControls).',
      en: 'Click on the chart area: the instant under the cursor (e.g. to link with GBMapTimeControls).',
    },
  },
  {
    name: 'time-select',
    payload: '{ time }',
    description: {
      es: 'Click en un eje temporal: el instante elegido. También emite update:currentTime (v-model:current-time); aquí mueve la línea del instante actual.',
      en: 'Click on a time axis: the chosen instant. It also emits update:currentTime (v-model:current-time); here it moves the current instant line.',
    },
  },
  {
    name: 'range-change',
    payload: '{ start, end }',
    description: {
      es: 'El rango visible cambió por zoom.',
      en: 'The visible range changed by zooming.',
    },
  },
  {
    name: 'ready',
    payload: '{ library, instance }',
    description: { es: 'El motor terminó de dibujar.', en: 'The engine finished drawing.' },
  },
]

/** Listeners comunes de las gráficas: registran sus eventos y sincronizan `currentTime`. */
export function chartBindings(
  values: Record<string, unknown>,
  log: (name: string, payload?: unknown) => void,
): LiveBindings {
  return {
    onPointClick: (event: unknown) => log('point-click', event),
    onXClick: (event: unknown) => log('x-click', event),
    onTimeSelect: (event: unknown) => log('time-select', event),
    // v-model:current-time: el clic mueve la línea del instante actual.
    'onUpdate:currentTime': (time: unknown) => {
      values.currentTime = time
      log('update:currentTime', time)
    },
    onRangeChange: (event: unknown) => log('range-change', event),
    // La instancia nativa del motor es enorme y circular: solo se registra el motor.
    onReady: (event: unknown) => log('ready', { library: (event as { library: string }).library }),
  } as LiveBindings
}
