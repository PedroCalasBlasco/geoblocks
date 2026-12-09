import type {
  VectorFieldDirection,
  VectorFieldGradient,
  VectorFieldGrid,
  VectorFieldImage,
  VectorFieldOptions,
  VectorFieldRecord,
  VectorFieldThreshold,
} from '@/map/types/layers'
import type { PreparedFieldMask } from './fieldMask'
import {
  SPEED_BAND,
  applyThreshold,
  bandRanges,
  parseBands,
  toFloats,
  vectorsFromDirection,
  vectorsFromGradient,
  type FieldBands,
} from './vectorFieldBands'

/**
 * Campos de vectores (capa `'vectorfield'`): leer los formatos de entrada a
 * una rejilla común, muestrear la velocidad en cualquier punto y pasar de
 * grados a Mercator. Todo es independiente del motor de mapas.
 */

/** Lo que cambia cómo se lee una rejilla: dirección por grados y umbral de una banda. */
export interface VectorFieldSettings {
  /** La dirección sale de una banda de grados (`VectorFieldOptions.direction`). */
  direction?: VectorFieldDirection
  /** El campo es el gradiente de una banda (`VectorFieldOptions.gradient`). */
  gradient?: VectorFieldGradient
  /** Las celdas que no lo pasan quedan sin dato (`VectorFieldMask.threshold`). */
  threshold?: VectorFieldThreshold
}

/** Rejilla lista para muestrear: los formatos de entrada acaban aquí. */
export interface VectorField {
  west: number
  south: number
  east: number
  north: number
  width: number
  height: number
  /** Componentes de cada celda, fila a fila desde el norte; `NaN` sin dato. */
  u: Float32Array
  v: Float32Array
  /** Si da la vuelta al mundo en longitud: entonces se muestrea también más allá del borde. */
  isGlobal: boolean
  /** La mayor velocidad de la rejilla, para repartir los colores. */
  maxSpeed: number
  /** Las bandas con nombre (`VectorFieldGrid.values`), en el mismo orden que `u`. */
  bands: FieldBands
  /** `[mín, máx]` de cada banda y de `speed` (`[0, maxSpeed]`), para repartir los colores. */
  ranges: Record<string, [number, number]>
  /** La máscara geométrica ya en Mercator, o `null` (la pone quien carga la capa). */
  mask: PreparedFieldMask | null
}

/**
 * Lo que cambia cómo se lee la rejilla, sacado de las opciones de la capa:
 * la dirección por grados, el gradiente y el umbral de la máscara.
 *
 * @param options - Las opciones de la capa `'vectorfield'`.
 * @returns Los ajustes para {@link parseVectorField} y {@link decodeVectorFieldImage}.
 */
export function vectorFieldSettings(
  options: Pick<VectorFieldOptions, 'direction' | 'gradient' | 'mask'>,
): VectorFieldSettings {
  return {
    direction: options.direction,
    gradient: options.gradient,
    threshold: options.mask?.threshold,
  }
}

/** Un punto en Mercator normalizado: `x` e `y` de 0 a 1 en todo el mundo (y hacia el sur). */
export interface MercatorPoint {
  x: number
  y: number
}

/** Parámetros de grib2json de las dos componentes. */
const GRIB_U = 2
const GRIB_V = 3
/** Latitud máxima de Web Mercator. */
const MAX_LATITUDE = 85.051129
/** Margen con que una rejilla de 360° cuenta como global (la última columna no repite la primera). */
const GLOBAL_TOLERANCE = 1e-6
/** Valor del canal alfa de un píxel sin dato en un PNG codificado. */
const TRANSPARENT = 0

/**
 * Lee la rejilla de un campo de vectores: el formato propio
 * ({@link VectorFieldGrid}) o los dos registros de grib2json.
 *
 * @param data - El JSON ya leído.
 * @param settings - Dirección por grados y umbral, si los hay.
 * @returns La rejilla lista para muestrear.
 * @throws Si no es ninguno de los dos formatos, si los tamaños no cuadran o si
 *   falta una banda que piden `settings`.
 */
export function parseVectorField(data: unknown, settings: VectorFieldSettings = {}): VectorField {
  if (Array.isArray(data)) return fromRecords(data as VectorFieldRecord[], settings)
  if (isGrid(data)) return fromGrid(data, settings)
  throw new Error(
    'El campo de vectores tiene que ser una rejilla { bbox, width, height, u, v } o los registros de grib2json.',
  )
}

/**
 * La rejilla de un PNG codificado, a partir de sus píxeles (RGBA).
 *
 * @param pixels - Los píxeles, cuatro valores por píxel, fila a fila desde arriba.
 * @param width - Ancho de la imagen.
 * @param height - Alto de la imagen.
 * @param image - El `bbox`, los rangos de `u` y `v` y la banda del canal azul.
 * @param settings - Dirección por grados y umbral, si los hay.
 * @returns La rejilla lista para muestrear.
 */
