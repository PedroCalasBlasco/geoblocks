import type {
  ElevationProfile,
  ElevationProfilePoint,
  ElevationProfileStats,
} from '@/map/types/ElevationProfileProps'
import type { LatLng, MapGraphic } from '@/map/types/map'
import { distance } from './geodesy'

/**
 * Lógica pura de `GBMapElevationProfile`: repartir puntos a lo largo de la
 * línea, montar el perfil con sus estadísticas y la geometría de la gráfica.
 */

/** Margen por encima y por debajo de las alturas en la gráfica, como fracción del rango. */
const DOMAIN_PADDING = 0.1
/** Margen mínimo en metros (un perfil llano no debe verse como una montaña). */
const MIN_DOMAIN_PADDING = 10

/** Grosor de la línea del perfil en el mapa, en píxeles. */
const LINE_WEIGHT = 3
/** Radio de los vértices al dibujar y del punto marcado, en píxeles. */
const VERTEX_RADIUS = 4
const ACTIVE_RADIUS = 7

/** Lo que pinta `GBMapElevationProfile` en el mapa. */
export interface ElevationGraphicsInput {
  /** Vértices de la línea que se está dibujando. */
  vertices: readonly LatLng[]
  /** Dónde está el cursor mientras se dibuja. */
  cursor: LatLng | null
  /** La línea del perfil, `[lng, lat][]`. */
  line: readonly [number, number][] | null
  /** El punto marcado en el perfil, `[lng, lat]`. */
  active: [number, number] | null
  /** Color concreto (el motor no entiende `var()`). */
  color: string
}

/** Los puntos repartidos a lo largo de una línea, con su distancia desde el inicio. */
export interface SampledLine {
  coordinates: LatLng[]
  /** Metros desde el inicio de cada punto. */
  distances: number[]
}

/** Geometría de la gráfica del perfil, en una caja de `width` × `height`. */
export interface ProfileChartPaths {
  /** El trazo del perfil (se corta donde no hay altura). */
  line: string
  /** El área bajo el perfil, cerrada contra el borde de abajo. */
  area: string
}

/**
 * Reparte `count` puntos a la misma distancia a lo largo de una línea, con
 * sus dos extremos. Dentro de cada tramo interpola en grados: los tramos de
 * una línea dibujada son cortos frente al radio de la Tierra, y la distancia
 * de cada punto sí se mide sobre la esfera.
 *
 * @param points - Vértices de la línea.
 * @param count - Cuántos puntos (al menos 2).
 * @returns Los puntos y su distancia desde el inicio; los vértices tal cual si la línea no tiene longitud.
 */
export function sampleLine(points: readonly LatLng[], count: number): SampledLine {
  const segments = segmentLengths(points)
  const total = segments.reduce((sum, length) => sum + length, 0)
  if (points.length < 2 || total === 0) {
    return { coordinates: [...points], distances: points.map(() => 0) }
  }
  const steps = Math.max(2, Math.round(count))
  const distances = Array.from({ length: steps }, (_, index) => (total * index) / (steps - 1))
  return { coordinates: distances.map((at) => pointAt(points, segments, at)), distances }
}

/**
 * Monta el perfil con las alturas que dio la función del proyecto.
 *
 * @param sampled - Los puntos repartidos ({@link sampleLine}).
 * @param elevations - La altura de cada punto, en el mismo orden.
 * @returns El perfil, con sus estadísticas.
 */
export function buildProfile(
  sampled: SampledLine,
  elevations: readonly (number | null)[],
): ElevationProfile {
  const points = sampled.coordinates.map<ElevationProfilePoint>((point, index) => ({
    distance: sampled.distances[index] ?? 0,
    elevation: toElevation(elevations[index]),
    coordinates: [point.lng, point.lat],
  }))
  return { points, stats: profileStats(points) }
}

/**
 * Longitud, alturas mínima y máxima y desniveles acumulados. Los puntos sin
 * altura se saltan: el desnivel se mide entre los que la tienen.
 *
 * @param points - Los puntos del perfil.
 * @returns El resumen.
 */
export function profileStats(points: readonly ElevationProfilePoint[]): ElevationProfileStats {
  const length = points.at(-1)?.distance ?? 0
  const values = points.flatMap((point) => (point.elevation === null ? [] : [point.elevation]))
  if (values.length === 0) return { length, min: null, max: null, gain: null, loss: null }
  let gain = 0
  let loss = 0
  values.forEach((value, index) => {
    const previous = values[index - 1]
    if (previous === undefined) return
    if (value > previous) gain += value - previous
    else loss += previous - value
  })
  return { length, min: Math.min(...values), max: Math.max(...values), gain, loss }
}

/**
 * Rango de alturas de la gráfica: el del perfil con un margen arriba y abajo.
 *
 * @param stats - Las estadísticas del perfil.
 * @returns `[mínimo, máximo]`, o `null` si no hay alturas.
 */
export function elevationDomain(stats: ElevationProfileStats): [number, number] | null {
  if (stats.min === null || stats.max === null) return null
  const padding = Math.max((stats.max - stats.min) * DOMAIN_PADDING, MIN_DOMAIN_PADDING)
  return [stats.min - padding, stats.max + padding]
}

