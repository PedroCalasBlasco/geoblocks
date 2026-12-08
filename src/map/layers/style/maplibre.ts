import type {
  ExpressionSpecification,
  FilterSpecification,
  LayerSpecification,
  MapLibreMap,
} from 'maplibre-gl'
import type { StyleFilter, StyleValue } from '@/map/types/style'
import type { ResolvedHeatmap } from './heatmap'
import type { ResolvedLineFlow, ResolvedLineWaves } from './line'
import type { ResolvedPointPulse } from './pulse'
import type { ResolvedLayerStyle, ResolvedSymbolizer } from './resolve'
import { clusterLayers, NOT_CLUSTER } from './maplibreCluster'
import { heatmapLayer } from './maplibreHeatmap'
import { labelLayers } from './maplibreLabels'
import { arrowLayer, casingLayer, flowLayer, lineGradient } from './maplibreLines'
import { pulseLayer, pulsePaint } from './maplibrePulse'
import { waveLayers, wavePaint } from './maplibreWaves'
import { markerLayers } from './maplibreMarkerLayers'
import { extrusionLayer, patternLayer } from './maplibrePolygons'
import { glowColor, plus, stateValue, times, type StateContext } from './maplibreStates'
import { toMaplibreValue, type PaintValue } from './maplibreValues'

export { toMaplibreValue }

/**
 * Traducción pura de un `ResolvedLayerStyle` a capas de estilo de MapLibre:
 * cada valor calculado pasa a una expresión (`match`, `step`, `interpolate`),
 * cada regla a un grupo de capas con su `filter` y el estado `selected` a
 * expresiones `feature-state`.
 */

/** Nombre de una propiedad de `paint`, como la espera `setPaintProperty`. */
type PaintPropertyName = Parameters<MapLibreMap['setPaintProperty']>[1]

/** Cómo se dibuja el brillo de los estados con `glow`. */
const GLOW = {
  /** Píxeles que el brillo sobresale del elemento. */
  spread: 8,
  /** Con 1, el difuminado empieza en el centro y casi no asoma bajo el círculo. */
  circleBlur: 0.5,
  lineBlur: 6,
  opacity: 0.55,
}

/** Idioma de las etiquetas sin `target.locale`: el de referencia de la librería. */
const DEFAULT_LABEL_LOCALE = 'es-ES'

const IS_POINT: ExpressionSpecification = ['==', ['geometry-type'], 'Point']
const IS_LINE: ExpressionSpecification = ['==', ['geometry-type'], 'LineString']
const IS_POLYGON: ExpressionSpecification = ['==', ['geometry-type'], 'Polygon']

/** Dónde se pintan las capas: la fuente y, en MVT, su sub-capa. */
export interface MaplibreStyleTarget {
  sourceId: string
  sourceLayer?: string
  /** Opacidad de la capa, que multiplica todas las del estilo. */
  opacity: number
  /** Idioma de `Intl` con que se escriben los números de las etiquetas. @default 'es-ES' */
  locale?: string
  /**
   * Si la capa tiene un elemento seleccionado y atenúa al resto
   * (`states.dimmed`). Al cambiar, la capa vuelve a aplicar su `paint`.
   *
   * @default false
   */
  isDimming?: boolean
  /**
   * Si la fuente guarda la longitud de cada línea (`lineMetrics` en una
   * fuente GeoJSON), que necesita el degradado de las líneas. Sin ella
   * (teselas MVT), las líneas con degradado se pintan con su color.
   *
   * @default false
   */
  hasLineMetrics?: boolean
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
  /** Las capas de los grupos de puntos que reciben clics (acercan el mapa). */
  clusterIds: string[]
  /** Las capas del flujo animado de las líneas, con su flujo: se mueven en cada fotograma. */
  flows: MaplibreFlowLayer[]
  /**
   * Las capas de los efectos en ciclo (el pulso de los puntos y las ondas del
   * oleaje): se mueven en cada fotograma según la fase.
   */
  cycles: MaplibreCycleLayer[]
}

/** Las propiedades de `paint` que cambian con la fase de un efecto en ciclo. */
export type CycleProperty = 'circle-radius' | 'circle-opacity' | 'line-offset' | 'line-opacity'

/** Lo que pinta un efecto en ciclo en una fase. */
export type CyclePaint = Partial<Record<CycleProperty, PaintValue>>

/** Una capa de un efecto en ciclo, su periodo y cómo se pinta en cada fase. */
export interface MaplibreCycleLayer {
  layerId: string
  /** Segundos de cada vuelta. */
  period: number
  paint: (phase: number) => CyclePaint
}

