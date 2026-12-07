import type {
  ExpressionSpecification,
  FilterSpecification,
  LayerSpecification,
  MapLibreMap,
} from 'maplibre-gl'
import type { StyleFilter, StyleValue } from '@/map/types/style'
import {
  isStyleInterpolate,
  isStyleMatch,
  isStyleSteps,
  isStyleZoom,
} from '@/map/utils/styleExpressions'
import type { ResolvedLayerStyle, ResolvedSymbolizer } from './resolve'

/**
 * Traducción pura de un `ResolvedLayerStyle` a capas de estilo de MapLibre:
 * cada valor calculado pasa a una expresión (`match`, `step`, `interpolate`),
 * cada regla a un grupo de capas con su `filter` y el estado `selected` a
 * expresiones `feature-state`.
 */

/** Nombre de una propiedad de `paint`, como la espera `setPaintProperty`. */
type PaintPropertyName = Parameters<MapLibreMap['setPaintProperty']>[1]

/**
 * Valor de una propiedad de `paint`: fijo o una expresión. Las capas se tipan
 * como `LayerSpecification` al final (`as unknown as`): sus expresiones se
 * construyen a partir del estilo y TypeScript no puede seguir qué tipo da
 * cada una; los tests comprueban la forma de cada traducción.
 */
type PaintValue = number | string | ExpressionSpecification

/** Si el elemento está seleccionado (feature-state que pone `setSelected`). */
const IS_SELECTED: ExpressionSpecification = ['boolean', ['feature-state', 'selected'], false]

/**
 * Aspecto del elemento seleccionado, relativo a su estilo: más grande o más
 * grueso, con borde blanco y un brillo alrededor.
 */
const SELECTED = {
  /** Píxeles que crecen el radio y el grosor. */
  grow: 2,
  /** Píxeles que el brillo sobresale del elemento seleccionado. */
  glow: 8,
  /** Con 1, el difuminado empieza en el centro y casi no asoma bajo el círculo. */
  circleGlowBlur: 0.5,
  lineGlowBlur: 6,
  glowOpacity: 0.55,
  /** Cuánto más opaco es el relleno del polígono seleccionado. */
  fillOpacityBoost: 0.15,
  strokeColor: '#ffffff',
  strokeWidth: 2,
}

const IS_POINT: ExpressionSpecification = ['==', ['geometry-type'], 'Point']
const IS_LINE: ExpressionSpecification = ['==', ['geometry-type'], 'LineString']
const IS_POLYGON: ExpressionSpecification = ['==', ['geometry-type'], 'Polygon']

/** Dónde se pintan las capas: la fuente y, en MVT, su sub-capa. */
export interface MaplibreStyleTarget {
  sourceId: string
  sourceLayer?: string
  /** Opacidad de la capa, que multiplica todas las del estilo. */
  opacity: number
}

/** Las capas de estilo de una capa: todas, y las que reciben clics (no los brillos). */
export interface MaplibreStyleLayers {
  layers: LayerSpecification[]
  interactiveIds: string[]
}

/**
 * Traduce un estilo resuelto a capas de MapLibre.
 *
 * Sin reglas, un grupo de capas sin filtro. Con reglas, un grupo por regla
 * (que excluye lo que ya cogió una regla anterior) y uno para el resto. Cada
 * grupo tiene relleno, borde y línea, círculo y un brillo bajo bordes, líneas
 * y círculos que solo se ve en el elemento seleccionado (tamaño 0 en el
 * resto, para que no reciba clics).
 *
 * @param style - Estilo resuelto.
 * @param target - Fuente y opacidad de la capa.
 * @returns Las capas, en orden de pintado, y cuáles reciben clics.
 */
export function toMaplibreLayers(
  style: ResolvedLayerStyle,
  target: MaplibreStyleTarget,
): MaplibreStyleLayers {
  const ruleFilters = style.rules.map((rule) => toMaplibreFilter(rule.filter))
  const groups = style.rules.map((rule, index) => ({
    prefix: `${target.sourceId}-rule-${index}`,
    filter: excluding(ruleFilters[index], ruleFilters.slice(0, index)),
    symbolizer: rule.symbolizer,
  }))
  groups.push({
    prefix: target.sourceId,
    filter: excluding(undefined, ruleFilters),
    symbolizer: style.base,
  })
  const built = groups.map((group) =>
    buildGroup(group.prefix, group.filter, group.symbolizer, target),
  )
  return {
    layers: built.flatMap((group) => group.layers),
    interactiveIds: built.flatMap((group) => group.interactiveIds),
  }
}

/** Filtro de un grupo: el suyo, y que no lo haya cogido ninguna regla anterior. */
function excluding(
  own: ExpressionSpecification | undefined,
  previous: ExpressionSpecification[],
): ExpressionSpecification | undefined {
  const parts = [...(own ? [own] : []), ...previous.map(not)]
  if (parts.length === 0) return undefined
  return parts.length === 1 ? parts[0] : (['all', ...parts] as ExpressionSpecification)
}

function not(expression: ExpressionSpecification): ExpressionSpecification {
  return ['!', expression]
}

