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
}

/** Hora de la última lectura de la estación más reciente (fija, para que el ejemplo no cambie). */
const LAST_READING = new Date(2026, 11, 22, 6, 0).getTime()
const TEN_MINUTES = 600_000

const STATIONS: Omit<DemoStation, 'updated'>[] = [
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

export const DEMO_TABLE_STATIONS: DemoStation[] = STATIONS.map((station, index) => ({
  ...station,
  updated: new Date(LAST_READING - index * TEN_MINUTES),
}))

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
    return {
      code: `9X${String(number).padStart(5, '0')}`,
      name: `Estación ${number}`,
      river: MANY_RIVERS[number % MANY_RIVERS.length] ?? 'Tajo',
      // Valores que varían sin azar, para que el ejemplo sea siempre el mismo.
      flow: number % 17 === 0 ? null : Math.round(((number * 37) % 5000) / 10) / 10,
      level: Math.round(((number * 13) % 400) / 4) / 100,
      updated: new Date(LAST_READING - (number % 144) * TEN_MINUTES),
    }
  })
  return [...DEMO_TABLE_STATIONS, ...extra]
}

export const DEMO_TABLE_COLUMNS: TableColumn<DemoStation>[] = [
  // La primera queda fija al hacer scroll y es el título de cada tarjeta.
  { id: 'name', label: 'Estación', field: 'name', sortable: true },
  { id: 'code', label: 'Código', field: 'code', sortable: true, width: 96 },
  { id: 'river', label: 'Río', field: 'river', sortable: true, filter: 'select', priority: 3 },
  {
    id: 'flow',
    label: 'Caudal',
    field: 'flow',
    format: { unit: 'm³/s' },
    sortable: true,
    priority: 1,
  },
  {
    id: 'level',
    label: 'Nivel',
    field: 'level',
    format: { unit: 'm', decimals: 2 },
    sortable: true,
    priority: 2,
  },
  { id: 'updated', label: 'Actualizado', field: 'updated', format: 'datetime', sortable: true },
]

/** Tamaños de página del ejemplo de paginación: pequeños, porque hay pocas estaciones. */
export const DEMO_PAGE_SIZES = [5, 10, 25]

/** Script del snippet: las columnas y `useTableState` para ordenar en el cliente. */
export const TABLE_SNIPPET_SCRIPT = `<script setup lang="ts">
import { ref } from 'vue'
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
  // priority: el orden de los campos en las tarjetas (cards-below).
  { id: 'caudal', label: 'Caudal', field: 'caudal', format: { unit: 'm³/s' }, sortable: true, priority: 1 },
  { id: 'fecha', label: 'Actualizado', field: 'fecha', format: 'datetime', sortable: true },
]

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
