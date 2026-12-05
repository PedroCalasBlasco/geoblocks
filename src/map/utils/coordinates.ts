import type { LatLng } from '@/map/types/map'
import { defined } from '@/core/utils/defined'
import { formatNumber } from '@/core/utils/format'

/**
 * Lectura y escritura de coordenadas geográficas como texto: lo que escribe
 * un usuario en un campo («40.4168, -3.7038», «40°25'0.5"N 3°42'13.7"O») y lo
 * que muestra un widget (decimal o grados, minutos y segundos).
 */

/** Orden de los dos valores cuando el texto no lleva hemisferios (N/S/E/O). */
export type CoordinateOrder = 'lat-lng' | 'lng-lat'

/** Por qué no se pudo leer un texto como coordenadas. */
export type CoordinateParseError = 'empty' | 'format' | 'latitude-range' | 'longitude-range'

/** Resultado de {@link parseCoordinates}. */
export type CoordinateParseResult =
  { ok: true; value: LatLng } | { ok: false; error: CoordinateParseError }

/** Eje de una coordenada suelta. */
export type CoordinateAxis = 'latitude' | 'longitude'

/** Por qué no se pudo leer una latitud o una longitud suelta. */
export type CoordinateAxisError =
  /** El texto está vacío. */
  | 'empty'
  /** No es un número ni unos grados. */
  | 'format'
  /** Lleva el hemisferio del otro eje (E/O en una latitud, N/S en una longitud). */
  | 'hemisphere'
  /** Se sale de ±90 (latitud) o ±180 (longitud). */
  | 'range'

/** Resultado de {@link parseCoordinate}. */
export type CoordinateAxisResult =
  { ok: true; value: number } | { ok: false; error: CoordinateAxisError }

/** Cómo escribir una coordenada. */
export type CoordinateFormat =
  /** Decimal con signo: `40,41680` y `-3,70380`. */
  | 'signed'
  /** Decimal con hemisferio: `40,41680° N` y `3,70380° O`. */
  | 'decimal'
  /** Grados, minutos y segundos: `40° 25′ 0,5″ N` y `3° 42′ 13,7″ O`. */
  | 'dms'

/** Letras de los cuatro hemisferios. */
export interface HemisphereLabels {
  north: string
  south: string
  east: string
  west: string
}

/** Opciones de {@link formatCoordinates}. */
export interface FormatCoordinatesOptions {
  /** @default 'decimal' */
  format?: CoordinateFormat
  /**
   * Decimales: de los grados en `'signed'` y `'decimal'` (5 ≈ 1 m), de los
   * segundos en `'dms'` (1 ≈ 3 m). @default 5 en decimal, 1 en GMS
   */
  precision?: number
  /** Locale de Intl para los números. @default 'es-ES' */
  locale?: string
  /** Letras de los hemisferios, para traducirlas (en inglés, W). @default N, S, E, O */
  hemispheres?: HemisphereLabels
}

const DEFAULT_HEMISPHERES: HemisphereLabels = { north: 'N', south: 'S', east: 'E', west: 'O' }
const DEFAULT_DECIMAL_PRECISION = 5
const DEFAULT_DMS_PRECISION = 1
const MAX_LATITUDE = 90
const MAX_LONGITUDE = 180
const MINUTES_PER_DEGREE = 60
const SECONDS_PER_DEGREE = 3600
const NBSP = ' '

/** Un número con coma o punto decimal. */
const NUMBER = String.raw`\d+(?:[.,]\d+)?`
const NUMBER_RE = new RegExp(NUMBER, 'g')
/** Un número decimal con signo opcional (formato sin hemisferios ni símbolos). */
const SIGNED_NUMBER_RE = new RegExp(`-?${NUMBER}`, 'g')
/** Una coordenada en grados con símbolos: `-40°25'0.5"`. */
const DMS_PART_RE = new RegExp(
  String.raw`-?${NUMBER}\s*°\s*(?:${NUMBER}\s*'\s*)?(?:${NUMBER}\s*"\s*)?`,
  'g',
)
const HEMISPHERE_LETTERS = 'NSEWO'

interface ParsedPart {
  value: number
  hemisphere?: string
}

/** Unifica las variantes tipográficas de los símbolos (º, ′, ″, '') y pasa a mayúsculas. */
function normalize(text: string): string {
  return text.trim().toUpperCase().replace(/º/g, '°').replace(/′/g, "'").replace(/″|''/g, '"')
}

function toNumber(text: string): number {
  return Number(text.replace(',', '.'))
}

