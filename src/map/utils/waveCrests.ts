import { isMaskAllowed, type ViewMask } from './fieldMask'
import { MinHeap } from './minHeap'
import type { ParticleView } from './particles'
import { fromMercator, sampleFieldBand, sampleVectorField, type VectorField } from './vectorField'

/**
 * Crestas del oleaje (capa `'vectorfield'` con `style.crests`): la parte
 * pura, sin canvas. El campo se muestrea en una rejilla de celdas de la
 * vista y, una vez por vista, se calcula cuánto tarda el frente de ola en
 * llegar a cada celda ({@link crestTravelTimes}). Mar adentro el frente es
 * recto; junto a la costa la ola frena con la raíz de la distancia a la
 * costa (como con la profundidad), y el camino más rápido sobre la rejilla
 * hace que las crestas giren, se junten y rodeen los cabos. En cada
 * fotograma, la fase de cada celda sale de ese tiempo y del reloj.
 *
 * No es un modelo de oleaje: es una aproximación visual creíble.
 */

/** Píxeles del lado de cada celda: con 3 se ve fino y cuesta poco por fotograma. */
export const CREST_CELL = 3
/** Velocidad relativa mínima del frente en la orilla (con 0 nunca llegaría). */
const MIN_FRONT_SPEED = 0.06
/** Pasadas de alisado del tiempo de llegada: quitan los dientes del camino sobre la rejilla. */
const SMOOTH_PASSES = 6
/** Celdas de margen tras la franja somera en que también se alisa. */
const SMOOTH_MARGIN = 6
/** Altura (m) con la que una cresta ya se pinta con toda su fuerza mar adentro. */
export const FULL_HEIGHT = 6
/** Lo que dura en pantalla un segundo del periodo real: 10 s de periodo son 3,2 s de animación. */
export const PERIOD_TO_SCREEN = 0.32
/** Píxeles de rompiente con una ola de 0 m, y los que suma cada metro de altura. */
const BREAKING_BASE = 6
const BREAKING_PER_METER = 4.4
/** Lo que crece una cresta en la orilla respecto a mar adentro (asomeramiento). */
const SHOALING = 1.4

/** Desplazamientos del camino más rápido: 16 vecinos (con los saltos de caballo) para un error de ~2,5 %. */
const MOVES: [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
  [2, 1],
  [2, -1],
  [-2, 1],
  [-2, -1],
  [1, 2],
  [1, -2],
  [-1, 2],
  [-1, -2],
]

/** El campo muestreado en las celdas de una vista. */
export interface CrestGrid {
  columns: number
  rows: number
  /** Píxeles del lado de cada celda. */
  cell: number
  /** 1 donde se pintan crestas: con dato y dentro de la máscara. */
  hasData: Uint8Array
  /** Altura de cada celda, en metros (`NaN` sin dato). */
  height: Float32Array
  /** Valor de la propiedad del color en cada celda (`NaN` sin dato). */
  colorValue: Float32Array
  /** Distancia de cada celda a la costa, en píxeles (`Infinity` lejos), o `null` sin costa. */
  distance: Float32Array | null
  /** Hacia dónde avanza el oleaje mar adentro, en píxeles (x a la derecha, y hacia abajo), o `null`. */
  direction: [number, number] | null
  /** Periodo medio en la vista, en segundos. */
  period: number
}

/** Qué muestrear del campo. */
export interface CrestGridOptions {
  /** Píxeles del lado de cada celda. */
  cell: number
  /** La máscara rasterizada para la vista. */
  mask: ViewMask | null
  /** Distancia a la costa por celda (`coastDistanceField`), o `null` sin costa. */
  coastDistance: Float32Array | null
  /** Banda de la altura. */
  height: string
  /** Periodo en segundos o banda que lo trae. */
  period: number | string
  /** Banda de la que depende el color. */
  colorBy: string
}

