import { patternSvg } from '@/core/utils/patterns'
import type { LeafletFeatureStyle, LeafletFillPattern } from './style/leaflet'

/**
 * Tramas de los polígonos en Leaflet: el relleno del trazado apunta a un
 * `<pattern>` (`fill="url(#id)"`) que vive en el `<defs>` del mismo SVG del
 * renderer. No en otro SVG aparte: la exportación del mapa serializa cada
 * SVG por separado (`leafletCapture.ts`), y la trama se perdería.
 */

const SVG_NS = 'http://www.w3.org/2000/svg'
/** Clase del `<defs>` de las tramas en el SVG del renderer. */
const DEFS_CLASS = 'gb-patterns'

/** Lo que tiene un trazado de Leaflet que hace falta para darle su trama. */
export interface PatternedSublayer {
  options?: LeafletFeatureStyle
  _renderer?: { _container?: Element }
}

/**
 * Id del `<pattern>` de una tesela: el mismo para la misma trama y colores,
 * así que los elementos que se pintan igual comparten tesela.
 *
 * @param pattern - La tesela.
 */
export function patternFillId(pattern: LeafletFillPattern): string {
  const text = `${pattern.kind}|${pattern.colors.background}|${pattern.colors.stroke}`
  let hash = 5381
  for (let index = 0; index < text.length; index++) {
    hash = ((hash << 5) + hash + text.charCodeAt(index)) >>> 0
  }
  return `gb-pattern-${hash.toString(36)}`
}

/**
 * El estilo de Leaflet con la trama como relleno (`url(#id)`). Sin trama,
 * tal cual. El `<pattern>` lo añade {@link syncPattern} cuando el trazado
 * ya está en su SVG.
 *
 * @param style - Estilo del elemento.
 */
export function withPatternFill(style: LeafletFeatureStyle): LeafletFeatureStyle {
  return style.pattern ? { ...style, fillColor: `url(#${patternFillId(style.pattern)})` } : style
}

/**
 * Asegura que el SVG de un trazado tiene el `<pattern>` de su trama. Sin
 * trama, o fuera de un renderer SVG, no hace nada.
 *
 * @param sublayer - El trazado.
 */
export function syncPattern(sublayer: PatternedSublayer): void {
  const pattern = sublayer.options?.pattern
  const svg = sublayer._renderer?._container
  if (!pattern || !svg || svg.namespaceURI !== SVG_NS) return
  const id = patternFillId(pattern)
  const defs = patternDefs(svg)
  if (defs.querySelector(`#${id}`)) return
  const markup = `<svg xmlns="${SVG_NS}">${patternSvg(id, pattern.kind, pattern.colors)}</svg>`
  const parsed = new DOMParser().parseFromString(markup, 'image/svg+xml').documentElement
  const element = parsed.firstElementChild
  if (element) defs.appendChild(svg.ownerDocument.importNode(element, true))
}

function patternDefs(svg: Element): Element {
  const existing = svg.querySelector(`:scope > defs.${DEFS_CLASS}`)
  if (existing) return existing
  const defs = svg.ownerDocument.createElementNS(SVG_NS, 'defs')
  defs.setAttribute('class', DEFS_CLASS)
  svg.insertBefore(defs, svg.firstChild)
  return defs
}