function withGeometry(
  geometry: ExpressionSpecification,
  filter: ExpressionSpecification | undefined,
): FilterSpecification {
  return filter ? ['all', geometry, filter] : geometry
}

function buildGroup(
  prefix: string,
  filter: ExpressionSpecification | undefined,
  symbolizer: ResolvedSymbolizer,
  target: MaplibreStyleTarget,
): MaplibreStyleLayers {
  const base = {
    source: target.sourceId,
    ...(target.sourceLayer ? { 'source-layer': target.sourceLayer } : {}),
  }
  const ids = {
    fill: `${prefix}-fill`,
    outlineGlow: `${prefix}-outline-glow`,
    outline: `${prefix}-outline`,
    lineGlow: `${prefix}-line-glow`,
    line: `${prefix}-line`,
    circleGlow: `${prefix}-circle-glow`,
    circle: `${prefix}-circle`,
  }
  const { point, line, polygon } = symbolizer
  const opacity = target.opacity
  const lineLayout = { 'line-cap': line.cap, 'line-join': line.join }
  const layers: LayerSpecification[] = [
    {
      ...base,
      id: ids.fill,
      type: 'fill',
      filter: withGeometry(IS_POLYGON, filter),
      paint: {
        'fill-color': toMaplibreValue(polygon.fill),
        'fill-opacity': toMaplibreValue(polygon.fillOpacity, (value) =>
          selected(
            times(['min', 1, ['+', value, SELECTED.fillOpacityBoost]], opacity),
            times(value, opacity),
          ),
        ),
      },
    } as unknown as LayerSpecification,
    glowLayer(ids.outlineGlow, IS_POLYGON, polygon.strokeColor, polygon.strokeWidth),
    {
      ...base,
      id: ids.outline,
      type: 'line',
      filter: withGeometry(IS_POLYGON, filter),
      layout: { 'line-join': 'round' },
      paint: {
        'line-color': toMaplibreValue(polygon.strokeColor),
        'line-width': toMaplibreValue(polygon.strokeWidth, grownWhenSelected),
        'line-opacity': toMaplibreValue(polygon.strokeOpacity, (value) => times(value, opacity)),
        ...(polygon.strokeDash ? { 'line-dasharray': polygon.strokeDash } : {}),
      },
    } as unknown as LayerSpecification,
    glowLayer(ids.lineGlow, IS_LINE, line.color, line.width),
    {
      ...base,
      id: ids.line,
      type: 'line',
      filter: withGeometry(IS_LINE, filter),
      layout: lineLayout,
      paint: {
        'line-color': toMaplibreValue(line.color),
        'line-width': toMaplibreValue(line.width, grownWhenSelected),
        'line-opacity': toMaplibreValue(line.opacity, (value) => times(value, opacity)),
        ...(line.dash ? { 'line-dasharray': line.dash } : {}),
      },
    } as unknown as LayerSpecification,
    {
      ...base,
      id: ids.circleGlow,
      type: 'circle',
      filter: withGeometry(IS_POINT, filter),
      paint: {
        'circle-color': toMaplibreValue(point.color),
        'circle-radius': toMaplibreValue(point.radius, (value) =>
          selected(['+', value, SELECTED.grow + SELECTED.glow], 0),
        ),
        'circle-blur': SELECTED.circleGlowBlur,
        'circle-opacity': SELECTED.glowOpacity * opacity,
      },
    } as unknown as LayerSpecification,
    {
      ...base,
      id: ids.circle,
      type: 'circle',
      filter: withGeometry(IS_POINT, filter),
      paint: {
        'circle-color': toMaplibreValue(point.color),
        'circle-radius': toMaplibreValue(point.radius, grownWhenSelected),
        'circle-opacity': toMaplibreValue(point.opacity, (value) => times(value, opacity)),
        'circle-stroke-color': toMaplibreValue(point.strokeColor, (value) =>
          selected(SELECTED.strokeColor, value),
        ),
        'circle-stroke-width': toMaplibreValue(point.strokeWidth, (value) =>
          selected(['max', SELECTED.strokeWidth, value], value),
        ),
        'circle-stroke-opacity': toMaplibreValue(point.strokeOpacity, (value) =>
          times(value, opacity),
        ),
      },
    } as unknown as LayerSpecification,
  ]

  /** Brillo bajo un borde o una línea: solo tiene grosor en el elemento seleccionado. */
  function glowLayer(
    id: string,
    geometry: ExpressionSpecification,
    color: StyleValue<string>,
    width: StyleValue<number>,
  ): LayerSpecification {
    return {
      ...base,
      id,
      type: 'line',
      filter: withGeometry(geometry, filter),
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-color': toMaplibreValue(color),
        'line-width': toMaplibreValue(width, (value) =>
          selected(['+', value, SELECTED.grow + SELECTED.glow], 0),
        ),
        'line-blur': SELECTED.lineGlowBlur,
        'line-opacity': SELECTED.glowOpacity * opacity,
      },
    } as unknown as LayerSpecification
  }

  return {
    layers,
    interactiveIds: [ids.fill, ids.outline, ids.line, ids.circle],
  }
}

