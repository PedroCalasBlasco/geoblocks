import type {
  ExpressionSpecification,
  FilterSpecification,
  LayerSpecification,
  MapLibreMap,
} from 'maplibre-gl'
import type { StyleFilter, StyleValue } from '@/map/types/style'
import {
  MARKER_IMAGE_FIELDS,
  MARKER_IMAGE_PREFIX,
  MARKER_IMAGE_SEPARATOR,
  markerIconKey,
  type MarkerImageField,
} from '@/map/utils/markerSymbol'
import {
  isStyleInterpolate,
  isStyleMatch,
  isStyleSteps,
  isStyleZoom,
  mapStyleValue,
  sortStops,
} from '@/map/utils/styleExpressions'
import {
  SELECTED_MARKER,
  type ResolvedLayerStyle,
  type ResolvedPointStyle,
  type ResolvedSymbolizer,
} from './resolve'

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
  /**
   * Trazado de cada clave de icono de los marcadores (`markerIconKey`): las
   * imágenes se dibujan cuando MapLibre las pide (`styleimagemissing`).
   */
  icons: Record<string, string>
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
    buildGroup(group.prefix, group.filter, group.symbolizer, target, style.selectionColor),
  )
  return {
    layers: built.flatMap((group) => group.layers),
    interactiveIds: built.flatMap((group) => group.interactiveIds),
    icons: Object.assign({}, ...built.map((group) => group.icons)) as Record<string, string>,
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
  selectionColor: string,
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
  ]
  const points =
    point.type === 'circle'
      ? circleLayers()
      : markerLayers({ ...base, filter: withGeometry(IS_POINT, filter) }, prefix, point, {
          opacity,
          selectionColor,
        })
  layers.push(...points.layers)

  /** Círculo y, debajo, su brillo (solo con tamaño en el elemento seleccionado). */
  function circleLayers(): MaplibreStyleLayers {
    return {
      layers: [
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
      ],
      interactiveIds: [ids.circle],
      icons: {},
    }
  }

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
    interactiveIds: [ids.fill, ids.outline, ids.line, ...points.interactiveIds],
    icons: points.icons,
  }
}

/** Lo que comparten las capas de marcador de un grupo. */
interface MarkerLayerOptions {
  opacity: number
  selectionColor: string
}

/**
 * Marcadores o iconos: una capa `symbol` con la imagen de cada elemento y,
 * encima, otra con la del seleccionado (más grande, con borde blanco y
 * brillo), visible solo en él. Hacen falta dos porque `icon-image` es de
 * `layout`, y ahí MapLibre no deja usar `feature-state`.
 */
function markerLayers(
  base: Record<string, unknown>,
  prefix: string,
  point: ResolvedPointStyle,
  options: MarkerLayerOptions,
): MaplibreStyleLayers {
  const icons: Record<string, string> = {}
  const iconKeys = mapStyleValue(point.icon, (icon) => {
    const key = markerIconKey(icon)
    if (key) icons[key] = icon
    return key
  })
  const layout = {
    'icon-size': markerScale(point.size),
    'icon-rotate': toMaplibreValue(point.rotation),
    'icon-rotation-alignment': 'map',
    'icon-pitch-alignment': 'viewport',
    'icon-allow-overlap': true,
    'icon-ignore-placement': true,
  }
  function opacity(transform: (value: PaintValue) => PaintValue): PaintValue {
    return toMaplibreValue(point.opacity, transform)
  }
  const ids = { marker: `${prefix}-marker`, selected: `${prefix}-marker-selected` }
  const layers = [
    {
      ...base,
      id: ids.marker,
      type: 'symbol',
      layout: { ...layout, 'icon-image': markerImage(point, iconKeys, '') },
      paint: { 'icon-opacity': opacity((value) => times(value, options.opacity)) },
    },
    {
      ...base,
      id: ids.selected,
      type: 'symbol',
      layout: { ...layout, 'icon-image': markerImage(point, iconKeys, options.selectionColor) },
      paint: { 'icon-opacity': opacity((value) => selected(times(value, options.opacity), 0)) },
    },
  ] as unknown as LayerSpecification[]
  return { layers, interactiveIds: [ids.marker], icons }
}