/** Un trozo de línea de cresta, en píxeles de la vista. */
export interface CrestSegment {
  x0: number
  y0: number
  x1: number
  y1: number
  /** Cercanía a la costa, de 0 (mar adentro) a 1 (en la orilla). */
  near: number
  /** Celda en que cae, para su color. */
  cell: number
}

/**
 * Muestrea el campo en las celdas de una vista.
 *
 * @param field - El campo.
 * @param view - Lo que cubre la vista.
 * @param options - Celda, máscara, distancia a la costa y bandas.
 * @returns La rejilla, con la dirección media y el periodo medio de la vista.
 */
export function buildCrestGrid(
  field: VectorField,
  view: ParticleView,
  options: CrestGridOptions,
): CrestGrid {
  const { cell } = options
  const columns = Math.max(1, Math.ceil(view.width / cell))
  const rows = Math.max(1, Math.ceil(view.height / cell))
  const size = columns * rows
  const grid: CrestGrid = {
    columns,
    rows,
    cell,
    hasData: new Uint8Array(size),
    height: new Float32Array(size).fill(Number.NaN),
    colorValue: new Float32Array(size).fill(Number.NaN),
    distance: options.coastDistance,
    direction: null,
    period: typeof options.period === 'number' ? options.period : Number.NaN,
  }
  const totals = { u: 0, v: 0, period: 0, periods: 0 }
  for (let index = 0; index < size; index++) {
    const x = ((index % columns) + 0.5) * cell
    const y = (Math.floor(index / columns) + 0.5) * cell
    if (!isMaskAllowed(options.mask, x, y)) continue
    const [lng, lat] = lngLatOf(view, x, y)
    const velocity = sampleVectorField(field, lng, lat)
    if (!velocity) continue
    sampleCell(grid, index, field, [lng, lat], options)
    const weight = Number.isNaN(grid.height[index] ?? NaN) ? 1 : (grid.height[index] ?? 1)
    totals.u += velocity[0] * weight
    totals.v += velocity[1] * weight
    if (typeof options.period === 'string') {
      const period = sampleFieldBand(field, options.period, lng, lat)
      if (period !== null) {
        totals.period += period
        totals.periods++
      }
    }
  }
  grid.direction = unit(totals.u, -totals.v)
  if (typeof options.period === 'string') {
    grid.period = totals.periods > 0 ? totals.period / totals.periods : Number.NaN
  }
  return grid
}

/**
 * Cuánto tarda el frente de ola en llegar a cada celda, en celdas recorridas
 * a la velocidad de mar adentro. Mar adentro (a más de `shallow` píxeles de
 * la costa, o sin costa) es la proyección sobre la dirección del oleaje:
 * frentes rectos. En la franja somera, el camino más rápido con una
 * velocidad que baja al acercarse a la costa, alisado después.
 *
 * @param grid - La rejilla de la vista.
 * @param shallow - Anchura de la franja somera, en píxeles.
 * @returns El tiempo de cada celda (`Infinity` si no llega), o `null` si la vista no tiene dirección.
 */
export function crestTravelTimes(grid: CrestGrid, shallow: number): Float32Array | null {
  const { direction } = grid
  if (!direction) return null
  const size = grid.columns * grid.rows
  const shallowCells = Math.max(1, shallow / grid.cell)
  // Profundidad relativa sin recortar: 1 o más es mar adentro.
  const depth = new Float32Array(size)
  for (let index = 0; index < size; index++) {
    const distance = grid.distance?.[index] ?? Number.POSITIVE_INFINITY
    depth[index] = distance / grid.cell / shallowCells
  }
  const travel = new Float32Array(size).fill(Number.POSITIVE_INFINITY)
  const heap = new MinHeap()
  seedDeepCells(grid, depth, direction, travel, heap)
  relax(grid, depth, travel, heap)
  smooth(grid, depth, travel, (shallowCells + SMOOTH_MARGIN) / shallowCells)
  return travel
}

