import type { VectorFieldMask, VectorFieldMaskGeometry } from '@/map/types/layers'
import { EARTH_RADIUS } from './geodesy'
import { fromMercator, toMercator } from './vectorField'

/**
 * Máscara geométrica de un campo de vectores (`VectorFieldMask`: dentro o
 * fuera de unos polígonos y franja de costa). El GeoJSON se pasa a Mercator
 * una vez, al cargar la capa ({@link prepareFieldMask}); en cada vista se
 * rasteriza a una rejilla de celdas de pocos píxeles
 * ({@link rasterizeFieldMask}), y las partículas solo miran una celda para
 * saber si pueden estar ahí. Rasterizar es puro JS (sin canvas), así que es
 * igual en los dos motores y se prueba sin navegador.
 */

/** Píxeles del lado de cada celda de la máscara: más fino no se nota y cuesta más. */
export const MASK_CELL = 2
/** Ancho de la franja de costa si no se da `width`, en metros. */
export const DEFAULT_COAST_WIDTH = 2000
/** Metros de una vuelta al ecuador: lo que mide el mundo en Mercator normalizado (de 0 a 1). */
const EARTH_CIRCUMFERENCE = 2 * Math.PI * EARTH_RADIUS

/** Un anillo en Mercator normalizado: `x0, y0, x1, y1...` (el último punto repite el primero). */
type MercatorLine = Float64Array

/** Un polígono en Mercator: su anillo exterior y sus huecos, con su extensión para descartarlo rápido. */
interface MercatorPolygon {
  rings: MercatorLine[]
  minX: number
  maxX: number
}

/** La máscara de un campo ya en Mercator, lista para rasterizar en cada vista. */
export interface PreparedFieldMask {
  /** Polígonos dentro de los que vale el campo, o `null` si no se limita. */
  inside: MercatorPolygon[] | null
  /** Polígonos fuera de los que vale el campo, o `null`. */
  outside: MercatorPolygon[] | null
  /** La costa: sus líneas (también los bordes de los polígonos), la tierra y el ancho en metros. */
  coast: { lines: MercatorLine[]; land: MercatorPolygon[]; width: number } | null
}

/** Lo que cubre la vista, como `ParticleView`: un rectángulo de Mercator y su tamaño en píxeles. */
export interface MaskView {
  x0: number
  y0: number
  x1: number
  y1: number
  width: number
  height: number
}

/** La máscara rasterizada para una vista: 1 donde vale el campo. */
export interface ViewMask {
  columns: number
  rows: number
  /** Píxeles del lado de cada celda. */
  cell: number
  allowed: Uint8Array
}

/** Las líneas y polígonos sueltos de un GeoJSON, en grados. */
interface GeoJsonParts {
  lines: number[][][]
  polygons: number[][][][]
}

/**
 * Pasa la máscara de una capa a Mercator. El umbral (`threshold`) no es
 * geométrico: se aplica a las celdas al leer la rejilla.
 *
 * @param mask - `VectorFieldOptions.mask`.
 * @returns La máscara preparada, o `null` si no tiene nada geométrico.
 * @throws Si `inside` u `outside` no traen polígonos, `coast` no trae líneas
 *   ni polígonos o el ancho no es mayor que 0.
 */
export function prepareFieldMask(mask: VectorFieldMask | undefined): PreparedFieldMask | null {
  if (!mask || (!mask.inside && !mask.outside && !mask.coast)) return null
  return {
    inside: mask.inside ? requirePolygons(mask.inside, 'mask.inside') : null,
    outside: mask.outside ? requirePolygons(mask.outside, 'mask.outside') : null,
    coast: mask.coast ? prepareCoast(mask.coast, mask.width ?? DEFAULT_COAST_WIDTH) : null,
  }
}

/**
 * Rasteriza la máscara para una vista: qué celdas de `cell` píxeles quedan
 * dentro (el centro de la celda manda).
 *
 * @param mask - La máscara preparada, o `null`.
 * @param view - Lo que cubre la vista.
 * @param cell - Píxeles del lado de cada celda. @default MASK_CELL
 * @returns La máscara de la vista, o `null` si no hay máscara.
 */
