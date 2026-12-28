/**
 * Cálculo de la rosa de vientos: de las observaciones (dirección y
 * velocidad) a la frecuencia de cada clase de velocidad en cada rumbo.
 * Funciones puras, sin dependencias de la gráfica.
 */

/** Unidad de las velocidades. */
export type WindSpeedUnit = 'm/s' | 'km/h'

/** Una observación de viento. */
export interface WindObservation {
  /** De dónde viene el viento, en grados desde el norte en el sentido de las agujas del reloj (0–360). */
  direction: number | null
  /** Velocidad, en la unidad de la gráfica. */
  speed: number | null
}

/** La rosa ya calculada: lo que dibuja `GBWindRoseChart`. */
export interface WindRoseTable {
  /**
   * % del tiempo de cada clase de velocidad (filas, en el orden de las
   * clases) en cada rumbo (columnas, desde el norte en el sentido de las
   * agujas del reloj). Con las calmas, todo suma 100.
   */
  frequencies: number[][]
  /** % de calmas. @default 0 */
  calm?: number
}

/** Opciones de `windRoseTable`. */
export interface WindRoseOptions {
  /** Rumbos en que se reparte el círculo. @default 16 */
  sectors?: number
  /** Límite inferior de cada clase de velocidad, de menor a mayor. @default [0, 2, 4, 6, 8, 10] (m/s) */
  speedClasses?: readonly number[]
  /** Por debajo de esta velocidad, calma: no cuenta en ningún rumbo. @default 0.5 (m/s) */
  calm?: number
}

/** El resultado de `windRoseTable`: la tabla, con las calmas y cuántas observaciones válidas había. */
export interface WindRoseResult extends WindRoseTable {
  calm: number
  /** Observaciones válidas (con velocidad, y con dirección si no son calma). */
  count: number
}

/** Clases de velocidad por defecto (límite inferior de cada una), por unidad. */
export const WIND_SPEED_CLASSES: Record<WindSpeedUnit, readonly number[]> = {
  'm/s': [0, 2, 4, 6, 8, 10],
  'km/h': [0, 10, 20, 30, 40, 50],
}

/** Umbral de calma por defecto, por unidad (0,5 m/s ≈ 2 km/h). */
export const WIND_CALM: Record<WindSpeedUnit, number> = { 'm/s': 0.5, 'km/h': 2 }

const DEFAULT_SECTORS = 16
const FULL_TURN = 360
const PERCENT = 100

/**
 * El rumbo (0 = norte) de una dirección en un círculo de `sectors` rumbos:
 * cada rumbo está centrado en su dirección, así que el norte va de −11,25°
 * a 11,25° con 16 rumbos.
 *
 * @param direction - Grados desde el norte (cualquier valor: se lleva a 0–360).
 * @param sectors - Rumbos del círculo.
 * @returns El índice del rumbo, de 0 a `sectors − 1`.
 */
export function windSector(direction: number, sectors: number): number {
  const width = FULL_TURN / sectors
  const angle = ((direction % FULL_TURN) + FULL_TURN) % FULL_TURN
  return Math.floor((angle + width / 2) / width) % sectors
}

/**
 * La clase de una velocidad: la última cuyo límite inferior no la supera.
 *
 * @param speed - La velocidad.
 * @param classes - Límites inferiores de las clases, de menor a mayor.
 * @returns El índice de la clase (0 si queda por debajo de todas).
 */
export function speedClassIndex(speed: number, classes: readonly number[]): number {
  let index = 0
  classes.forEach((lower, i) => {
    if (speed >= lower) index = i
  })
  return index
}

/**
 * Calcula la rosa de vientos: el % del tiempo de cada clase de velocidad
 * en cada rumbo, y el de calmas. Cada observación válida pesa lo mismo; las
 * calmas (velocidad por debajo de `calm`) no tienen rumbo, y se descartan
 * las observaciones sin velocidad, con velocidad negativa o, si no son
 * calma, sin dirección.
 *
 * @param observations - Las observaciones (dirección y velocidad).
 * @param options - Rumbos, clases de velocidad y umbral de calma.
 * @returns Las frecuencias (%) por clase y rumbo, las calmas (%) y las observaciones válidas.
 */
export function windRoseTable(
  observations: readonly WindObservation[],
  options: WindRoseOptions = {},
): WindRoseResult {
  const sectors = Math.max(1, Math.round(options.sectors ?? DEFAULT_SECTORS))
  const classes = options.speedClasses?.length ? options.speedClasses : WIND_SPEED_CLASSES['m/s']
  const threshold = options.calm ?? WIND_CALM['m/s']
  const counts = classes.map(() => new Array<number>(sectors).fill(0))
  let calms = 0
  let count = 0
  for (const { direction, speed } of observations) {
    if (!isValidNumber(speed) || speed < 0) continue
    if (speed < threshold) {
      calms++
      count++
      continue
    }
    if (!isValidNumber(direction)) continue
    const row = counts[speedClassIndex(speed, classes)]
    const sector = windSector(direction, sectors)
    if (row) row[sector] = (row[sector] ?? 0) + 1
    count++
  }
  function share(value: number): number {
    return count ? (value / count) * PERCENT : 0
  }
  return {
    frequencies: counts.map((row) => row.map(share)),
    calm: share(calms),
    count,
  }
}

function isValidNumber(value: number | null | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}