export function decodeVectorFieldImage(
  pixels: ArrayLike<number>,
  width: number,
  height: number,
  image: Pick<VectorFieldImage, 'bbox' | 'u' | 'v' | 'blue'>,
  settings: VectorFieldSettings = {},
): VectorField {
  const size = width * height
  const u: (number | null)[] = new Array<number | null>(size)
  const v: (number | null)[] = new Array<number | null>(size)
  const blue: (number | null)[] = new Array<number | null>(size)
  for (let index = 0; index < size; index++) {
    const offset = index * 4
    const hasData = (pixels[offset + 3] ?? TRANSPARENT) !== TRANSPARENT
    u[index] = hasData ? scaleByte(pixels[offset] ?? 0, image.u) : null
    v[index] = hasData ? scaleByte(pixels[offset + 1] ?? 0, image.v) : null
    blue[index] =
      hasData && image.blue ? scaleByte(pixels[offset + 2] ?? 0, image.blue.range) : null
  }
  const values = image.blue ? { [image.blue.band]: blue } : undefined
  return fromGrid({ bbox: image.bbox, width, height, u, v, values }, settings)
}

/**
 * La velocidad del campo en un punto, interpolada entre las cuatro celdas
 * vecinas.
 *
 * @param field - La rejilla.
 * @param lng - Longitud, en grados.
 * @param lat - Latitud, en grados.
 * @returns `[u, v]`, o `null` fuera de la rejilla o sin dato en alguna vecina.
 */
export function sampleVectorField(
  field: VectorField,
  lng: number,
  lat: number,
): [number, number] | null {
  const cell = cellAt(field, lng, lat)
  if (!cell) return null
  const u = bilinear(field.u, field.width, cell)
  const v = bilinear(field.v, field.width, cell)
  return Number.isNaN(u) || Number.isNaN(v) ? null : [u, v]
}

/**
 * El valor de una banda en un punto, interpolado entre las cuatro celdas
 * vecinas. `speed` es la velocidad que sale de `u` y `v`.
 *
 * @param field - La rejilla.
 * @param band - Nombre de la banda, o `speed`.
 * @param lng - Longitud, en grados.
 * @param lat - Latitud, en grados.
 * @returns El valor, o `null` fuera de la rejilla, sin dato o si la banda no existe.
 */
export function sampleFieldBand(
  field: VectorField,
  band: string,
  lng: number,
  lat: number,
): number | null {
  if (band === SPEED_BAND) {
    const velocity = sampleVectorField(field, lng, lat)
    return velocity ? Math.hypot(velocity[0], velocity[1]) : null
  }
  const values = field.bands[band]
  const cell = values ? cellAt(field, lng, lat) : null
  if (!values || !cell) return null
  const value = bilinear(values, field.width, cell)
  return Number.isNaN(value) ? null : value
}

/** Si el campo tiene una banda con ese nombre (o es `speed`). */
export function hasFieldBand(field: VectorField, band: string): boolean {
  return band === SPEED_BAND || band in field.bands
}

/**
 * Grados a Mercator normalizado (el mundo entero de 0 a 1, `y` hacia el sur),
 * como Web Mercator con la latitud recortada a ±85,05°.
 *
 * @param lng - Longitud, en grados.
 * @param lat - Latitud, en grados.
 */
export function toMercator(lng: number, lat: number): MercatorPoint {
  const clamped = Math.max(-MAX_LATITUDE, Math.min(MAX_LATITUDE, lat))
  const sin = Math.sin((clamped * Math.PI) / 180)
  return {
    x: (lng + 180) / 360,
    y: 0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI),
  }
}

/**
 * Mercator normalizado a grados: la inversa de {@link toMercator}.
 *
 * @param point - El punto.
 * @returns `[longitud, latitud]`.
 */
export function fromMercator(point: MercatorPoint): [number, number] {
  const lng = point.x * 360 - 180
  const lat = (Math.atan(Math.sinh(Math.PI * (1 - 2 * point.y))) * 180) / Math.PI
  return [lng, lat]
}

function fromRecords(records: VectorFieldRecord[], settings: VectorFieldSettings): VectorField {
  const u = records.find((record) => record.header?.parameterNumber === GRIB_U)
  const v = records.find((record) => record.header?.parameterNumber === GRIB_V)
  if (!u || !v) {
    throw new Error('Los registros de grib2json tienen que traer u (parameterNumber 2) y v (3).')
  }
  const { nx, ny, lo1, la1, dx, dy } = u.header
  return fromGrid(
    {
      bbox: [lo1, la1 - (ny - 1) * dy, lo1 + (nx - 1) * dx, la1],
      width: nx,
      height: ny,
      u: u.data,
      v: v.data,
    },
    settings,
  )
}

