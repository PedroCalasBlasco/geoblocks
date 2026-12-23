import { createApp, defineComponent, h, nextTick, type Component } from 'vue'
import { defined } from '@/core/utils/defined'
import '@/core/styles/tokens.css'
import GBTableGeneric from '@/table/components/GBTable.vue'
import { useTableState, type TableState } from '@/table/composables/useTableState'
import type { TableColumn } from '@/table/types/table'

/**
 * Prueba de rendimiento de las tablas: 10 000 estaciones con `useTableState`
 * (búsqueda, filtros, orden y CSV en el cliente), con o sin virtualizar,
 * medida en un navegador real.
 *
 * Uso: `npm run perf:table` (o `npm run dev` y abrir `/table-perf.html`).
 * `?virtual=0` mide sin virtualizar y `&rows=50000` cambia el tamaño. El
 * resultado se muestra en la página y queda en `window.__perf` (para
 * lanzarla desde un script).
 */

interface PerfStation {
  code: string
  name: string
  river: string
  flow: number | null
  level: number
  updated: Date
}

interface PerfResult {
  rows: number
  virtual: boolean
  /** ms de cada fase (o el error, si falló). */
  timings: Record<string, number | string>
  /** Filas pintadas en el DOM tras montar. */
  renderedRows?: number
  heapMB?: number
}

// `h` no infiere el genérico `Row` de un componente (las plantillas sí).
const GBTable = GBTableGeneric as unknown as Component

const params = new URLSearchParams(location.search)
const rowCount = Number(params.get('rows') ?? 10_000)
const isVirtual = params.get('virtual') !== '0'

const RIVERS = ['Tajo', 'Ebro', 'Duero', 'Guadiana', 'Guadalquivir', 'Júcar', 'Segura', 'Miño']
const START = Date.UTC(2026, 11, 22, 6)

const columns: TableColumn<PerfStation>[] = [
  { id: 'code', label: 'Código', field: 'code', sortable: true, width: 96 },
  { id: 'name', label: 'Estación', field: 'name', sortable: true },
  { id: 'river', label: 'Río', field: 'river', sortable: true, filter: 'select' },
  { id: 'flow', label: 'Caudal', field: 'flow', format: { unit: 'm³/s' }, sortable: true },
  { id: 'level', label: 'Nivel', field: 'level', format: { unit: 'm', decimals: 2 } },
  { id: 'updated', label: 'Actualizado', field: 'updated', format: 'datetime', sortable: true },
]

/** Estaciones reproducibles (mismos datos en cada ejecución). */
function makeStations(): PerfStation[] {
  let state = 1
  function random(): number {
    return (state = (state * 1_103_515_245 + 12_345) % 2_147_483_648) / 2_147_483_648
  }
  return Array.from({ length: rowCount }, (_, index) => ({
    code: `E${String(index).padStart(5, '0')}`,
    name: `Estación ${index}`,
    river: defined(RIVERS[index % RIVERS.length], 'río'),
    flow: random() < 0.05 ? null : Math.round(random() * 50_000) / 100,
    level: Math.round(random() * 500) / 100,
    updated: new Date(START - Math.floor(random() * 1440) * 60_000),
  }))
}

/** Espera a que el navegador pinte (dos frames: el cambio y su pintado). */
function painted(): Promise<void> {
  return new Promise<void>((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
  )
}

async function measure(
  timings: PerfResult['timings'],
  name: string,
  action: () => unknown,
): Promise<void> {
  const start = performance.now()
  timings[name] = 'en curso'
  try {
    await action()
    timings[name] = Math.round(performance.now() - start)
  } catch (error) {
    timings[name] = `error: ${(error as Error).message}`
  }
}

/** Memoria JS en uso, tras recoger la basura si el navegador lo permite (Chromium con `--js-flags=--expose-gc`). */
function heapMB(): number | undefined {
  ;(window as unknown as { gc?: () => void }).gc?.()
  const memory = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory
  return memory ? Math.round(memory.usedJSHeapSize / 1_048_576) : undefined
}

/** Cambia el estado y espera a que se pinte. */
async function update(action: () => void): Promise<void> {
  action()
  await nextTick()
  await painted()
}

async function run(): Promise<PerfResult> {
  const timings: PerfResult['timings'] = {}
  ;(window as unknown as { __perfProgress: object }).__perfProgress = timings
  const result: PerfResult = { rows: rowCount, virtual: isVirtual, timings }
  const host = defined(document.getElementById('table'), 'elemento #table')
  const heapBefore = heapMB()

  let stations: PerfStation[] = []
  await measure(timings, 'generar datos', () => (stations = makeStations()))

  let state: TableState<PerfStation> | undefined
  const App = defineComponent({
    setup() {
      const table = useTableState(stations, { columns })
      state = table
      return () =>
        h(GBTable, {
          columns,
          rows: table.rows.value,
          rowKey: 'code',
          caption: 'Estaciones',
          sort: table.sort.value,
          'onUpdate:sort': (sort: typeof table.sort.value) => (table.sort.value = sort),
          selectionMode: 'multiple',
          virtual: isVirtual,
          maxHeight: '600px',
        })
    },
  })
  await measure(timings, 'montar y primer dibujo', async () => {
    createApp(App).mount(host)
    await painted()
  })
  const table = defined(state, 'estado de la tabla')
  result.renderedRows = host.querySelectorAll('tbody tr.gb-table__row').length

  await measure(timings, 'ordenar por caudal', () =>
    update(() => (table.sort.value = { column: 'flow', direction: 'desc' })),
  )
  await measure(timings, 'ordenar por estación (texto)', () =>
    update(() => (table.sort.value = { column: 'name', direction: 'asc' })),
  )
  await measure(timings, 'buscar "estación 12"', () =>
    update(() => (table.search.value = 'estación 12')),
  )
  await measure(timings, 'quitar la búsqueda', () => update(() => (table.search.value = '')))
  await measure(timings, 'filtrar por río', () =>
    update(() => (table.filters.value = { river: ['Tajo', 'Ebro'] })),
  )
  await measure(timings, 'opciones de filtro', () => table.filterOptions.value)
  await measure(timings, 'quitar el filtro', () => update(() => (table.filters.value = {})))

  const scroller = defined(host.querySelector<HTMLElement>('.gb-table'), 'contenedor')
  const steps = 20
  await measure(timings, `scroll (${steps} saltos, total)`, async () => {
    for (let i = 1; i <= steps; i++) {
      scroller.scrollTop = (scroller.scrollHeight * i) / steps
      await painted()
    }
  })

  let csvLength = 0
  await measure(timings, 'exportar CSV', () => (csvLength = table.toCsv().length))
  timings['tamaño CSV (kB)'] = Math.round(csvLength / 1024)

  const heapAfter = heapMB()
  if (heapBefore !== undefined && heapAfter !== undefined) result.heapMB = heapAfter - heapBefore
  return result
}

const output = defined(document.getElementById('result'), 'elemento #result')
output.textContent = `Midiendo ${rowCount} filas ${isVirtual ? 'con' : 'sin'} virtualizar…`
async function report(): Promise<PerfResult> {
  const result = await run()
  output.textContent = JSON.stringify(result, null, 2)
  return result
}

;(window as unknown as { __perf: Promise<PerfResult> }).__perf = report()