/**
 * Fase de la ola en una celda: 0 justo al pasar una cresta, y sube hasta 1
 * antes de la siguiente.
 *
 * @param travel - Tiempo de llegada de la celda (`crestTravelTimes`).
 * @param shift - Lo que ha avanzado el oleaje, en celdas.
 * @param spacing - Celdas entre dos crestas mar adentro.
 * @returns La fase, de 0 a 1.
 */
export function crestPhase(travel: number, shift: number, spacing: number): number {
  const phase = (shift - travel) / spacing
  return phase - Math.floor(phase)
}

/**
 * Lo que brilla una ola en cada fase: máximo en la cresta (0), una espalda
 * larga que se apaga y un frente empinado justo antes de la siguiente
 * (cerca de 1, del lado de la costa).
 *
 * @param phase - La fase, de 0 a 1.
 * @returns De 0 a algo más de 1.
 */
export function crestProfile(phase: number): number {
  return Math.exp(-phase * 7) + 0.5 * phase ** 14
}

/**
 * Fuerza con que se pinta una cresta: crece con la altura y, en la franja
 * somera, al acercarse a la orilla.
 *
 * @param height - Altura de la ola, en metros.
 * @param depth - Profundidad relativa: 0 en la orilla, 1 al final de la franja somera o mar adentro.
 * @returns De algo más de 0 a 1.
 */
export function crestAmplitude(height: number, depth: number): number {
  const shoaling = 1 + SHOALING * (1 - Math.min(1, Math.max(0, depth)))
  return Math.min(1, (Math.max(0, height) / FULL_HEIGHT) * shoaling * 0.9 + 0.12)
}

/**
 * Anchura de la rompiente, donde las crestas se vuelven espuma.
 *
 * @param height - Altura de la ola, en metros.
 * @returns Píxeles desde la orilla.
 */
export function breakingWidth(height: number): number {
  return BREAKING_BASE + BREAKING_PER_METER * Math.max(0, height)
}

/**
 * Las líneas de cresta: las isolíneas del tiempo de llegada que coinciden
 * con una cresta ahora (marching squares sobre celdas de `step` en `step`).
 *
 * @param grid - La rejilla de la vista.
 * @param travel - El tiempo de llegada de cada celda.
 * @param shift - Lo que ha avanzado el oleaje, en celdas.
 * @param spacing - Celdas entre dos crestas mar adentro.
 * @param shallow - Anchura de la franja somera, en píxeles (para la cercanía a la costa).
 * @param step - De cuántas en cuántas celdas se toma la rejilla. @default 2
 * @returns Los trozos de línea, en píxeles.
 */
export function crestSegments(
  grid: CrestGrid,
  travel: Float32Array,
  shift: number,
  spacing: number,
  shallow: number,
  step = 2,
): CrestSegment[] {
  const segments: CrestSegment[] = []
  const columns = Math.floor((grid.columns - 1) / step)
  const rows = Math.floor((grid.rows - 1) / step)
  function level(column: number, row: number): number {
    const index = row * step * grid.columns + column * step
    const time = travel[index] ?? Number.POSITIVE_INFINITY
    return grid.hasData[index] === 1 && Number.isFinite(time) ? (time - shift) / spacing : NaN
  }
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const corners = [
        level(column, row),
        level(column + 1, row),
        level(column + 1, row + 1),
        level(column, row + 1),
      ]
      if (corners.some(Number.isNaN)) continue
      const near = 1 - depthOf(grid, row * step * grid.columns + column * step, shallow)
      addSquareSegments(segments, grid, corners, [column * step, row * step, step], near)
    }
  }
  return segments
}

/** Profundidad relativa de una celda a partir de su distancia a la costa. */
export function depthOf(grid: CrestGrid, index: number, shallow: number): number {
  const distance = grid.distance?.[index] ?? Number.POSITIVE_INFINITY
  return Math.min(1, distance / Math.max(shallow, 1))
}