/** Una capa del flujo animado y el flujo que pinta. */
export interface MaplibreFlowLayer {
  layerId: string
  flow: ResolvedLineFlow
}

/** Las capas de un grupo de reglas (los grupos de puntos y el flujo van aparte). */
type GroupLayers = Omit<MaplibreStyleLayers, 'clusterIds' | 'flows' | 'cycles'>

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
  // Con grupos, los puntos sueltos son los que no son un grupo.
  const own = style.cluster ? [NOT_CLUSTER] : []
  const groups = style.rules.map((rule, index) => ({
    prefix: `${target.sourceId}-rule-${index}`,
    filter: excluding(
      allOf([...own, ...optional(ruleFilters[index])]),
      ruleFilters.slice(0, index),
    ),
    symbolizer: rule.symbolizer,
  }))
  groups.push({
    prefix: target.sourceId,
    filter: excluding(allOf(own), ruleFilters),
    symbolizer: style.base,
  })
  const context = { states: style.states, isDimming: target.isDimming ?? false }
  const built = groups.map((group) =>
    buildGroup(group.prefix, group.filter, group.symbolizer, target, {
      selectionColor: style.selectionColor,
      context,
    }),
  )
  // El pulso, debajo de todo lo de la capa: así no tapa ni los puntos ni sus vecinos.
  const pulseGroups = groups.flatMap((group) => {
    const id = `${group.prefix}-pulse`
    const { point } = group.symbolizer
    const options = {
      base: sourceOf(target),
      filter: withGeometry(IS_POINT, group.filter),
      opacity: target.opacity,
      context,
    }
    const spec = pulseLayer(id, point, options)
    if (!spec || !point.pulse) return []
    const pulse: ResolvedPointPulse = point.pulse
    function paint(phase: number): CyclePaint {
      return pulsePaint(point, pulse, options, phase)
    }
    return [{ spec, pulse: { layerId: id, period: pulse.period, paint } }]
  })
  // Las ondas, debajo de todo lo de la capa: salen de las líneas sin taparlas.
  const waveGroups = groups.flatMap((group) => {
    const { line } = group.symbolizer
    const options = {
      base: sourceOf(target),
      filter: withGeometry(IS_LINE, group.filter),
      opacity: target.opacity,
      context,
    }
    if (!line.waves) return []
    const waves: ResolvedLineWaves = line.waves
    return waveLayers(group.prefix, line, options).map((spec, index) => {
      function paint(phase: number): CyclePaint {
        return wavePaint(line, waves, options, phase)[index] ?? {}
      }
      return { spec, cycle: { layerId: spec.id, period: waves.period, paint } }
    })
  })
  // El flujo, encima de todas las líneas de la capa y debajo de las flechas.
  const flowGroups = groups.flatMap((group) => {
    const id = `${group.prefix}-flow`
    const flow = group.symbolizer.line.flow
    const spec = flowLayer(id, group.symbolizer.line, {
      base: sourceOf(target),
      filter: withGeometry(IS_LINE, group.filter),
      opacity: target.opacity,
      context,
    })
    return spec && flow ? [{ spec, flow: { layerId: id, flow } }] : []
  })
  // Las flechas, encima de todas las líneas de la capa.
  const arrows = groups.flatMap((group) =>
    optional(
      arrowLayer(`${group.prefix}-arrows`, group.symbolizer.line, {
        base: sourceOf(target),
        filter: withGeometry(IS_LINE, group.filter),
        opacity: target.opacity,
        context,
      }) ?? undefined,
    ),
  )
  // Las etiquetas, encima de todas las geometrías de la capa.
  const labels = groups.flatMap((group) =>
    group.symbolizer.label
      ? labelLayers(group.symbolizer.label, {
          base: sourceOf(target),
          prefix: group.prefix,
          filter: group.filter,
          opacity: target.opacity,
          locale: target.locale ?? DEFAULT_LABEL_LOCALE,
          dimmedOpacity: context.isDimming ? (style.states.dimmed?.opacity ?? null) : null,
        })
      : [],
  )
  // Los grupos, encima de todo (también de las etiquetas de los puntos sueltos).
  const clusters = style.cluster
    ? clusterLayers(style.cluster, {
        base: sourceOf(target),
        prefix: target.sourceId,
        opacity: target.opacity,
        locale: target.locale ?? DEFAULT_LABEL_LOCALE,
      })
    : { layers: [], clusterIds: [] }
  const result: MaplibreStyleLayers = {
    layers: [
      ...waveGroups.map(({ spec }) => spec),
      ...pulseGroups.map(({ spec }) => spec),
      ...built.flatMap((group) => group.layers),
      ...flowGroups.map(({ spec }) => spec),
      ...arrows,
      ...labels,
      ...clusters.layers,
    ],
    interactiveIds: built.flatMap((group) => group.interactiveIds),
    icons: Object.assign({}, ...built.map((group) => group.icons)) as Record<string, string>,
    clusterIds: clusters.clusterIds,
    flows: flowGroups.map(({ flow }) => flow),
    cycles: [...waveGroups.map(({ cycle }) => cycle), ...pulseGroups.map(({ pulse }) => pulse)],
  }
  return style.heatmap ? withHeatmap(result, style.heatmap, target) : result
}

