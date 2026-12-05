import { defined } from '@/core/utils/defined'
import type { LatLng, MapGraphic } from '@/map/types/map'
import type { MeasureGeometry, MeasureResult, MeasureTool } from '@/map/types/MeasureProps'
import {
  circleArea,
  circlePerimeter,
  circleRing,
  distance,
  lineLength,
  polygonArea,
  polygonPerimeter,
  rectangleRing,
} from '@/map/utils/geodesy'

/** Puntos que definen cada figura: los vértices que hacen falta para que exista. */
export const MIN_POINTS: Record<MeasureTool, number> = {
  line: 2,
  polygon: 3,
  rectangle: 2,
  circle: 2,
}

/** Herramientas que terminan solas al poner el segundo punto (esquina opuesta o borde). */
export const TWO_POINT_TOOLS: ReadonlySet<MeasureTool> = new Set(['rectangle', 'circle'])

/** Radio en px de los vértices que se pintan al dibujar. */
const VERTEX_RADIUS_PX = 4
/** Relleno de los vértices: blancos con borde de color, como en los editores de mapas. */
const VERTEX_FILL = '#ffffff'
/** Opacidad del relleno de las figuras medidas. */
const FILL_OPACITY = 0.15

function toPosition({ lat, lng }: LatLng): [number, number] {
  return [lng, lat]
}

function polygonGeometry(ring: readonly LatLng[]): MeasureGeometry {
  const closed = [...ring]
  const first = ring[0]
  const last = ring.at(-1)
  if (first && last && (first.lat !== last.lat || first.lng !== last.lng)) closed.push(first)
  return { type: 'Polygon', coordinates: [closed.map(toPosition)] }
}

/**
 * Mide una figura a partir de sus puntos: los vértices de la línea o del
 * polígono, las dos esquinas opuestas del rectángulo, o el centro y un punto
 * del borde del círculo. Todo sobre la esfera, en metros y m².
 *
 * @param tool - La herramienta.
 * @param points - Los puntos, en el orden en que se pusieron.
 * @returns La medida con su GeoJSON, o `null` si aún faltan puntos.
 */
export function measureShape(tool: MeasureTool, points: readonly LatLng[]): MeasureResult | null {
  if (points.length < MIN_POINTS[tool]) return null
  if (tool === 'line') {
    return {
      tool,
      geometry: { type: 'LineString', coordinates: points.map(toPosition) },
      length: lineLength(points),
    }
  }
  if (tool === 'polygon') return measureRing(tool, points)
  const first = defined(points[0], 'primer punto')
  const second = defined(points[1], 'segundo punto')
  if (tool === 'rectangle') return measureRing(tool, rectangleRing(first, second))
  return measureCircle(first, second)
}

function measureRing(tool: MeasureTool, ring: readonly LatLng[]): MeasureResult {
  return {
    tool,
    geometry: polygonGeometry(ring),
    perimeter: polygonPerimeter(ring),
    area: polygonArea(ring),
  }
}

function measureCircle(center: LatLng, edge: LatLng): MeasureResult {
  const radius = distance(center, edge)
  return {
    tool: 'circle',
    geometry: polygonGeometry(circleRing(center, radius)),
    perimeter: circlePerimeter(radius),
    area: circleArea(radius),
    radius,
    center,
  }
}

/** Magnitud de una medida. */
export type MeasureQuantity = 'length' | 'perimeter' | 'area' | 'radius'

/** Orden en que se enseñan las magnitudes. */
const QUANTITIES: MeasureQuantity[] = ['length', 'radius', 'perimeter', 'area']

/**
 * Las magnitudes que tiene una medida, en el orden en que se enseñan
 * (longitud, radio, perímetro, superficie).
 *
 * @param result - La medida.
 * @returns Cada magnitud con su valor (m o m²).
 */
export function measureQuantities(
  result: MeasureResult,
): { quantity: MeasureQuantity; value: number }[] {
  return QUANTITIES.flatMap((quantity) => {
    const value = result[quantity]
    return value === undefined ? [] : [{ quantity, value }]
  })
}

/** Lo que hay que pintar: las medidas terminadas y la que está en curso. */
export interface MeasureGraphicsInput {
  completed: readonly MeasureResult[]
  /** Herramienta de la medida en curso, o `null`. */
  tool: MeasureTool | null
  /** Vértices ya puestos de la medida en curso. */
  vertices: readonly LatLng[]
  /** Dónde está el cursor (el punto que se movería al hacer clic), o `null`. */
  cursor: LatLng | null
  /** Color concreto de las figuras. */
  color: string
}

/**
 * Gráficos de `GBMapMeasure` para `MapAdapter.setGraphics`: las medidas
 * terminadas con línea continua, la que está en curso discontinua hasta el
 * cursor y sus vértices como puntos.
 *
 * @param input - Medidas, figura en curso y color.
 * @returns Los gráficos, de abajo arriba.
 */
export function buildMeasureGraphics(input: MeasureGraphicsInput): MapGraphic[] {
  const { completed, tool, vertices, cursor, color } = input
  const graphics: MapGraphic[] = completed.map((result, index) => ({
    id: `done-${index}`,
    geometry: result.geometry,
    style: { color, fillOpacity: FILL_OPACITY },
  }))
  if (!tool || !vertices.length) return graphics
  const preview = previewGraphic(tool, vertices, cursor, color)
  if (preview) graphics.push(preview)
  return [...graphics, ...vertexGraphics(vertices, color)]
}

/** La figura en curso hasta el cursor, discontinua. */
function previewGraphic(
  tool: MeasureTool,
  vertices: readonly LatLng[],
  cursor: LatLng | null,
  color: string,
): MapGraphic | null {
  const points = cursor ? [...vertices, cursor] : vertices
  const shape = measureShape(tool, points)
  if (shape) {
    return {
      id: 'preview',
      geometry: shape.geometry,
      style: { color, fillOpacity: FILL_OPACITY, dashed: true },
    }
  }
  // Aún no hay figura (p. ej. dos puntos de un polígono): el tramo hasta el cursor.
  if (points.length < 2) return null
  return {
    id: 'preview',
    geometry: { type: 'LineString', coordinates: points.map(toPosition) },
    style: { color, dashed: true },
  }
}

function vertexGraphics(vertices: readonly LatLng[], color: string): MapGraphic[] {
  return vertices.map((vertex, index) => ({
    id: `vertex-${index}`,
    geometry: { type: 'Point', coordinates: toPosition(vertex) },
    style: { color, fillColor: VERTEX_FILL, radius: VERTEX_RADIUS_PX },
  }))
}