function sampleCell(
  grid: CrestGrid,
  index: number,
  field: VectorField,
  [lng, lat]: [number, number],
  options: CrestGridOptions,
): void {
  grid.hasData[index] = 1
  grid.height[index] = sampleFieldBand(field, options.height, lng, lat) ?? Number.NaN
  grid.colorValue[index] = sampleFieldBand(field, options.colorBy, lng, lat) ?? Number.NaN
}

function lngLatOf(view: ParticleView, x: number, y: number): [number, number] {
  return fromMercator({
    x: view.x0 + (x / view.width) * (view.x1 - view.x0),
    y: view.y0 + (y / view.height) * (view.y1 - view.y0),
  })
}

function unit(x: number, y: number): [number, number] | null {
  const length = Math.hypot(x, y)
  return length > 0 ? [x / length, y / length] : null
}

/** Velocidad relativa del frente: 1 mar adentro y baja con la raíz de la profundidad, sin quiebro. */
function frontSpeed(depth: number): number {
  const clamped = Math.min(1, depth)
  const smooth = clamped * clamped * (3 - 2 * clamped)
  return Math.sqrt(Math.max(MIN_FRONT_SPEED, smooth))
}

/**
 * Las celdas de mar adentro empiezan con su proyección sobre la dirección.
 * Si toda la vista está en la franja somera, empiezan las más lejanas a la costa.
 */
function seedDeepCells(
  grid: CrestGrid,
  depth: Float32Array,
  [dx, dy]: [number, number],
  travel: Float32Array,
  heap: MinHeap,
): void {
  let deepest = 0
  for (const value of depth) deepest = Math.max(deepest, value)
  const threshold = deepest >= 1 ? 1 : 0.9 * deepest
  for (let index = 0; index < depth.length; index++) {
    if ((depth[index] ?? 0) < threshold) continue
    // Redondeado a float32, como se guarda: si no, `relax` lo descartaría por viejo.
    const time = Math.fround((index % grid.columns) * dx + Math.floor(index / grid.columns) * dy)
    travel[index] = time
    heap.push(index, time)
  }
}

/** El camino más rápido (Dijkstra) desde las celdas de mar adentro hacia la costa. */
function relax(grid: CrestGrid, depth: Float32Array, travel: Float32Array, heap: MinHeap): void {
  for (let next = heap.pop(); next; next = heap.pop()) {
    const [index, time] = next
    if (time > (travel[index] ?? 0)) continue
    const column = index % grid.columns
    const row = Math.floor(index / grid.columns)
    const speed = frontSpeed(depth[index] ?? 1)
    for (const [mx, my] of MOVES) {
      const nextColumn = column + mx
      const nextRow = row + my
      if (nextColumn < 0 || nextRow < 0 || nextColumn >= grid.columns || nextRow >= grid.rows) {
        continue
      }
      const neighbor = nextRow * grid.columns + nextColumn
      if ((depth[neighbor] ?? 0) >= 1) continue
      const cost = (Math.hypot(mx, my) * 2) / (speed + frontSpeed(depth[neighbor] ?? 1))
      // La clave del montículo, redondeada como el `Float32Array`, para que al sacarla coincida.
      const arrival = Math.fround(time + cost)
      if (arrival < (travel[neighbor] ?? 0)) {
        travel[neighbor] = arrival
        heap.push(neighbor, arrival)
      }
    }
  }
}

/** Media de cada celda con sus vecinas, solo en la franja somera (mar adentro ya es recto). */
function smooth(grid: CrestGrid, depth: Float32Array, travel: Float32Array, limit: number): void {
  const next = new Float32Array(travel.length)
  for (let pass = 0; pass < SMOOTH_PASSES; pass++) {
    next.set(travel)
    for (let row = 1; row < grid.rows - 1; row++) {
      for (let column = 1; column < grid.columns - 1; column++) {
        const index = row * grid.columns + column
        if ((depth[index] ?? 1) >= limit || !Number.isFinite(travel[index] ?? NaN)) continue
        next[index] = neighborhoodMean(grid, travel, index)
      }
    }
    travel.set(next)
  }
}