/** Divide el texto en los dos trozos de cada coordenada, o `null` si no son dos. */
function splitParts(text: string): string[] | null {
  let parts: string[] | null
  if (text.includes(';')) {
    parts = text.split(';')
  } else if (/[NSEWO]/.test(text)) {
    // Hemisferio detrás (40 25 N, 3 42 O) o delante (N 40 25, O 3 42).
    const isPrefix = HEMISPHERE_LETTERS.includes(text[0] ?? '')
    parts = text.match(isPrefix ? /[NSEWO][^NSEWO]+/g : /[^NSEWO]+[NSEWO]/g)
  } else if (text.includes('°')) {
    parts = text.match(DMS_PART_RE)
  } else {
    parts = text.match(SIGNED_NUMBER_RE)
    // Lo que no sean los dos números solo pueden ser separadores.
    if (text.replace(SIGNED_NUMBER_RE, '').replace(/[\s,]/g, '') !== '') return null
  }
  return parts?.length === 2 ? parts.map((part) => part.trim()) : null
}

/** Lee un trozo (`-40.5`, `40°25'0.5"N`, `N 40 25 0.5`) como grados decimales. */
function parsePart(part: string): ParsedPart | null {
  const hemispheres = part.match(/[NSEWO]/g) ?? []
  if (hemispheres.length > 1) return null
  const hemisphere = hemispheres[0]
  const isNegative = /^[NSEWO]?\s*-/.test(part)
  if (hemisphere && isNegative) return null
  // Fuera de números, signo, hemisferio, símbolos y separadores no puede haber nada.
  if (/[^\d.,\s°'"NSEWO-]/.test(part)) return null

  const numbers = (part.match(NUMBER_RE) ?? []).map(toNumber)
  const [degrees, minutes = 0, seconds = 0] = numbers
  if (degrees === undefined || numbers.length > 3) return null
  if (numbers.length > 1 && !Number.isInteger(degrees)) return null
  if (minutes >= MINUTES_PER_DEGREE || seconds >= MINUTES_PER_DEGREE) return null
  if (numbers.length > 2 && !Number.isInteger(minutes)) return null

  const magnitude = degrees + minutes / MINUTES_PER_DEGREE + seconds / SECONDS_PER_DEGREE
  const isSouthOrWest = hemisphere === 'S' || hemisphere === 'W' || hemisphere === 'O'
  return { value: isNegative || isSouthOrWest ? -magnitude : magnitude, hemisphere }
}

function isLatitudeHemisphere(hemisphere: string): boolean {
  return hemisphere === 'N' || hemisphere === 'S'
}

/** Asigna cada trozo a latitud o longitud: por su hemisferio si lo lleva, si no por `order`. */
function assignAxes(first: ParsedPart, second: ParsedPart, order: CoordinateOrder): LatLng | null {
  if (first.hemisphere && second.hemisphere) {
    const isFirstLat = isLatitudeHemisphere(first.hemisphere)
    if (isFirstLat === isLatitudeHemisphere(second.hemisphere)) return null
    return isFirstLat
      ? { lat: first.value, lng: second.value }
      : { lat: second.value, lng: first.value }
  }
  if (first.hemisphere || second.hemisphere) return null
  return order === 'lat-lng'
    ? { lat: first.value, lng: second.value }
    : { lat: second.value, lng: first.value }
}

/**
 * Lee unas coordenadas escritas por una persona. Acepta:
 * - decimal con punto o coma: `40.4168, -3.7038`, `40,4168 -3,7038`, `40.4168;-3.7038`;
 * - grados, minutos y segundos con hemisferio delante o detrás:
 *   `40°25'0.5"N 3°42'13.7"O`, `N 40 25 0.5, W 3 42 13.7`;
 * - grados con símbolos y signo: `40°25'0.5" -3°42'13.7"`.
 *
 * Con hemisferios, N/S marcan la latitud y E/O/W la longitud en cualquier
 * orden. Sin ellos manda `order`.
 *
 * @param text - El texto a leer.
 * @param order - Orden de los valores cuando no llevan hemisferio. @default 'lat-lng'
 * @returns Las coordenadas, o el motivo por el que no se pudieron leer.
 *
 * @example
 * ```ts
 * parseCoordinates('40°25\'0.5"N 3°42\'13.7"O') // { ok: true, value: { lat: 40.4168, lng: -3.7038 } }
 * parseCoordinates('95, 10') // { ok: false, error: 'latitude-range' }
 * ```
 */
export function parseCoordinates(
  text: string,
  order: CoordinateOrder = 'lat-lng',
): CoordinateParseResult {
  const normalized = normalize(text)
  if (!normalized) return { ok: false, error: 'empty' }

  const parts = splitParts(normalized)
  const first = parts && parsePart(defined(parts[0], 'trozo de las coordenadas'))
  const second = parts && parsePart(defined(parts[1], 'trozo de las coordenadas'))
  const value = first && second ? assignAxes(first, second, order) : null
  if (!value) return { ok: false, error: 'format' }

  if (Math.abs(value.lat) > MAX_LATITUDE) return { ok: false, error: 'latitude-range' }
  if (Math.abs(value.lng) > MAX_LONGITUDE) return { ok: false, error: 'longitude-range' }
  return { ok: true, value }
}

/**
 * Lee una latitud o una longitud suelta, como la escribe una persona en su
 * campo. Acepta cuatro formas, con punto o coma decimal:
 * - decimal con signo: `-40.4`;
 * - decimal con hemisferio: `40.4S` (también delante: `S 40.4`);
 * - grados con signo: `-30°20'`, `-30º20'15"`;
 * - grados con hemisferio: `30°20'S`.
 *
 * Con minutos o segundos hace falta el símbolo °: «40 3» o «40, 3» parecen
 * un par pegado en un solo campo, y se rechazan.
 *
 * El hemisferio tiene que ser del eje: N/S en la latitud, E/O/W en la
 * longitud. No se admite signo y hemisferio a la vez (`-40.4S` es ambiguo).
 *
 * @param text - El texto a leer.
 * @param axis - Si es una latitud o una longitud.
 * @returns Los grados decimales (negativos al sur y al oeste), o el motivo
 * por el que no se pudieron leer.
 *
 * @example
 * ```ts
 * parseCoordinate("30°20'S", 'latitude') // { ok: true, value: -30.3333… }
 * parseCoordinate('40.4E', 'latitude') // { ok: false, error: 'hemisphere' }
 * ```
 */
export function parseCoordinate(text: string, axis: CoordinateAxis): CoordinateAxisResult {
  const normalized = normalize(text)
  if (!normalized) return { ok: false, error: 'empty' }

  // Varios números sin ° («40, 3», «40 3») suelen ser un par pegado en un
  // solo campo, no 40° 3′: mejor avisar que leer otro sitio.
  const hasSeveralNumbers = (normalized.match(NUMBER_RE) ?? []).length > 1
  const part = hasSeveralNumbers && !normalized.includes('°') ? null : parsePart(normalized)
  if (!part) return { ok: false, error: 'format' }
  const isLatitude = axis === 'latitude'
  if (part.hemisphere && isLatitudeHemisphere(part.hemisphere) !== isLatitude) {
    return { ok: false, error: 'hemisphere' }
  }
  if (Math.abs(part.value) > (isLatitude ? MAX_LATITUDE : MAX_LONGITUDE)) {
    return { ok: false, error: 'range' }
  }
  return { ok: true, value: part.value }
}

function formatFixed(value: number, digits: number, locale: string): string {
  return formatNumber(value, {
    locale,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
}

/** Grados, minutos y segundos de un valor absoluto, arrastrando el redondeo (59,96″ → 1′). */
function toDms(value: number, precision: number): [number, number, number] {
  const factor = 10 ** precision
  const totalSeconds = Math.round(Math.abs(value) * SECONDS_PER_DEGREE * factor) / factor
  const degrees = Math.floor(totalSeconds / SECONDS_PER_DEGREE)
  const minutes = Math.floor((totalSeconds - degrees * SECONDS_PER_DEGREE) / MINUTES_PER_DEGREE)
  const seconds = totalSeconds - degrees * SECONDS_PER_DEGREE - minutes * MINUTES_PER_DEGREE
  return [degrees, minutes, seconds]
}

function formatAxis(
  value: number,
  positive: string,
  negative: string,
  options: Required<FormatCoordinatesOptions>,
): string {
  const { format, precision, locale } = options
  if (format === 'signed') return formatFixed(value, precision, locale)
  const hemisphere = value < 0 ? negative : positive
  if (format === 'decimal') {
    return `${formatFixed(Math.abs(value), precision, locale)}°${NBSP}${hemisphere}`
  }
  const [degrees, minutes, seconds] = toDms(value, precision)
  const secondsText = formatFixed(seconds, precision, locale)
  return `${degrees}°${NBSP}${minutes}′${NBSP}${secondsText}″${NBSP}${hemisphere}`
}

/**
 * Escribe unas coordenadas para mostrarlas. Devuelve la latitud y la
 * longitud por separado: cada widget decide cómo juntarlas.
 *
 * @param value - Las coordenadas.
 * @param options - Formato, decimales, locale y letras de los hemisferios.
 * @returns Los textos de la latitud y de la longitud.
 *
 * @example
 * ```ts
 * formatCoordinates({ lat: 40.4168, lng: -3.7038 }, { format: 'dms' })
 * // { lat: '40° 25′ 0,5″ N', lng: '3° 42′ 13,7″ O' }
 * ```
 */
export function formatCoordinates(
  value: LatLng,
  options: FormatCoordinatesOptions = {},
): { lat: string; lng: string } {
  const format = options.format ?? 'decimal'
  const resolved: Required<FormatCoordinatesOptions> = {
    format,
    precision:
      options.precision ?? (format === 'dms' ? DEFAULT_DMS_PRECISION : DEFAULT_DECIMAL_PRECISION),
    locale: options.locale ?? 'es-ES',
    hemispheres: options.hemispheres ?? DEFAULT_HEMISPHERES,
  }
  const { north, south, east, west } = resolved.hemispheres
  return {
    lat: formatAxis(value.lat, north, south, resolved),
    lng: formatAxis(value.lng, east, west, resolved),
  }
}
