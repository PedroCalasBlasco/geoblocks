import { mdiAlertOutline, mdiChartLine, mdiInformationOutline } from '@mdi/js'
import type { AlertLevel } from '@/core/types/theme'
import type { TableColumn } from '@/table/types/table'

/**
 * Datos de ejemplo de `GBTable` en el playground: estaciones de aforo
 * sintéticas, con algún valor ausente para ver el "—" y que los vacíos van
 * siempre al final al ordenar.
 */

export interface DemoStation {
  code: string
  name: string
  river: string
  /** Caudal en m³/s; `null` si la estación no da dato. */
  flow: number | null
  /** Nivel en m. */
  level: number | null
  /** Última lectura. */
  updated: Date
  /** Nivel de aviso según el caudal. */
  alert: AlertLevel
  /** Caudal de las últimas 24 h, una lectura por hora (la última es `flow`). */
  series: (number | null)[]
}

/** Lo que trae cada estación de ejemplo; el resto se deriva (`withReadings`). */
type DemoBase = Omit<DemoStation, 'updated' | 'alert' | 'series'>

/** Hora de la última lectura de la estación más reciente (fija, para que el ejemplo no cambie). */
const LAST_READING = new Date(2026, 11, 22, 6, 0).getTime()
const TEN_MINUTES = 600_000

/** Umbrales de caudal del ejemplo (m³/s), de mayor a menor gravedad. */
const FLOW_THRESHOLDS: [AlertLevel, number][] = [
  ['rojo', 40],
  ['naranja', 20],
  ['amarillo', 10],
]
/** Lecturas por hora de la serie de cada estación. */
const SERIES_HOURS = 24

const STATIONS: DemoBase[] = [
  { code: '3E01', name: 'Talavera de la Reina', river: 'Tajo', flow: 48.2, level: 2.41 },
  { code: '3E02', name: 'Aranjuez', river: 'Tajo', flow: 12.6, level: 1.18 },
  { code: '3E14', name: 'Toledo', river: 'Tajo', flow: 21.9, level: 1.67 },
  { code: '3E21', name: 'Bolarque', river: 'Tajo', flow: 7.4, level: null },
  { code: '3A05', name: 'Alcalá de Henares', river: 'Henares', flow: 3.1, level: 0.84 },
  { code: '3A11', name: 'Guadalajara', river: 'Henares', flow: 2.4, level: 0.72 },
  { code: '3B02', name: 'Puente Largo', river: 'Jarama', flow: 15.8, level: 1.35 },
  { code: '3B09', name: 'Ávila', river: 'Adaja', flow: null, level: 0.51 },
  { code: '3C07', name: 'Navalcarnero', river: 'Guadarrama', flow: 1.2, level: 0.38 },
  { code: '3C12', name: 'Móstoles', river: 'Guadarrama', flow: 1.9, level: 0.44 },
  { code: '3D03', name: 'Escalona', river: 'Alberche', flow: 9.7, level: 1.02 },
  { code: '3D10', name: 'Ávila Norte', river: 'Alberche', flow: 0.6, level: 0.29 },
]

export const DEMO_TABLE_STATIONS: DemoStation[] = STATIONS.map((station, index) =>
  withReadings(station, new Date(LAST_READING - index * TEN_MINUTES), index),
)

/**
 * Completa una estación con su fecha, su nivel de aviso (por los umbrales de
 * caudal) y una serie de 24 h que acaba en su caudal, sin azar.
 */
function withReadings(station: DemoBase, updated: Date, seed: number): DemoStation {
  const level = FLOW_THRESHOLDS.find(([, threshold]) => (station.flow ?? 0) >= threshold)
  return {
    ...station,
    updated,
    alert: level?.[0] ?? 'normal',
    series: seriesOf(station.flow, seed),
  }
}