/**
 * Id de la imagen de cada marcador, con los campos de `MARKER_IMAGE_FIELDS`:
 * el mismo marcador que compone Leaflet. Con `glow`, el del seleccionado.
 */
function markerImage(
  point: ResolvedPointStyle,
  iconKeys: StyleValue<string>,
  glow: string,
): ExpressionSpecification {
  const isSelected = glow !== ''
  const strokeWidth = dataValue(point.strokeWidth)
  const fields: Record<MarkerImageField, unknown> = {
    shape: point.shape,
    size: markerSizeText(point.size, isSelected ? SELECTED_MARKER.grow : 0),
    color: colorText(point.color),
    strokeColor: isSelected ? SELECTED_MARKER.strokeColor : colorText(point.strokeColor),
    strokeWidth: [
      'to-string',
      isSelected ? ['max', SELECTED_MARKER.strokeWidth, strokeWidth] : strokeWidth,
    ],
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

/**
 * Un valor que no depende del zoom, como expresión. `output` envuelve cada
 * resultado (p. ej. con `to-color`).
 */
function dataValue<T extends number | string>(
  value: StyleValue<T>,
  output: (value: T) => unknown = (value) => value,
): PaintValue {
  if (typeof value !== 'object') return output(value) as PaintValue
  const fallback = output(
    isStyleInterpolate(value) ? firstStop(value.interpolate) : defaultOf(value),
  )
  if (isStyleMatch(value)) {
    const pairs = Object.entries(value.match).flatMap(([key, result]) => [key, output(result)])
    if (pairs.length === 0) return fallback as PaintValue
    return [
      'match',
      ['to-string', ['get', value.property]],
      ...pairs,
      fallback,
    ] as ExpressionSpecification
  }
  if (isStyleSteps(value)) {
    if (value.steps.length === 0) return fallback as PaintValue
    const stops = value.steps.flatMap(([threshold, result]) => [threshold, output(result)])
    const step = ['step', ['get', value.property], fallback, ...stops]
    return ifNumber(value.property, step as ExpressionSpecification, fallback as PaintValue)
  }
  if (isStyleInterpolate(value)) {
    const stops = value.interpolate.flatMap(([input, result]) => [input, output(result)])
    const ramp = ['interpolate', ['linear'], ['get', value.property], ...stops]
    return ifNumber(value.property, ramp as ExpressionSpecification, fallback as PaintValue)
  }
  throw new Error('Un valor por zoom solo puede ir en el primer nivel.')
}

function firstStop<T>(stops: [number, T][]): T {
  const [first] = stops
  if (!first) throw new Error('Una rampa del estilo necesita al menos una parada.')
  return first[1]
}

function defaultOf<T extends number | string>(value: StyleValue<T>): T {
  if (typeof value === 'object' && (isStyleMatch(value) || isStyleSteps(value))) {
    return value.default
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

/** Nombre de una propiedad de `layout`, como la espera `setLayoutProperty`. */
type LayoutPropertyName = Parameters<MapLibreMap['setLayoutProperty']>[1]

/**
 * Vuelve a aplicar el `paint` y el `layout` de unas capas ya añadidas (p. ej.
 * con los colores del tema nuevo, que en los marcadores van en el id de su
 * imagen), sin quitarlas ni volver a cargar la fuente. La visibilidad no se
 * toca: el estilo no la define.
 */
export function applyMaplibrePaint(map: MapLibreMap, layers: LayerSpecification[]): void {
  for (const layer of layers) {
    if (!map.getLayer(layer.id)) continue
    for (const [property, value] of Object.entries(('paint' in layer && layer.paint) || {})) {
      map.setPaintProperty(layer.id, property as PaintPropertyName, value)
    }
    for (const [property, value] of Object.entries(('layout' in layer && layer.layout) || {})) {
      map.setLayoutProperty(layer.id, property as LayoutPropertyName, value)
    }
  }
}
