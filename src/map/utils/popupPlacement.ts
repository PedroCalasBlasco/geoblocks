import type { FeatureSelectedEvent } from '@/map/types/layers'
import type { ScreenPoint } from '@/map/types/map'

/** Medidas en píxeles. */
export interface PopupSize {
  width: number
  height: number
}

/** Dónde se pinta el popup, en píxeles desde la esquina superior izquierda del mapa. */
export interface PopupPlacement {
  left: number
  top: number
  /** Encima del punto o, si no cabe, debajo. */
  side: 'above' | 'below'
  /** Posición de la flecha, desde el borde izquierdo del popup: siempre apunta al punto. */
  arrowX: number
  /** Si el punto está dentro del mapa. Fuera de él, el popup no se enseña. */
  isVisible: boolean
  /**
   * Alto máximo cuando no cabe ni encima ni debajo: el hueco del lado con más
   * sitio (su contenido hace scroll). `null` si cabe entero.
   */
  maxHeight: number | null
}

/** Qué necesita {@link placePopup}. */
export interface PopupPlacementInput {
  /** El punto al que apunta, en píxeles del mapa. */
  anchor: ScreenPoint
  popup: PopupSize
  /** Tamaño del mapa. */
  viewport: PopupSize
  /** Separación entre el punto y el popup (lo que ocupa la flecha). */
  gap: number
  /** Distancia mínima del popup a los bordes del mapa. */
  margin: number
  /** Distancia mínima de la flecha a las esquinas del popup (las redondeadas). */
  arrowInset: number
}

/**
 * Punto al que apunta el popup de un elemento: el propio punto si es un
 * `Point` (así no depende de dónde cayó el clic dentro del símbolo) y, en
 * líneas y polígonos, el sitio del clic.
 *
 * @param event - El elemento seleccionado o señalado.
 * @returns `[lng, lat]`, como `FeatureSelectedEvent.coordinates`.
 */
export function popupAnchor(event: FeatureSelectedEvent): [number, number] {
  const geometry = event.feature.geometry
  const coordinates: unknown = geometry?.type === 'Point' ? geometry.coordinates : null
  if (Array.isArray(coordinates)) {
    const [lng, lat] = coordinates as unknown[]
    if (typeof lng === 'number' && typeof lat === 'number') return [lng, lat]
  }
  return event.coordinates
}

/**
 * Coloca el popup junto a su punto sin salirse del mapa: encima si cabe,
 * debajo si no y, si no cabe en ninguno, en el lado con más sitio y con el
 * alto de ese hueco.
 * En horizontal se desplaza hacia dentro cerca de los bordes, y la flecha
 * se mueve con él para seguir apuntando al punto.
 *
 * @param input - Punto, tamaños, separación y márgenes.
 * @returns Posición del popup y de su flecha.
 */
export function placePopup(input: PopupPlacementInput): PopupPlacement {
  const { anchor, popup, viewport, gap, margin, arrowInset } = input
  const left = clamp(anchor.x - popup.width / 2, margin, viewport.width - popup.width - margin)
  const side = sideFor(input)
  const room =
    side === 'above' ? anchor.y - gap - margin : viewport.height - anchor.y - gap - margin
  const maxHeight = popup.height > room ? Math.max(room, 0) : null
  const height = maxHeight ?? popup.height
  return {
    left,
    top: side === 'above' ? anchor.y - gap - height : anchor.y + gap,
    side,
    arrowX: clamp(anchor.x - left, arrowInset, popup.width - arrowInset),
    isVisible:
      anchor.x >= 0 && anchor.y >= 0 && anchor.x <= viewport.width && anchor.y <= viewport.height,
    maxHeight,
  }
}

function sideFor({ anchor, popup, viewport, gap, margin }: PopupPlacementInput): 'above' | 'below' {
  const roomAbove = anchor.y - gap - margin
  const roomBelow = viewport.height - anchor.y - gap - margin
  if (roomAbove >= popup.height) return 'above'
  if (roomBelow >= popup.height) return 'below'
  return roomAbove >= roomBelow ? 'above' : 'below'
}

/** `value` entre `min` y `max`; si no caben (popup más ancho que el mapa), `min`. */
function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(value, max))
}