/**
 * El mapa de calor debajo de todo y, hasta su `maxZoom`, solo él: el resto de
 * capas empiezan en ese zoom. Sin `maxZoom`, no hay más capas.
 */
function withHeatmap(
  layers: MaplibreStyleLayers,
  heatmap: ResolvedHeatmap,
  target: MaplibreStyleTarget,
): MaplibreStyleLayers {
  const heat = heatmapLayer(heatmap, {
    base: sourceOf(target),
    prefix: target.sourceId,
    opacity: target.opacity,
  })
  const { maxZoom } = heatmap
  if (maxZoom === null) {
    return {
      layers: [heat],
      interactiveIds: [],
      icons: {},
      clusterIds: [],
      flows: [],
      cycles: [],
    }
  }
  const gated = layers.layers.map(
    (layer) => ({ ...layer, minzoom: Math.max(layer.minzoom ?? 0, maxZoom) }) as LayerSpecification,
  )
  return { ...layers, layers: [heat, ...gated] }
}

function optional<T>(value: T | undefined): T[] {
  return value === undefined ? [] : [value]
}

/** Todas las condiciones, o ninguna (`undefined`). */
function allOf(parts: ExpressionSpecification[]): ExpressionSpecification | undefined {
  if (parts.length === 0) return undefined
  return parts.length === 1 ? parts[0] : (['all', ...parts] as ExpressionSpecification)
}