/** Una crecida suave que acaba en `flow`; sin caudal, la serie se queda sin datos al final. */
function seriesOf(flow: number | null, seed: number): (number | null)[] {
  const base = flow ?? (seed % 7) + 1
  return Array.from({ length: SERIES_HOURS }, (_, hour) => {
    if (flow === null && hour >= SERIES_HOURS - 3) return null
    const wave = Math.sin((hour + seed) / 3) * 0.15 + (hour / SERIES_HOURS) * 0.3
    return Math.round(base * (0.7 + wave) * 10) / 10
  })
}

/** Ríos de las estaciones sintéticas del ejemplo con muchas filas. */
const MANY_RIVERS = ['Tajo', 'Henares', 'Jarama', 'Alberche', 'Guadarrama', 'Adaja']

/**
 * Estaciones de ejemplo para probar la virtualización: las de siempre y, a
 * continuación, estaciones sintéticas reproducibles hasta llegar a `count`.
 */
export function makeDemoStations(count: number): DemoStation[] {
  if (count <= DEMO_TABLE_STATIONS.length) return DEMO_TABLE_STATIONS.slice(0, count)
  const extra = Array.from({ length: count - DEMO_TABLE_STATIONS.length }, (_, index) => {
    const number = index + DEMO_TABLE_STATIONS.length
    const station: DemoBase = {
      code: `9X${String(number).padStart(5, '0')}`,
      name: `Estación ${number}`,
      river: MANY_RIVERS[number % MANY_RIVERS.length] ?? 'Tajo',
      // Valores que varían sin azar, para que el ejemplo sea siempre el mismo.
      flow: number % 17 === 0 ? null : Math.round(((number * 37) % 5000) / 10) / 10,
      level: Math.round(((number * 13) % 400) / 4) / 100,
    }
    return withReadings(station, new Date(LAST_READING - (number % 144) * TEN_MINUTES), number)
  })
  return [...DEMO_TABLE_STATIONS, ...extra]
}

export const DEMO_TABLE_COLUMNS: TableColumn<DemoStation>[] = [
  // La primera queda fija al hacer scroll y es el título de cada tarjeta.
  { id: 'name', label: 'Estación', field: 'name', sortable: true },
  { id: 'code', label: 'Código', field: 'code', sortable: true, width: 96 },
  {
    id: 'river',
    label: 'Río',
    field: 'river',
    sortable: true,
    filter: 'select',
    cell: 'badge',
    priority: 4,
  },
  // Ordena por gravedad, no por orden alfabético.
  { id: 'alert', label: 'Aviso', field: 'alert', sortable: true, cell: 'alert', priority: 1 },
  {
    id: 'flow',
    label: 'Caudal',
    field: 'flow',
    format: { unit: 'm³/s' },
    sortable: true,
    // La barra llega del 0 al mayor caudal de la tabla.
    cell: 'bar',
    priority: 2,
  },
  {
    id: 'level',
    label: 'Nivel',
    field: 'level',
    format: { unit: 'm', decimals: 2 },
    sortable: true,
    priority: 3,
  },
  {
    id: 'series',
    label: 'Últimas 24 h',
    field: 'series',
    format: { unit: 'm³/s' },
    cell: { type: 'sparkline', area: true },
    priority: 5,
  },
  { id: 'updated', label: 'Actualizado', field: 'updated', format: 'datetime', sortable: true },
]

/**
 * Columna de acciones del ejemplo de `GBTable`: una siempre, otra
 * desactivada en las estaciones sin nivel y otra oculta en las que no
 * tienen aviso (la última, para que las demás no bailen de una fila a otra).
 */
export const DEMO_ACTIONS_COLUMN: TableColumn<DemoStation> = {
  id: 'actions',
  label: 'Acciones',
  cell: {
    type: 'actions',
    actions: [
      { id: 'details', label: 'Ver ficha', icon: mdiInformationOutline },
      {
        id: 'level-chart',
        label: 'Gráfica de nivel',
        icon: mdiChartLine,
        disabled: (station) => station.level === null,
      },
      {
        id: 'alerts',
        label: 'Ver avisos',
        icon: mdiAlertOutline,
        hidden: (station) => station.alert === 'normal',
      },
    ],
  },
}