/**
 * `whenSelected` si el elemento está seleccionado; si no, `otherwise`. Los dos
 * pueden ser expresiones construidas aquí (listas sin tipar).
 */
function selected(whenSelected: unknown, otherwise: unknown): ExpressionSpecification {
  return ['case', IS_SELECTED, whenSelected, otherwise] as ExpressionSpecification
}

function times(value: unknown, factor: number): PaintValue {
  if (factor === 1) return value as PaintValue
  return ['*', value, factor] as ExpressionSpecification
}

function grownWhenSelected(value: PaintValue): PaintValue {
  return selected(['+', value, SELECTED.grow] as ExpressionSpecification, value)
}

/**
 * Traduce un valor del estilo a una expresión de MapLibre.
 *
 * `transform` envuelve el resultado (p. ej. para multiplicarlo por la
 * opacidad de la capa o agrandarlo si está seleccionado). MapLibre solo admite
 * `['zoom']` como entrada de un `interpolate` de primer nivel, así que en los
 * valores por zoom se aplica a cada parada en vez de a todo el valor.
 *
 * @param value - Valor del estilo, ya resuelto.
 * @param transform - Qué hacer con el resultado.
 */
export function toMaplibreValue<T extends number | string>(
  value: StyleValue<T>,
  transform: (value: PaintValue) => PaintValue = (output) => output,
): PaintValue {
  if (typeof value === 'object' && isStyleZoom(value)) {
    const stops = value.zoom.flatMap(([zoom, output]) => [zoom, transform(output)])
    return ['interpolate', ['linear'], ['zoom'], ...stops] as ExpressionSpecification
  }
  return transform(dataValue(value))
}

/** Un valor que no depende del zoom, como expresión. */
function dataValue<T extends number | string>(value: StyleValue<T>): PaintValue {
  if (typeof value !== 'object') return value
  if (isStyleMatch(value)) {
    const pairs = Object.entries(value.match).flatMap(([key, output]) => [key, output])
    if (pairs.length === 0) return value.default
    return [
      'match',
      ['to-string', ['get', value.property]],
      ...pairs,
      value.default,
    ] as ExpressionSpecification
  }
  if (isStyleSteps(value)) {
    if (value.steps.length === 0) return value.default
    const stops = value.steps.flatMap(([threshold, output]) => [threshold, output])
    return ifNumber(
      value.property,
      ['step', ['get', value.property], value.default, ...stops] as ExpressionSpecification,
      value.default,
    )
  }
  if (isStyleInterpolate(value)) {
    const [first] = value.interpolate
    if (!first) throw new Error('Una rampa del estilo necesita al menos una parada.')
    const stops = value.interpolate.flatMap(([input, output]) => [input, output])
    return ifNumber(
      value.property,
      ['interpolate', ['linear'], ['get', value.property], ...stops] as ExpressionSpecification,
      first[1],
    )
  }
  throw new Error('Un valor por zoom solo puede ir en el primer nivel.')
}

/** El valor si la propiedad es un número; si falta o no lo es, `otherwise` (como en Leaflet). */
function ifNumber(
  property: string,
  expression: ExpressionSpecification,
  otherwise: PaintValue,
): ExpressionSpecification {
  return [
    'case',
    ['==', ['typeof', ['get', property]], 'number'],
    expression,
    otherwise,
  ] as ExpressionSpecification
}

/**
 * Traduce un filtro del estilo a una expresión de MapLibre, con las mismas
 * reglas que `matchesFilter` (las comparaciones de orden solo con números).
 */
export function toMaplibreFilter(filter: StyleFilter): ExpressionSpecification {
  switch (filter[0]) {
    case 'all':
    case 'any':
      return [
        filter[0],
        ...filter.slice(1).map((part) => toMaplibreFilter(part as StyleFilter)),
      ] as ExpressionSpecification
    case '!':
      return ['!', toMaplibreFilter(filter[1])]
    case 'has':
      return ['has', filter[1]]
    case '!has':
      return ['!', ['has', filter[1]]]
    case 'in':
      return ['in', ['get', filter[1]], ['literal', filter[2]]] as ExpressionSpecification
    case '!in':
      return ['!', ['in', ['get', filter[1]], ['literal', filter[2]]]] as ExpressionSpecification
    case '==':
    case '!=':
      return [filter[0], ['get', filter[1]], filter[2]] as ExpressionSpecification
    default:
      return [
        'all',
        ['==', ['typeof', ['get', filter[1]]], 'number'],
        [filter[0], ['get', filter[1]], filter[2]],
      ] as ExpressionSpecification
  }
}

/**
 * Vuelve a aplicar el `paint` de unas capas ya añadidas (p. ej. con los
 * colores del tema nuevo), sin quitarlas ni volver a cargar la fuente.
 */
export function applyMaplibrePaint(map: MapLibreMap, layers: LayerSpecification[]): void {
  for (const layer of layers) {
    if (!map.getLayer(layer.id) || !('paint' in layer) || !layer.paint) continue
    for (const [property, value] of Object.entries(layer.paint)) {
      map.setPaintProperty(layer.id, property as PaintPropertyName, value)
    }
  }
}