/** La fuente de las capas y, en MVT, su sub-capa. */
function sourceOf(target: MaplibreStyleTarget): Record<string, string> {
  return {
    source: target.sourceId,
    ...(target.sourceLayer ? { 'source-layer': target.sourceLayer } : {}),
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
  options: { selectionColor: string; context: StateContext },
): GroupLayers {
  const base = sourceOf(target)
  const ids = {
    fill: `${prefix}-fill`,
    pattern: `${prefix}-pattern`,
    extrusion: `${prefix}-extrusion`,
    outlineGlow: `${prefix}-outline-glow`,
    outline: `${prefix}-outline`,
    lineGlow: `${prefix}-line-glow`,
    casing: `${prefix}-casing`,
    line: `${prefix}-line`,
    circleGlow: `${prefix}-circle-glow`,
    circle: `${prefix}-circle`,
  }
  const { point, line, polygon } = symbolizer
  const { context } = options
  const layerOpacity = target.opacity
  /** Una opacidad del estilo, con la de la capa y la del estado. */
  function opacity(value: StyleValue<number>): PaintValue {
    return stateValue(value, context, (output, state) =>
      times(output, layerOpacity * (state?.opacity ?? 1)),
    )
  }
  /** Un radio o un grosor, que crece en cada estado. */
  function grown(value: StyleValue<number>): PaintValue {
    return stateValue(value, context, (output, state) => plus(output, state?.grow ?? 0))
  }
  /** Un color, que el estado puede sustituir. */
  function colored(value: StyleValue<string>): PaintValue {
    return stateValue(value, context, (output, state) => state?.color ?? output)
  }
  const polygonOptions = {
    base,
    filter: withGeometry(IS_POLYGON, filter),
    opacity: layerOpacity,
    context,
  }
  const layers: LayerSpecification[] = [
    ...surfaceLayers(),
    glowLayer(ids.outlineGlow, IS_POLYGON, polygon.strokeColor, polygon.strokeWidth),
    {
      ...base,
      id: ids.outline,
      type: 'line',
      filter: withGeometry(IS_POLYGON, filter),
      layout: { 'line-join': 'round' },
      paint: {
        'line-color': toMaplibreValue(polygon.strokeColor),
        'line-width': grown(polygon.strokeWidth),
        'line-opacity': opacity(polygon.strokeOpacity),
        ...(polygon.strokeDash ? { 'line-dasharray': polygon.strokeDash } : {}),
      },
    } as unknown as LayerSpecification,
    glowLayer(ids.lineGlow, IS_LINE, line.color, line.width),
    ...optional(
      casingLayer(ids.casing, line, {
        base,
        filter: withGeometry(IS_LINE, filter),
        opacity: layerOpacity,
        context,
      }) ?? undefined,
    ),
    {
      ...base,
      id: ids.line,
      type: 'line',
      filter: withGeometry(IS_LINE, filter),
      layout: { 'line-cap': line.cap, 'line-join': line.join },
      paint: {
        'line-color': colored(line.color),
        'line-width': grown(line.width),
        'line-opacity': opacity(line.opacity),
        ...(line.dash ? { 'line-dasharray': line.dash } : {}),
        // Sustituye a `line-color`, también al color de los estados (el brillo sí se ve).
        ...(line.gradient && target.hasLineMetrics
          ? { 'line-gradient': lineGradient(line.gradient) }
          : {}),
      },
    } as unknown as LayerSpecification,
  ]
  const points =
    point.type === 'circle'
      ? circleLayers()
      : markerLayers(point, {
          base: { ...base, filter: withGeometry(IS_POINT, filter) },
          prefix,
          opacity: layerOpacity,
          selectionColor: options.selectionColor,
          context,
        })
  layers.push(...points.layers)

  /**
   * El relleno de los polígonos y, encima, su trama; o, con extrusión, solo
   * la extrusión (que hace de relleno).
   */
  function surfaceLayers(): LayerSpecification[] {
    if (polygon.extrusion) {
      return [extrusionLayer(ids.extrusion, polygon.extrusion, polygonOptions)]
    }
    const fill = {
      ...base,
      id: ids.fill,
      type: 'fill',
      filter: withGeometry(IS_POLYGON, filter),
      paint: {
        'fill-color': colored(polygon.fill),
        'fill-opacity': stateValue(polygon.fillOpacity, context, (output, state) =>
          times(
            state ? ['min', 1, ['+', output, state.fillOpacity]] : output,
            layerOpacity * (state?.opacity ?? 1),
          ),
        ),
      },
    } as unknown as LayerSpecification
    if (!polygon.pattern) return [fill]
    return [fill, patternLayer(ids.pattern, polygon.pattern, polygonOptions)]
  }

  /** Círculo y, debajo, su brillo (solo con tamaño en los estados que brillan). */
  function circleLayers(): GroupLayers {
    return {
      layers: [
        {
          ...base,
          id: ids.circleGlow,
          type: 'circle',
          filter: withGeometry(IS_POINT, filter),
          paint: {
            'circle-color': stateValue(point.color, context, (output, state) =>
              glowColor(state, output),
            ),
            'circle-radius': glowSize(point.radius),
            'circle-blur': GLOW.circleBlur,
            'circle-opacity': GLOW.opacity * layerOpacity,
          },
        } as unknown as LayerSpecification,
        {
          ...base,
          id: ids.circle,
          type: 'circle',
          filter: withGeometry(IS_POINT, filter),
          paint: {
            'circle-color': colored(point.color),
            'circle-radius': grown(point.radius),
            'circle-opacity': opacity(point.opacity),
            'circle-stroke-color': stateValue(
              point.strokeColor,
              context,
              (output, state) => state?.strokeColor ?? output,
            ),
            'circle-stroke-width': stateValue(point.strokeWidth, context, (output, state) =>
              state && state.strokeWidth > 0 ? ['max', state.strokeWidth, output] : output,
            ),
            'circle-stroke-opacity': opacity(point.strokeOpacity),
          },
        } as unknown as LayerSpecification,
      ],
      interactiveIds: [ids.circle],
      icons: {},
    }
  }

  /** Tamaño del brillo: el del elemento más lo que sobresale, solo en los estados que brillan. */
  function glowSize(value: StyleValue<number>): PaintValue {
    return stateValue(value, context, (output, state) =>
      state?.glow ? ['+', output, state.grow + GLOW.spread] : 0,
    )
  }

  /** Brillo bajo un borde o una línea: solo tiene grosor en los estados que brillan. */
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
        'line-color': stateValue(color, context, (output, state) => glowColor(state, output)),
        'line-width': glowSize(width),
        'line-blur': GLOW.lineBlur,
        'line-opacity': GLOW.opacity * layerOpacity,
      },
    } as unknown as LayerSpecification
  }

  return {
    layers,
    interactiveIds: [
      polygon.extrusion ? ids.extrusion : ids.fill,
      ids.outline,
      ...(line.casing ? [ids.casing] : []),
      ids.line,
      ...points.interactiveIds,
    ],
    icons: points.icons,
  }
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