export function rasterizeFieldMask(
  mask: PreparedFieldMask | null,
  view: MaskView,
  cell = MASK_CELL,
): ViewMask | null {
  if (!mask) return null
  const columns = Math.max(1, Math.ceil(view.width / cell))
  const rows = Math.max(1, Math.ceil(view.height / cell))
  const grid: RasterGrid = { view, cell, columns, rows }
  const allowed = new Uint8Array(columns * rows).fill(1)
  if (mask.inside) intersect(allowed, fillPolygons(mask.inside, grid))
  if (mask.outside) subtract(allowed, fillPolygons(mask.outside, grid))
  if (mask.coast) {
    const band = coastBand(mask.coast.lines, mask.coast.width, grid)
    if (mask.coast.land.length > 0) subtract(band, fillPolygons(mask.coast.land, grid))
    intersect(allowed, band)
  }
  return { columns, rows, cell, allowed }
}

/**
 * Si un píxel de la vista queda dentro de la máscara.
 *
 * @param mask - La máscara de la vista; `null`, sin máscara (todo vale).
 * @param x - Píxel, de izquierda a derecha.
 * @param y - Píxel, de arriba abajo.
 * @returns `true` si el campo vale ahí. Fuera de la vista, `false`.
 */
export function isMaskAllowed(mask: ViewMask | null, x: number, y: number): boolean {
  if (!mask) return true
  const column = Math.floor(x / mask.cell)
  const row = Math.floor(y / mask.cell)
  if (column < 0 || row < 0 || column >= mask.columns || row >= mask.rows) return false
  return mask.allowed[row * mask.columns + column] === 1
}

/** La rejilla de celdas de una vista. */
interface RasterGrid {
  view: MaskView
  cell: number
  columns: number
  rows: number
}

function requirePolygons(geometry: VectorFieldMaskGeometry, name: string): MercatorPolygon[] {
  const { polygons } = partsOf(geometry)
  if (polygons.length === 0) {
    throw new Error(`La máscara \`${name}\` tiene que traer polígonos (Polygon o MultiPolygon).`)
  }
  return polygons.map(toMercatorPolygon)
}

function prepareCoast(
  geometry: VectorFieldMaskGeometry,
  width: number,
): NonNullable<PreparedFieldMask['coast']> {
  if (!(width > 0) || !Number.isFinite(width)) {
    throw new Error('El ancho de la franja de costa (`mask.width`) tiene que ser mayor que 0.')
  }
  const { lines, polygons } = partsOf(geometry)
  if (lines.length === 0 && polygons.length === 0) {
    throw new Error('La costa (`mask.coast`) tiene que traer líneas o polígonos.')
  }
  const land = polygons.map(toMercatorPolygon)
  // El borde de la tierra también es costa.
  const borders = land.flatMap((polygon) => polygon.rings)
  return { lines: [...lines.map(toMercatorLine), ...borders], land, width }
}

/** Las líneas y los polígonos de cualquier GeoJSON (colección, feature o geometría). */
function partsOf(geometry: VectorFieldMaskGeometry): GeoJsonParts {
  const parts: GeoJsonParts = { lines: [], polygons: [] }
  collectParts(geometry, parts)
  return parts
}

function collectParts(node: unknown, parts: GeoJsonParts): void {
  if (typeof node !== 'object' || node === null) return
  const object = node as { type?: unknown; [key: string]: unknown }
  const coordinates = object.coordinates
  switch (object.type) {
    case 'FeatureCollection':
      return eachOf(object.features, (feature) => collectParts(feature, parts))
    case 'Feature':
      return collectParts(object.geometry, parts)
    case 'GeometryCollection':
      return eachOf(object.geometries, (child) => collectParts(child, parts))
    case 'LineString':
      return void parts.lines.push(coordinates as number[][])
    case 'MultiLineString':
      return void parts.lines.push(...(coordinates as number[][][]))
    case 'Polygon':
      return void parts.polygons.push(coordinates as number[][][])
    case 'MultiPolygon':
      return void parts.polygons.push(...(coordinates as number[][][][]))
  }
}

function eachOf(list: unknown, callback: (item: unknown) => void): void {
  if (Array.isArray(list)) list.forEach(callback)
}

function toMercatorLine(points: number[][]): MercatorLine {
  const line = new Float64Array(points.length * 2)
  points.forEach((point, index) => {
    const mercator = toMercator(point[0] ?? 0, point[1] ?? 0)
    line[index * 2] = mercator.x
    line[index * 2 + 1] = mercator.y
  })
  return line
}