function neighborhoodMean(grid: CrestGrid, travel: Float32Array, index: number): number {
  let sum = 0
  let count = 0
  for (let my = -1; my <= 1; my++) {
    for (let mx = -1; mx <= 1; mx++) {
      const value = travel[index + my * grid.columns + mx] ?? Number.POSITIVE_INFINITY
      if (!Number.isFinite(value)) continue
      sum += value
      count++
    }
  }
  return count > 0 ? sum / count : (travel[index] ?? 0)
}

/** Los cortes de una celda de marching squares con cada nivel entero que la cruza. */
function addSquareSegments(
  segments: CrestSegment[],
  grid: CrestGrid,
  [a, b, c, d]: number[],
  [column, row, step]: [number, number, number],
  near: number,
): void {
  const low = Math.ceil(Math.min(a ?? 0, b ?? 0, c ?? 0, d ?? 0))
  const high = Math.floor(Math.max(a ?? 0, b ?? 0, c ?? 0, d ?? 0))
  const index = row * grid.columns + column
  for (let level = low; level <= high; level++) {
    const points: [number, number][] = []
    const edges: [number, number, number, number, number, number][] = [
      [a ?? 0, b ?? 0, 0, 0, 1, 0],
      [b ?? 0, c ?? 0, 1, 0, 1, 1],
      [c ?? 0, d ?? 0, 1, 1, 0, 1],
      [d ?? 0, a ?? 0, 0, 1, 0, 0],
    ]
    for (const [v0, v1, x0, y0, x1, y1] of edges) {
      if (v0 < level === v1 < level) continue
      const t = (level - v0) / (v1 - v0)
      const x = (column + 0.5 + (x0 + (x1 - x0) * t) * step) * grid.cell
      const y = (row + 0.5 + (y0 + (y1 - y0) * t) * step) * grid.cell
      points.push([x, y])
    }
    const [first, second] = points
    if (!first || !second) continue
    segments.push({ x0: first[0], y0: first[1], x1: second[0], y1: second[1], near, cell: index })
  }
}

/** Tamaño en celdas de las dos octavas del ruido de la espuma, y su peso. */
const FOAM_NOISE_OCTAVES: [number, number][] = [
  [8, 0.65],
  [3, 0.35],
]

/**
 * Ruido suave de 0 a 1 por celda (dos octavas de ruido de valor), para que
 * la espuma no sea una mancha lisa.
 *
 * @param columns - Columnas de la rejilla.
 * @param rows - Filas de la rejilla.
 * @param random - Número al azar de 0 a 1.
 * @returns Un valor por celda.
 */
export function foamNoise(columns: number, rows: number, random: () => number): Float32Array {
  const noise = new Float32Array(columns * rows)
  for (const [size, weight] of FOAM_NOISE_OCTAVES) {
    const coarseColumns = Math.ceil(columns / size) + 2
    const coarseRows = Math.ceil(rows / size) + 2
    const coarse = Float32Array.from({ length: coarseColumns * coarseRows }, random)
    for (let index = 0; index < noise.length; index++) {
      const x = (index % columns) / size
      const y = Math.floor(index / columns) / size
      noise[index] = (noise[index] ?? 0) + weight * bilinearAt(coarse, coarseColumns, x, y)
    }
  }
  return noise
}

function bilinearAt(values: Float32Array, columns: number, x: number, y: number): number {
  const x0 = Math.floor(x)
  const y0 = Math.floor(y)
  const tx = x - x0
  const ty = y - y0
  function at(column: number, row: number): number {
    return values[row * columns + column] ?? 0
  }
  const top = at(x0, y0) * (1 - tx) + at(x0 + 1, y0) * tx
  const bottom = at(x0, y0 + 1) * (1 - tx) + at(x0 + 1, y0 + 1) * tx
  return top * (1 - ty) + bottom * ty
}
