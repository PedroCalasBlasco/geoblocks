import type { LocaleContext } from '@/core/composables/useLocale'
import type { LayerConfig, LayerType } from './layers'
import type { PatternKind } from '@/core/utils/patterns'
import type { LineGradientStop, MarkerShape } from './style'

/** Forma de una entrada de leyenda: un símbolo puntual/lineal/de área, un degradado, una imagen ya renderizada por el servidor, o texto libre. */
export type LegendType = 'symbol' | 'ramp' | 'image' | 'text'

/** De dónde viene la leyenda de una capa: pedida al servidor, calculada en el cliente a partir de sus datos/estilo, fijada a mano en `LayerConfig`, o detectada automáticamente (lo que decida el adapter). */
export type LegendSource = 'server' | 'client' | 'config' | 'auto'

/** Símbolo visual de un {@link LegendItem} de tipo `'symbol'`. */
export interface LegendSymbol {
  /** Qué se dibuja. `'marker'` es un marcador o un icono de `LayerStyle` (ver `shape`). */
  type: 'circle' | 'square' | 'line' | 'polygon' | 'marker'
  /** Color del relleno; en un icono suelto, el del icono. */
  color: string
  /** Diámetro, lado o grosor, en píxeles; en un marcador, su ancho. */
  size: number
  opacity: number
  /** Opacidad solo del relleno (polígonos), sin tocar el borde. @default `opacity` */
  fillOpacity?: number
  /** Color del borde; en una línea, el de su borde (`LineStyle.casing`). */
  strokeColor?: string
  /** Grosor del borde; en una línea, lo que su borde sobresale a cada lado. */
  strokeWidth?: number
  /**
   * Degradado de la línea, de izquierda a derecha (`LineStyle.gradient`).
   * Solo con `type: 'line'`.
   */
  gradient?: LineGradientStop[]
  /**
   * Trama del polígono, encima de su relleno (`PolygonStyle.pattern`), si es
   * fija. Solo con `type: 'polygon'`.
   */
  pattern?: { kind: PatternKind; color: string }
  /** Forma del marcador; `'none'`, un icono suelto. Solo con `type: 'marker'`. */
  shape?: MarkerShape | 'none'
  /** Trazado SVG de 24 × 24 del icono del marcador. Solo con `type: 'marker'`. */
  icon?: string
  /** Color del icono dentro de la forma. Solo con `type: 'marker'`. */
  iconColor?: string
}

/** Una entrada de leyenda (una fila): un valor/categoría y cómo se representa. */
export interface LegendItem {
  id: string
  label: string
  type: LegendType
  value?: string | number
  color?: string
  opacity?: number
  /** Tamaño fijo, o `[min, max]` si varía según el valor (p. ej. círculos proporcionales). */
  size?: number | [number, number]
  symbol?: LegendSymbol
  /** URL a una imagen ya renderizada (p. ej. un icono de WMS `GetLegendGraphic`). Solo con `type: 'image'`. */
  image?: string
  /** Degradado de la fila. Solo con `type: 'ramp'`, dentro de una lista de filas. */
  ramp?: LegendRamp
  /**
   * Grupo al que pertenece la fila dentro de la leyenda de su capa (p. ej.
   * "Caudal" para los círculos proporcionales). Las filas seguidas del mismo
   * grupo se muestran bajo un subtítulo.
   */
  group?: string
}

/** Leyenda de degradado continuo (p. ej. una capa COG de una sola banda con `colorScale`), en vez de una lista de {@link LegendItem} discretos. */
export interface LegendRamp {
  type: 'ramp'
  min: number
  max: number
  /** Nombre de una rampa conocida, o un mapa `valor → color` ya resuelto. */
  colormap: string | Record<string, string>
  /** Muestras discretas del degradado, para pintar las marcas/etiquetas de la leyenda. */
  steps: LegendItem[]
}

/** Qué puede ofrecer la leyenda de una capa concreta, análogo a `LayerCapabilities` (`src/map/types/layers.ts`) pero para `GBMapLegend`. */
export interface LegendCapabilities {
  canGenerateLegend: boolean
  source: LegendSource
  /** La capa admite editar sus propios símbolos/rampa desde la leyenda (p. ej. un estilo definido en `LayerConfig`, no impuesto por un servidor). */
  isEditable: boolean
  /** La leyenda puede agrupar sus entradas (p. ej. por sub-capa de un MVT). */
  supportsGroups: boolean
}

/**
 * Textos y formatos con los que un adapter escribe sus etiquetas, en el
 * idioma activo, y cómo convierte los iconos de los marcadores en trazados.
 * `GBMapLegend` pasa los de `useLocale()` y `provideIcons`; sin ellos,
 * español y solo los iconos que ya son trazados.
 */
export type LegendContext = Pick<LocaleContext, 't' | 'formatNumber' | 'formatUnit'> & {
  /** Convierte un icono (trazado o nombre) en un trazado SVG, o `''`. */
  resolveIcon?: (icon: string) => string
}

/**
 * Adapter de leyenda: sabe cómo generar la leyenda de un {@link LayerType}
 * concreto (`supports`). `GBMapLegend` no conoce los detalles de cada
 * protocolo/formato de capa — delega en el adapter correspondiente, igual
 * que `src/map/layers/` delega el renderizado de cada tipo en su propio
 * `render*` por motor.
 */
export interface LegendAdapter {
  name: string
  /** El `LayerType` que sabe manejar este adapter, p. ej. `'wms'`. */
  supports: LayerType
  canHandle(layer: LayerConfig): boolean
  generateLegend(layer: LayerConfig, context?: LegendContext): Promise<LegendItem[] | LegendRamp>
  getCapabilities(layer: LayerConfig): LegendCapabilities
}