function toMercatorPolygon(rings: number[][][]): MercatorPolygon {
  const lines = rings.map(toMercatorLine)
  let minX = Number.POSITIVE_INFINITY
  let maxX = Number.NEGATIVE_INFINITY
  for (const line of lines) {
    for (let index = 0; index < line.length; index += 2) {
      const x = line[index] ?? 0
      if (x < minX) minX = x
      if (x > maxX) maxX = x
    }
  }
  return { rings: lines, minX, maxX }
}

/**
 * Las copias del mundo que tocan la vista: con el mapa desplazado más allá
 * del antimeridiano, la vista cubre `x` fuera de 0–1 y la geometría se
 * repite a la izquierda o a la derecha.
 */
function worldOffsets(view: MaskView, minX: number, maxX: number): number[] {
  const offsets: number[] = []
  const first = Math.floor(view.x0 - maxX)
  const last = Math.ceil(view.x1 - minX)
  for (let offset = first; offset <= last; offset++) {
    if (maxX + offset >= view.x0 && minX + offset <= view.x1) offsets.push(offset)
  }
  return offsets
}

/** Píxeles de un punto de Mercator en la vista, desplazado `offset` mundos. */
function toPixel(grid: RasterGrid, x: number, y: number, offset: number): [number, number] {
  const { view } = grid
  return [
    ((x + offset - view.x0) / (view.x1 - view.x0)) * view.width,
    ((y - view.y0) / (view.y1 - view.y0)) * view.height,
  ]
}

/** Las celdas cuyo centro cae dentro de algún polígono (par-impar con sus huecos). */
function fillPolygons(polygons: MercatorPolygon[], grid: RasterGrid): Uint8Array {
  const filled = new Uint8Array(grid.columns * grid.rows)
  for (const polygon of polygons) {
    for (const offset of worldOffsets(grid.view, polygon.minX, polygon.maxX)) {
      fillPolygon(filled, polygon, grid, offset)
    }
  }
  return filled
}

function fillPolygon(
  filled: Uint8Array,
  polygon: MercatorPolygon,
  grid: RasterGrid,
  offset: number,
): void {
  const crossings: number[][] = Array.from({ length: grid.rows }, () => [])
  for (const ring of polygon.rings) addRingCrossings(crossings, ring, grid, offset)
  crossings.forEach((xs, row) => {
    if (xs.length < 2) return
    xs.sort((a, b) => a - b)
    for (let index = 0; index + 1 < xs.length; index += 2) {
      fillSpan(filled, grid, row, xs[index] ?? 0, xs[index + 1] ?? 0)
    }
  })
}

/** Dónde corta cada lado del anillo la recta horizontal del centro de cada fila. */
function addRingCrossings(
  crossings: number[][],
  ring: MercatorLine,
  grid: RasterGrid,
  offset: number,
): void {
  const points = ring.length / 2
  for (let index = 0; index < points; index++) {
    const next = (index + 1) % points
    const [ax, ay] = toPixel(grid, ring[index * 2] ?? 0, ring[index * 2 + 1] ?? 0, offset)
    const [bx, by] = toPixel(grid, ring[next * 2] ?? 0, ring[next * 2 + 1] ?? 0, offset)
    if (ay === by) continue
    // Filas cuyo centro está en [min, max): así un vértice no cuenta dos veces.
    const first = Math.max(0, Math.ceil(Math.min(ay, by) / grid.cell - 0.5))
    const last = Math.min(grid.rows - 1, Math.ceil(Math.max(ay, by) / grid.cell - 0.5) - 1)
    for (let row = first; row <= last; row++) {
      const y = (row + 0.5) * grid.cell
      crossings[row]?.push(ax + ((y - ay) * (bx - ax)) / (by - ay))
    }
  }
}

function fillSpan(
  filled: Uint8Array,
  grid: RasterGrid,
  row: number,
  from: number,
  to: number,
): void {
  const first = Math.max(0, Math.ceil(from / grid.cell - 0.5))
  const last = Math.min(grid.columns - 1, Math.ceil(to / grid.cell - 0.5) - 1)
  for (let column = first; column <= last; column++) filled[row * grid.columns + column] = 1
}