/**
 * El trazo y el área del perfil en una caja de `width` × `height` (la y crece
 * hacia abajo, como en SVG).
 *
 * @param profile - El perfil.
 * @param width - Ancho de la caja.
 * @param height - Alto de la caja.
 * @returns Los dos `d` de SVG (vacíos si no hay alturas).
 */
export function profileChartPaths(
  profile: ElevationProfile,
  width: number,
  height: number,
): ProfileChartPaths {
  const domain = elevationDomain(profile.stats)
  const length = profile.stats.length
  if (!domain || length === 0) return { line: '', area: '' }
  const [low, high] = domain
  const runs: string[][] = [[]]
  for (const point of profile.points) {
    if (point.elevation === null) {
      runs.push([])
      continue
    }
    const x = round((point.distance / length) * width)
    const y = round(height - ((point.elevation - low) / (high - low)) * height)
    runs.at(-1)?.push(`${x},${y}`)
  }
  const filled = runs.filter((run) => run.length > 0)
  return {
    line: filled.map((run) => `M${run.join('L')}`).join(''),
    area: filled.map((run) => areaOf(run, height)).join(''),
  }
}

/**
 * El punto del perfil más cercano a una distancia.
 *
 * @param points - Los puntos del perfil (en orden de distancia).
 * @param at - Metros desde el inicio.
 * @returns Su índice, o `null` si no hay puntos.
 */
export function nearestPointIndex(
  points: readonly ElevationProfilePoint[],
  at: number,
): number | null {
  if (points.length === 0) return null
  let best = 0
  points.forEach((point, index) => {
    const current = points[best]
    if (current && Math.abs(point.distance - at) < Math.abs(current.distance - at)) best = index
  })
  return best
}

function segmentLengths(points: readonly LatLng[]): number[] {
  return points.slice(1).map((point, index) => distance(points[index] ?? point, point))
}

function pointAt(points: readonly LatLng[], segments: number[], at: number): LatLng {
  let walked = 0
  for (const [index, length] of segments.entries()) {
    const start = points[index]
    const end = points[index + 1]
    if (!start || !end) break
    if (at <= walked + length || index === segments.length - 1) {
      const t = length === 0 ? 0 : Math.min(1, (at - walked) / length)
      return {
        lat: start.lat + (end.lat - start.lat) * t,
        lng: start.lng + (end.lng - start.lng) * t,
      }
    }
    walked += length
  }
  return points.at(-1) ?? { lat: 0, lng: 0 }
}

function toElevation(value: number | null | undefined): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function areaOf(run: string[], height: number): string {
  const first = run[0]?.split(',')[0]
  const last = run.at(-1)?.split(',')[0]
  return `M${first},${height}L${run.join('L')}L${last},${height}Z`
}

/** Dos decimales: suficientes en una caja de cientos de unidades y más corto el `d`. */
function round(value: number): number {
  return Math.round(value * 100) / 100
}

/** Pies por metro, para las alturas en unidades imperiales. */
const FEET_PER_METER = 1 / 0.3048

/**
 * Una altura en las unidades elegidas: metros o pies.
 *
 * @param meters - La altura en metros.
 * @param units - Sistema de unidades.
 * @returns El valor y su unidad, para `formatUnit`.
 */
export function elevationInUnits(
  meters: number,
  units: 'metric' | 'imperial',
): { value: number; unit: 'm' | 'ft' } {
  return units === 'imperial'
    ? { value: meters * FEET_PER_METER, unit: 'ft' }
    : { value: meters, unit: 'm' }
}

/**
 * Los gráficos del mapa: la línea que se dibuja (con el tramo hasta el
 * cursor discontinuo y sus vértices), la línea del perfil y el punto marcado.
 *
 * @param input - Lo que hay que pintar.
 * @returns Los gráficos, para `MapAdapter.setGraphics`.
 */
export function buildElevationGraphics(input: ElevationGraphicsInput): MapGraphic[] {
  const { vertices, cursor, line, active, color } = input
  const graphics: MapGraphic[] = []
  if (line && line.length >= 2) {
    graphics.push({
      id: 'line',
      geometry: { type: 'LineString', coordinates: line.map(([lng, lat]) => [lng, lat]) },
      style: { color, weight: LINE_WEIGHT },
    })
  }
  const drawn = vertices.map<[number, number]>(({ lat, lng }) => [lng, lat])
  const last = drawn.at(-1)
  if (drawn.length >= 2) {
    graphics.push({
      id: 'drawing',
      geometry: { type: 'LineString', coordinates: drawn },
      style: { color, weight: LINE_WEIGHT },
    })
  }
  if (last && cursor) {
    graphics.push({
      id: 'cursor',
      geometry: { type: 'LineString', coordinates: [last, [cursor.lng, cursor.lat]] },
      style: { color, weight: LINE_WEIGHT, dashed: true },
    })
  }
  drawn.forEach((coordinates, index) => {
    graphics.push({
      id: `vertex-${index}`,
      geometry: { type: 'Point', coordinates },
      style: { color, fillColor: '#ffffff', fillOpacity: 1, radius: VERTEX_RADIUS, weight: 2 },
    })
  })
  if (active) {
    graphics.push({
      id: 'active',
      geometry: { type: 'Point', coordinates: active },
      style: {
        color: '#ffffff',
        fillColor: color,
        fillOpacity: 1,
        radius: ACTIVE_RADIUS,
        weight: 2,
      },
    })
  }
  return graphics
}
