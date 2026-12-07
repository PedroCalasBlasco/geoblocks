import type { ExpressionSpecification, LayerSpecification } from 'maplibre-gl'
import type { StyleValue } from '@/map/types/style'
import {
  MARKER_IMAGE_FIELDS,
  MARKER_IMAGE_PREFIX,
  MARKER_IMAGE_SEPARATOR,
  markerIconKey,
  type MarkerImageField,
} from '@/map/utils/markerSymbol'
import { isStyleZoom, mapStyleValue, sortStops } from '@/map/utils/styleExpressions'
import type { ResolvedFeatureState, ResolvedPointStyle } from './resolve'
import { IS_HOVERED, IS_SELECTED, times, type StateContext } from './maplibreStates'
import { dataValue, toMaplibreValue, type PaintValue } from './maplibreValues'

/**
 * Marcadores e iconos en MapLibre: capas `symbol` cuyo `icon-image` compone
 * el id de la imagen de cada marcador (ver `markerSymbol.ts`).
 */

/** Lo que comparten las capas de marcador de un grupo. */
export interface MarkerLayerOptions {
  /** Propiedades comunes: fuente, sub-capa y filtro. */
  base: Record<string, unknown>
  prefix: string
  /** Opacidad de la capa. */
  opacity: number
  /** Color del brillo con `glow: true`: el primario del tema. */
  selectionColor: string
  context: StateContext
}

/** Las capas de marcador de un grupo, cuál recibe clics y los trazados de sus iconos. */
export interface MarkerLayers {
  layers: LayerSpecification[]
  interactiveIds: string[]
  icons: Record<string, string>
}

/**
 * Marcadores o iconos: una capa con la imagen de cada elemento (normal o
 * atenuada) y, encima, una con la del que está bajo el puntero y otra con la
 * del seleccionado, visibles solo en él. Hacen falta capas aparte porque
 * `icon-image` es de `layout`, y ahí MapLibre no deja usar `feature-state`.
 * Solo la primera recibe clics.
 */
export function markerLayers(point: ResolvedPointStyle, options: MarkerLayerOptions): MarkerLayers {
  const icons: Record<string, string> = {}
  const iconKeys = mapStyleValue(point.icon, (icon) => {
    const key = markerIconKey(icon)
    if (key) icons[key] = icon
    return key
  })
  const { states, isDimming } = options.context
  const dimmed = isDimming ? states.dimmed : null
  const layout = {
    'icon-size': markerScale(point.size),
    'icon-rotate': toMaplibreValue(point.rotation),
    'icon-rotation-alignment': 'map',
    'icon-pitch-alignment': 'viewport',
    'icon-allow-overlap': true,
    'icon-ignore-placement': true,
  }
  function layer(id: string, state: ResolvedFeatureState | null, opacity: PaintValue): unknown {
    const image = markerImage(point, iconKeys, state, options.selectionColor)
    return {
      ...options.base,
      id,
      type: 'symbol',
      layout: { ...layout, 'icon-image': image },
      paint: { 'icon-opacity': opacity },
    }
  }
  /** La opacidad del marcador en un estado, con la de la capa. */
  function opacityIn(state: ResolvedFeatureState | null, shownWhen: unknown): PaintValue {
    return toMaplibreValue(point.opacity, (value) => {
      const visible = times(value, options.opacity * (state?.opacity ?? 1))
      return shownWhen === true ? visible : (['case', shownWhen, visible, 0] as PaintValue)
    })
  }
  const ids = {
    marker: `${options.prefix}-marker`,
    hover: `${options.prefix}-marker-hover`,
    selected: `${options.prefix}-marker-selected`,
  }
  // El seleccionado nunca se atenúa: debajo de su capa queda con su aspecto normal.
  const baseOpacity = dimmed
    ? toMaplibreValue(point.opacity, (value) => [
        'case',
        IS_SELECTED,
        times(value, options.opacity),
        times(value, options.opacity * dimmed.opacity),
      ])
    : opacityIn(null, true)
  const hoverShown = states.selected ? ['all', IS_HOVERED, ['!', IS_SELECTED]] : IS_HOVERED
  const layers = [
    layer(ids.marker, dimmed, baseOpacity),
    ...(states.hover ? [layer(ids.hover, states.hover, opacityIn(states.hover, hoverShown))] : []),
    ...(states.selected
      ? [layer(ids.selected, states.selected, opacityIn(states.selected, IS_SELECTED))]
      : []),
  ] as LayerSpecification[]
  return { layers, interactiveIds: [ids.marker], icons }
}

/**
 * Id de la imagen de cada marcador, con los campos de `MARKER_IMAGE_FIELDS`:
 * el mismo marcador que compone Leaflet, en el estado indicado.
 */
function markerImage(
  point: ResolvedPointStyle,
  iconKeys: StyleValue<string>,
  state: ResolvedFeatureState | null,
  selectionColor: string,
): ExpressionSpecification {
  const strokeWidth = dataValue(point.strokeWidth)
  const minStroke = state?.strokeWidth ?? 0
  const glow = state?.glow ? (state.glow === true ? selectionColor : state.glow) : ''
  const fields: Record<MarkerImageField, unknown> = {
    shape: point.shape,
    size: markerSizeText(point.size, (state?.grow ?? 0) * 2),
    color: colorText(state?.color ?? point.color),
    strokeColor: colorText(state?.strokeColor ?? point.strokeColor),
    strokeWidth: ['to-string', minStroke > 0 ? ['max', minStroke, strokeWidth] : strokeWidth],
    icon: dataValue(iconKeys),
    iconColor: colorText(point.iconColor),
    anchor: point.anchor,
    glow,
  }
  const parts = MARKER_IMAGE_FIELDS.flatMap((field) => [MARKER_IMAGE_SEPARATOR, fields[field]])
  return ['concat', MARKER_IMAGE_PREFIX, ...parts] as ExpressionSpecification
}

/**
 * Ancho de la imagen, como texto: el del elemento redondeado o, con un
 * tamaño por zoom, el mayor (y `icon-size` lo escala; ver `markerScale`).
 */
function markerSizeText(size: StyleValue<number>, grow: number): unknown {
  if (typeof size === 'object' && isStyleZoom(size)) {
    return String(zoomSizeBase(size.zoom) + grow)
  }
  return ['to-string', ['+', ['round', dataValue(size)], grow]]
}

/** `icon-size`: 1, o la proporción de cada parada con la mayor si el tamaño cambia con el zoom. */
function markerScale(size: StyleValue<number>): PaintValue {
  if (typeof size !== 'object' || !isStyleZoom(size)) return 1
  const base = zoomSizeBase(size.zoom)
  const stops = sortStops(size.zoom).flatMap(([zoom, output]) => [
    zoom,
    base > 0 ? output / base : 1,
  ])
  return ['interpolate', ['linear'], ['zoom'], ...stops] as ExpressionSpecification
}

function zoomSizeBase(stops: [number, number][]): number {
  return Math.round(Math.max(...stops.map(([, output]) => output)))
}

/**
 * Un color como texto (`rgba(...)`), para el id de la imagen. En una rampa,
 * MapLibre solo interpola colores: cada parada se convierte antes con `to-color`.
 */
function colorText(value: StyleValue<string>): ExpressionSpecification {
  return [
    'to-string',
    dataValue(value, (output) => ['to-color', output]),
  ] as ExpressionSpecification
}