/** Las celdas a menos de `width` metros de alguna línea de la costa. */
function coastBand(lines: MercatorLine[], width: number, grid: RasterGrid): Uint8Array {
  const band = new Uint8Array(grid.columns * grid.rows)
  // Una línea algo fuera de la vista aún puede meter su franja dentro: se mira con una vista de margen.
  const margin = grid.view.x1 - grid.view.x0
  for (const line of lines) {
    for (const offset of worldOffsets(
      grid.view,
      lineMinX(line) - margin,
      lineMaxX(line) + margin,
    )) {
      markLine(band, line, width, grid, offset)
    }
  }
  return band
}

function markLine(
  band: Uint8Array,
  line: MercatorLine,
  width: number,
  grid: RasterGrid,
  offset: number,
): void {
  const pixelsPerUnit = grid.view.width / (grid.view.x1 - grid.view.x0)
  let [ax, ay] = toPixel(grid, line[0] ?? 0, line[1] ?? 0, offset)
  let mercatorY = line[1] ?? 0
  const points = line.length / 2
  for (let index = 1; index < points; index++) {
    const nextY = line[index * 2 + 1] ?? 0
    const [bx, by] = toPixel(grid, line[index * 2] ?? 0, nextY, offset)
    // Vértices a menos de una celda del anterior no cambian la franja: se saltan, salvo el último.
    if (Math.hypot(bx - ax, by - ay) < grid.cell && index < points - 1) continue
    const radius = metersToPixels(width, (mercatorY + nextY) / 2, pixelsPerUnit)
    markCapsule(band, grid, [ax, ay, bx, by], radius)
    ax = bx
    ay = by
    mercatorY = nextY
  }
}

/** Metros a píxeles en la latitud de un punto de Mercator: Mercator estira por `1 / cos(lat)`. */
function metersToPixels(meters: number, mercatorY: number, pixelsPerUnit: number): number {
  const [, lat] = fromMercator({ x: 0, y: mercatorY })
  return (meters / (EARTH_CIRCUMFERENCE * Math.cos((lat * Math.PI) / 180))) * pixelsPerUnit
}

/** Marca las celdas cuyo centro está a menos de `radius` píxeles del segmento. */
function markCapsule(
  band: Uint8Array,
  grid: RasterGrid,
  [ax, ay, bx, by]: [number, number, number, number],
  radius: number,
): void {
  const firstColumn = Math.max(0, Math.floor((Math.min(ax, bx) - radius) / grid.cell))
  const lastColumn = Math.min(grid.columns - 1, Math.floor((Math.max(ax, bx) + radius) / grid.cell))
  const firstRow = Math.max(0, Math.floor((Math.min(ay, by) - radius) / grid.cell))
  const lastRow = Math.min(grid.rows - 1, Math.floor((Math.max(ay, by) + radius) / grid.cell))
  const dx = bx - ax
  const dy = by - ay
  const lengthSquared = dx * dx + dy * dy
  for (let row = firstRow; row <= lastRow; row++) {
    const y = (row + 0.5) * grid.cell
    for (let column = firstColumn; column <= lastColumn; column++) {
      const x = (column + 0.5) * grid.cell
      const t = lengthSquared === 0 ? 0 : ((x - ax) * dx + (y - ay) * dy) / lengthSquared
      const along = Math.max(0, Math.min(1, t))
      const distance = Math.hypot(x - (ax + along * dx), y - (ay + along * dy))
      if (distance <= radius) band[row * grid.columns + column] = 1
    }
  }
}

function lineMinX(line: MercatorLine): number {
  let min = Number.POSITIVE_INFINITY
  for (let index = 0; index < line.length; index += 2) min = Math.min(min, line[index] ?? min)
  return min
}

function lineMaxX(line: MercatorLine): number {
  let max = Number.NEGATIVE_INFINITY
  for (let index = 0; index < line.length; index += 2) max = Math.max(max, line[index] ?? max)
  return max
}

function intersect(target: Uint8Array, other: Uint8Array): void {
  for (let index = 0; index < target.length; index++) {
    if (other[index] !== 1) target[index] = 0
  }
}

function subtract(target: Uint8Array, other: Uint8Array): void {
  for (let index = 0; index < target.length; index++) {
    if (other[index] === 1) target[index] = 0
  }
}
