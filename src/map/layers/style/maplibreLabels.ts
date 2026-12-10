import type { ExpressionSpecification, LayerSpecification } from 'maplibre-gl'
import type { LabelPosition } from '@/map/types/style'
import { LABEL_FONT_FAMILIES, type LabelTextPart } from '@/map/utils/labelText'
import type { ResolvedLabelStyle } from './resolve'
import { IS_SELECTED } from './maplibreStates'
import { toMaplibreValue, type PaintValue } from './maplibreValues'

/**
 * Etiquetas de un grupo de capas de estilo en MapLibre: capas `symbol` solo
 * con texto. MapLibre las coloca y oculta las que chocan entre sí.
 *
 * El estilo del mapa no necesita `glyphs`: sin él, MapLibre dibuja el texto
 * con las fuentes del navegador (`text-font` se lee como una lista de
 * familias CSS, y la palabra `Bold` del primer nombre pone la negrita).
 */

/** Lo que comparten las etiquetas de una capa. */
export interface MaplibreLabelOptions {
  /** Propiedades comunes de las capas: fuente y, en MVT, su sub-capa. */
  base: Record<string, unknown>
  /** Prefijo de los ids de las capas del grupo. */
  prefix: string
  /** Filtro del grupo (el de su regla), sin la geometría. */
  filter: ExpressionSpecification | undefined
  /** Opacidad de la capa. */
  opacity: number
  /** Idioma de `Intl` con que se escriben los números. */
  locale: string
  /** Opacidad del atenuado si la capa atenúa ahora; `null` si no (las etiquetas solo se atenúan). */
  dimmedOpacity?: number | null
}

/**
 * Ancho máximo de línea, en ems: tan grande que el texto no se parte (Leaflet
 * tampoco lo parte, y así las dos etiquetas se ven igual).
 */
const NO_WRAP_WIDTH = 100

/** `text-anchor` es el punto del texto que cae en el elemento: el contrario de `position`. */
const TEXT_ANCHOR: Record<LabelPosition, string> = {
  center: 'center',
  top: 'bottom',
  bottom: 'top',
  left: 'right',
  right: 'left',
}

const GEOMETRY = {
  point: ['==', ['geometry-type'], 'Point'],
  line: ['==', ['geometry-type'], 'LineString'],
  polygon: ['==', ['geometry-type'], 'Polygon'],
} satisfies Record<string, ExpressionSpecification>

/**
 * Capas de etiquetas de un grupo, una por geometría: en los puntos, junto al
 * símbolo; en las líneas, en su centro y girada con ella; en los polígonos, en
 * su polo de inaccesibilidad (lo calcula MapLibre).
 *
 * @param label - Etiqueta resuelta del grupo.
 * @param options - Fuente, filtro, opacidad e idioma.
 * @returns Las capas, que van encima de todas las de la capa.
 */
export function labelLayers(
  label: ResolvedLabelStyle,
  options: MaplibreLabelOptions,
): LayerSpecification[] {
  const common = {
    ...options.base,
    type: 'symbol',
    ...(label.minZoom > 0 ? { minzoom: label.minZoom } : {}),
    paint: labelPaint(label, options.opacity, options.dimmedOpacity ?? null),
  }
  const layout = {
    'text-field': labelTextField(label.parts, options.locale, label.decimals),
    'text-size': toMaplibreValue(label.size),
    'text-font': labelFont(label.bold),
    'text-max-width': NO_WRAP_WIDTH,
    'text-allow-overlap': label.allowOverlap,
    'text-ignore-placement': label.allowOverlap,
  }
  function filterFor(geometry: ExpressionSpecification): ExpressionSpecification {
    return (
      options.filter ? ['all', geometry, options.filter] : geometry
    ) as ExpressionSpecification
  }
  return [
    {
      ...common,
      id: `${options.prefix}-polygon-label`,
      filter: filterFor(GEOMETRY.polygon),
      layout,
    },
    {
      ...common,
      id: `${options.prefix}-line-label`,
      filter: filterFor(GEOMETRY.line),
      layout: { ...layout, 'symbol-placement': 'line-center' },
    },
    {
      ...common,
      id: `${options.prefix}-point-label`,
      filter: filterFor(GEOMETRY.point),
      layout: {
        ...layout,
        'text-anchor': TEXT_ANCHOR[label.position],
        'text-radial-offset': radialOffset(label),
      },
    },
  ] as unknown as LayerSpecification[]
}

function labelPaint(
  label: ResolvedLabelStyle,
  opacity: number,
  dimmedOpacity: number | null,
): Record<string, PaintValue> {
  const textOpacity =
    dimmedOpacity === null
      ? opacity
      : (['case', IS_SELECTED, opacity, opacity * dimmedOpacity] as ExpressionSpecification)
  return {
    'text-color': toMaplibreValue(label.color),
    'text-halo-color': toMaplibreValue(label.haloColor),
    'text-halo-width': toMaplibreValue(label.haloWidth),
    ...(textOpacity === 1 ? {} : { 'text-opacity': textOpacity }),
  }
}

/**
 * Familia que pone la negrita en MapLibre: lee el grosor de la palabra `Bold`
 * del primer nombre de `text-font`. El navegador no la encuentra y pasa a la
 * siguiente. No puede empezar por `system-ui`: una palabra clave genérica no
 * puede formar parte de un nombre sin comillas, y MapLibre no las pone.
 */
const BOLD_FAMILY = 'GeoBlocks Bold'

/** `text-font`: las familias de las etiquetas, con la de la negrita delante si hace falta. */
export function labelFont(isBold: boolean): string[] {
  return isBold ? [BOLD_FAMILY, ...LABEL_FONT_FAMILIES] : [...LABEL_FONT_FAMILIES]
}

/** La separación con el punto en ems (lo que pide `text-radial-offset`), según el tamaño de letra. */
function radialOffset(label: ResolvedLabelStyle): PaintValue {
  return label.offset === 0 ? 0 : toMaplibreValue(label.offsetEm)
}

/**
 * `text-field` de una plantilla: el texto fijo tal cual y cada propiedad como
 * texto, con los números escritos en el idioma (`number-format`) y lo que
 * falta, vacío.
 *
 * @param parts - Trozos de la plantilla.
 * @param locale - Idioma de `Intl`.
 * @param decimals - Decimales máximos de los números.
 */
export function labelTextField(
  parts: LabelTextPart[],
  locale: string,
  decimals: number,
): ExpressionSpecification {
  const pieces = parts.map((part) => {
    if (typeof part === 'string') return part
    const value = ['get', part.property]
    return [
      'case',
      ['==', ['typeof', value], 'number'],
      formattedNumber(value, locale, decimals),
      ['to-string', value],
    ]
  })
  return ['concat', '', ...pieces] as ExpressionSpecification
}

/**
 * Un número con hasta `decimals` decimales. `number-format` descarta
 * `'max-fraction-digits': 0` (lo toma por falso y deja tres decimales), así
 * que sin decimales se redondea antes de formatear.
 */
function formattedNumber(value: unknown[], locale: string, decimals: number): unknown[] {
  if (decimals > 0) return ['number-format', value, { locale, 'max-fraction-digits': decimals }]
  return ['number-format', ['round', value], { locale }]
}