/** Tamaños de página del ejemplo de paginación: pequeños, porque hay pocas estaciones. */
export const DEMO_PAGE_SIZES = [5, 10, 25]

/** Script del snippet: las columnas y `useTableState` para ordenar en el cliente. */
export const TABLE_SNIPPET_SCRIPT = `<script setup lang="ts">
import { ref } from 'vue'
import { mdiAlertOutline, mdiChartLine, mdiInformationOutline } from '@mdi/js'
import {
  GBTable,
  useTableState,
  type TableColumn,
  type TableRowKey,
} from '@pedrocalasblasco/geoblocks/table'

const columns: TableColumn<Estacion>[] = [
  // La primera queda fija al hacer scroll y es el título de cada tarjeta.
  { id: 'nombre', label: 'Estación', field: 'nombre', sortable: true },
  { id: 'codigo', label: 'Código', field: 'codigo', sortable: true, width: 96 },
  // cell: cómo se pinta (píldora, aviso, barra, sparkline, enlace, acciones).
  // priority: el orden de los campos en las tarjetas (cards-below).
  { id: 'aviso', label: 'Aviso', field: 'nivel', cell: 'alert', sortable: true, priority: 1 },
  { id: 'caudal', label: 'Caudal', field: 'caudal', format: { unit: 'm³/s' }, cell: 'bar', sortable: true, priority: 2 },
  { id: 'serie', label: 'Últimas 24 h', field: 'serie', format: { unit: 'm³/s' }, cell: { type: 'sparkline', area: true } },
  { id: 'fecha', label: 'Actualizado', field: 'fecha', format: 'datetime', sortable: true },
  // Acciones: un botón por acción; al pulsarlo, la tabla emite row-action(id, fila).
  {
    id: 'acciones',
    label: 'Acciones',
    cell: {
      type: 'actions',
      actions: [
        { id: 'ficha', label: 'Ver ficha', icon: mdiInformationOutline },
        { id: 'nivel', label: 'Gráfica de nivel', icon: mdiChartLine, disabled: (e) => e.nivel === null },
        { id: 'avisos', label: 'Ver avisos', icon: mdiAlertOutline, hidden: (e) => e.aviso === 'normal' },
      ],
    },
  },
]

function handleAction(accion: string, estacion: Estacion): void {
  if (accion === 'ficha') abrirFicha(estacion)
}

// En el cliente: useTableState ordena. Con un servidor, atiende update:sort y pasa sus filas.
const { rows, sort, columnWidths } = useTableState(() => estaciones.value, { columns })
const seleccion = ref<TableRowKey[]>([])
</script>`

/** Script del snippet de la barra y la paginación: todo el estado en `useTableState`. */
export const TABLE_TOOLS_SNIPPET_SCRIPT = `<script setup lang="ts">
import { downloadCsv } from '@pedrocalasblasco/geoblocks'
import {
  GBTable,
  GBTablePagination,
  GBTableToolbar,
  useTableState,
  type TableColumn,
} from '@pedrocalasblasco/geoblocks/table'

const columns: TableColumn<Estacion>[] = [
  { id: 'nombre', label: 'Estación', field: 'nombre', sortable: true },
  { id: 'rio', label: 'Río', field: 'rio', sortable: true, filter: 'select' },
  { id: 'caudal', label: 'Caudal', field: 'caudal', format: { unit: 'm³/s' }, sortable: true },
]

// En el cliente: useTableState busca, filtra, ordena y pagina. Con un servidor,
// atiende los eventos y pasa sus filas y su total.
const {
  rows,
  total,
  sort,
  search,
  filters,
  filterOptions,
  hiddenColumns,
  visibleColumns,
  page,
  pageSize,
  toCsv,
} = useTableState(() => estaciones.value, { columns, pageSize: 25 })

function exportar(): void {
  downloadCsv(toCsv(), 'estaciones')
}
</script>`