function fromGrid(grid: VectorFieldGrid, settings: VectorFieldSettings): VectorField {
  const { width, height } = grid
  const [west, south, east, north] = grid.bbox
  if (!(Number.isInteger(width) && Number.isInteger(height) && width >= 2 && height >= 2)) {
    throw new Error('La rejilla del campo de vectores necesita al menos 2 × 2 celdas.')
  }
  if (!(east > west && north > south)) {
    throw new Error(
      'El bbox del campo de vectores es [oeste, sur, este, norte], con este > oeste y norte > sur.',
    )
  }
  const bands = parseBands(grid.values, width * height)
  const { u, v } = vectorsOf(grid, bands, settings)
  if (settings.threshold) applyThreshold(u, v, bands, settings.threshold)
  const step = (east - west) / (width - 1)
  const maxSpeed = maxSpeedOf(u, v)
  return {
    west,
    south,
    east,
    north,
    width,
    height,
    u,
    v,
    isGlobal: east - west + step >= 360 - GLOBAL_TOLERANCE,
    maxSpeed,
    bands,
    ranges: { ...bandRanges(bands), [SPEED_BAND]: [0, maxSpeed] },
    mask: null,
  }
}

/** `u` y `v` de la rejilla, de una banda de grados o del gradiente de una banda. */
function vectorsOf(
  grid: VectorFieldGrid,
  bands: FieldBands,
  settings: VectorFieldSettings,
): { u: Float32Array; v: Float32Array } {
  if (settings.direction && settings.gradient) {
    throw new Error(
      'El campo de vectores sale de una banda de grados (`direction`) o del gradiente de una ' +
        'banda (`gradient`), no de las dos.',
    )
  }
  if (settings.direction) return vectorsFromDirection(bands, settings.direction)
  if (settings.gradient) {
    const [west, south, east, north] = grid.bbox
    const extent = { west, south, east, north, width: grid.width, height: grid.height }
    return vectorsFromGradient(bands, settings.gradient, extent)
  }
  return componentsOf(grid, grid.width * grid.height)
}

/** `u` y `v` de la rejilla, que son obligatorios si la dirección no sale de una banda. */
function componentsOf(grid: VectorFieldGrid, size: number): { u: Float32Array; v: Float32Array } {
  if (!grid.u || !grid.v) {
    throw new Error(
      'La rejilla del campo de vectores necesita u y v, `direction` con una banda de grados o ' +
        '`gradient` con una banda escalar.',
    )
  }
  if (grid.u.length !== size || grid.v.length !== size) {
    throw new Error(`La rejilla del campo de vectores necesita ${size} valores de u y de v.`)
  }
  return { u: toFloats(grid.u), v: toFloats(grid.v) }
}

function isGrid(data: unknown): data is VectorFieldGrid {
  if (typeof data !== 'object' || data === null) return false
  const grid = data as Partial<VectorFieldGrid>
  const hasComponents = Array.isArray(grid.u) && Array.isArray(grid.v)
  const hasValues = typeof grid.values === 'object' && grid.values !== null
  return Array.isArray(grid.bbox) && (hasComponents || hasValues)
}

/** La celda (con su posición dentro) en que cae un punto. */
interface CellPosition {
  column0: number
  column1: number
  row0: number
  row1: number
  tx: number
  ty: number
}

function cellAt(field: VectorField, lng: number, lat: number): CellPosition | null {
  const column = columnOf(field, lng)
  const row = ((field.north - lat) / (field.north - field.south || 1)) * (field.height - 1)
  if (column === null || !(row >= 0 && row <= field.height - 1)) return null
  const column0 = Math.floor(column)
  const row0 = Math.min(Math.floor(row), Math.max(field.height - 2, 0))
  const column1 = field.isGlobal
    ? (column0 + 1) % field.width
    : Math.min(column0 + 1, field.width - 1)
  const row1 = Math.min(row0 + 1, field.height - 1)
  return { column0, column1, row0, row1, tx: column - column0, ty: row - row0 }
}

/** La columna (con decimales) de una longitud, o `null` fuera de la rejilla. */
function columnOf(field: VectorField, lng: number): number | null {
  const span = field.east - field.west
  const step = span / (field.width - 1)
  if (field.isGlobal) {
    const offset = (((lng - field.west) % 360) + 360) % 360
    return offset / step
  }
  const column = ((lng - field.west) / span) * (field.width - 1)
  return column >= 0 && column <= field.width - 1 ? column : null
}

function bilinear(values: Float32Array, width: number, cell: CellPosition): number {
  const { column0, column1, row0, row1, tx, ty } = cell
  const corners: [number, number, number][] = [
    [column0, row0, (1 - tx) * (1 - ty)],
    [column1, row0, tx * (1 - ty)],
    [column0, row1, (1 - tx) * ty],
    [column1, row1, tx * ty],
  ]
  // Una vecina que no pesa no cuenta: en el borde de la rejilla, o en el
  // punto exacto de una celda junto a otra sin dato.
  return corners.reduce(
    (sum, [column, row, weight]) =>
      weight === 0 ? sum : sum + (values[row * width + column] ?? Number.NaN) * weight,
    0,
  )
}

function maxSpeedOf(u: Float32Array, v: Float32Array): number {
  let max = 0
  for (let index = 0; index < u.length; index++) {
    const speed = Math.hypot(u[index] ?? 0, v[index] ?? 0)
    if (speed > max) max = speed
  }
  return max
}

function scaleByte(byte: number, [min, max]: [number, number]): number {
  return min + (byte / 255) * (max - min)
}
