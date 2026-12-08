import type { VectorFieldGrid, VectorFieldImage, VectorFieldRecord } from '@/map/types/layers'

/**
 * Campos de vectores (capa `'vectorfield'`): leer los formatos de entrada a
 * una rejilla común, muestrear la velocidad en cualquier punto y pasar de
 * grados a Mercator. Todo es independiente del motor de mapas.
 */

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
 * @returns La rejilla lista para muestrear.
 * @throws Si no es ninguno de los dos formatos, o si los tamaños no cuadran.
 */
export function parseVectorField(data: unknown): VectorField {
  if (Array.isArray(data)) return fromRecords(data as VectorFieldRecord[])
  if (isGrid(data)) return fromGrid(data)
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
 * @param image - El `bbox` y los rangos de `u` y `v`.
 * @returns La rejilla lista para muestrear.
 */
export function decodeVectorFieldImage(
  pixels: ArrayLike<number>,
  width: number,
  height: number,
  image: Pick<VectorFieldImage, 'bbox' | 'u' | 'v'>,
): VectorField {
  const size = width * height
  const u: (number | null)[] = new Array<number | null>(size)
  const v: (number | null)[] = new Array<number | null>(size)
  for (let index = 0; index < size; index++) {
    const offset = index * 4
    const hasData = (pixels[offset + 3] ?? TRANSPARENT) !== TRANSPARENT
    u[index] = hasData ? scaleByte(pixels[offset] ?? 0, image.u) : null
    v[index] = hasData ? scaleByte(pixels[offset + 1] ?? 0, image.v) : null
  }
  return fromGrid({ bbox: image.bbox, width, height, u, v })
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
  const column = columnOf(field, lng)
  const row = ((field.north - lat) / (field.north - field.south || 1)) * (field.height - 1)
  if (column === null || !(row >= 0 && row <= field.height - 1)) return null
  const column0 = Math.floor(column)
  const row0 = Math.min(Math.floor(row), Math.max(field.height - 2, 0))
  const column1 = field.isGlobal
    ? (column0 + 1) % field.width
    : Math.min(column0 + 1, field.width - 1)
  const row1 = Math.min(row0 + 1, field.height - 1)
  const tx = column - column0
  const ty = row - row0
  const u = bilinear(field.u, field.width, column0, column1, row0, row1, tx, ty)
  const v = bilinear(field.v, field.width, column0, column1, row0, row1, tx, ty)
  return Number.isNaN(u) || Number.isNaN(v) ? null : [u, v]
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

function fromRecords(records: VectorFieldRecord[]): VectorField {
  const u = records.find((record) => record.header?.parameterNumber === GRIB_U)
  const v = records.find((record) => record.header?.parameterNumber === GRIB_V)
  if (!u || !v) {
    throw new Error('Los registros de grib2json tienen que traer u (parameterNumber 2) y v (3).')
  }
  const { nx, ny, lo1, la1, dx, dy } = u.header
  return fromGrid({
    bbox: [lo1, la1 - (ny - 1) * dy, lo1 + (nx - 1) * dx, la1],
    width: nx,
    height: ny,
    u: u.data,
    v: v.data,
  })
}

function fromGrid(grid: VectorFieldGrid): VectorField {
  const { width, height } = grid
  const [west, south, east, north] = grid.bbox
  if (!(Number.isInteger(width) && Number.isInteger(height) && width >= 2 && height >= 2)) {
    throw new Error('La rejilla del campo de vectores necesita al menos 2 × 2 celdas.')
  }
  if (grid.u.length !== width * height || grid.v.length !== width * height) {
    throw new Error(
      `La rejilla del campo de vectores necesita ${width * height} valores de u y de v.`,
    )
  }
  if (!(east > west && north > south)) {
    throw new Error(
      'El bbox del campo de vectores es [oeste, sur, este, norte], con este > oeste y norte > sur.',
    )
  }
  const u = toFloats(grid.u)
  const v = toFloats(grid.v)
  const step = (east - west) / (width - 1)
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
    maxSpeed: maxSpeedOf(u, v),
  }
}

function isGrid(data: unknown): data is VectorFieldGrid {
  if (typeof data !== 'object' || data === null) return false
  const grid = data as Partial<VectorFieldGrid>
  return Array.isArray(grid.bbox) && Array.isArray(grid.u) && Array.isArray(grid.v)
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

function bilinear(
  values: Float32Array,
  width: number,
  column0: number,
  column1: number,
  row0: number,
  row1: number,
  tx: number,
  ty: number,
): number {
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

function toFloats(values: (number | null)[]): Float32Array {
  return Float32Array.from(values, (value) =>
    typeof value === 'number' && Number.isFinite(value) ? value : Number.NaN,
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
