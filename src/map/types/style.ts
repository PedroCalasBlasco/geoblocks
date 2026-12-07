/**
 * Lenguaje de estilo de las capas vectoriales (GeoJSON, TopoJSON, KML, WFS y
 * MVT): un objeto JSON, sin funciones, que describe cómo se pinta cada
 * geometría y que la librería traduce igual a Leaflet y a MapLibre.
 *
 * Por ser serializable, el estilo se puede guardar, mandar desde un backend o
 * editar en vivo, y de él sale también la leyenda.
 *
 * @example
 * ```ts
 * const style: LayerStyle = {
 *   color: 'var(--gb-data-cat-2)',
 *   polygon: { fillOpacity: 0.5 },
 *   rules: [
 *     { label: 'Embalses', filter: ['==', 'tipo', 'embalse'], style: { color: 'var(--gb-data-cat-1)' } },
 *   ],
 * }
 * ```
 */

/**
 * Cómo se explica un valor calculado en la leyenda (`legendFromStyle`). No
 * cambia cómo se pinta la capa.
 */
export interface StyleValueLegend {
  /** Título del grupo en la leyenda. @default El nombre de la propiedad */
  title?: string
  /** Unidad de los valores (`'mm'`, `'m³/s'`...), formateada con el idioma activo. */
  unit?: string
  /** Texto de cada categoría de un `match`. @default La propia categoría */
  labels?: Record<string, string>
}

/** Valor que depende de una propiedad del elemento, por categorías. */
export interface StyleMatch<T> {
  /** Propiedad del elemento (`feature.properties`). */
  property: string
  /** Valor para cada categoría. Las claves son texto: el valor `3` busca la clave `'3'`. */
  match: Record<string, T>
  /** Valor si la propiedad falta o no está en `match`. */
  default: T
  /** Cómo se explica en la leyenda. */
  legend?: StyleValueLegend
}

/** Valor que depende de una propiedad numérica, por clases (umbrales). */
export interface StyleSteps<T> {
  /** Propiedad numérica del elemento. */
  property: string
  /**
   * Pares `[umbral, valor]`: cada valor se aplica desde su umbral (incluido)
   * hasta el siguiente. No hace falta darlos en orden.
   */
  steps: [number, T][]
  /** Valor por debajo del primer umbral, o si la propiedad falta o no es un número. */
  default: T
  /** Cómo se explica en la leyenda. */
  legend?: StyleValueLegend
}

/** Valor que se interpola de forma continua según una propiedad numérica (una rampa). */
export interface StyleInterpolate<T> {
  /** Propiedad numérica del elemento. */
  property: string
  /**
   * Pares `[valor de la propiedad, valor visual]`, con interpolación lineal
   * entre ellos (los colores, en RGB). Fuera del rango se usa el extremo; si
   * la propiedad falta o no es un número, el primero.
   */
  interpolate: [number, T][]
  /** Cómo se explica en la leyenda. */
  legend?: StyleValueLegend
}

/** Valor que cambia con el zoom del mapa, con interpolación lineal entre paradas. */
export interface StyleZoom<T> {
  /** Pares `[zoom, valor]`. */
  zoom: [number, T][]
}

/**
 * Valor de una propiedad visual: fijo o calculado a partir de los datos o del
 * zoom. Los colores admiten cualquier color CSS, también tokens del tema
 * (`'var(--gb-data-cat-3)'`), que se resuelven con el tema del mapa.
 */
export type StyleValue<T extends number | string> =
  T | StyleMatch<T> | StyleSteps<T> | StyleInterpolate<T> | StyleZoom<T>

/** Color fijo o calculado. */
export type ColorValue = StyleValue<string>

/** Número fijo o calculado. */
export type NumberValue = StyleValue<number>

/** Valor que se compara en un {@link StyleFilter}. */
export type StyleFilterValue = string | number | boolean | null

/**
 * Condición sobre las propiedades de un elemento, en forma de lista (como los
 * filtros de MapLibre, pero con el nombre de la propiedad directamente):
 *
 * - `['==', 'tipo', 'embalse']`, `['!=', 'tipo', 'embalse']`.
 * - `['>', 'caudal', 50]` (también `>=`, `<`, `<=`; solo con propiedades numéricas).
 * - `['in', 'nivel', ['naranja', 'rojo']]`, `['!in', ...]`.
 * - `['has', 'aforo']`, `['!has', 'aforo']`.
 * - `['all', ...]`, `['any', ...]` y `['!', filtro]` para combinarlas.
 */
export type StyleFilter =
  | ['==' | '!=', string, StyleFilterValue]
  | ['<' | '<=' | '>' | '>=', string, number]
  | ['in' | '!in', string, StyleFilterValue[]]
  | ['has' | '!has', string]
  | ['all' | 'any', ...StyleFilter[]]
  | ['!', StyleFilter]

/** Borde de un círculo o de un polígono. */
export interface StrokeStyle {
  /** Color del borde. @default Blanco en los círculos; el del relleno en los polígonos */
  color?: ColorValue
  /** Grosor, en píxeles. Con `0` no hay borde. @default 0 en los círculos, 2 en los polígonos */
  width?: NumberValue
  /** Opacidad, de 0 a 1. @default 1 */
  opacity?: NumberValue
  /** Patrón de discontinuidad en múltiplos del grosor, p. ej. `[2, 2]`. @default Línea continua */
  dash?: number[]
}

/** Cómo se pintan los puntos: un círculo. */
export interface PointStyle {
  /** Radio, en píxeles. @default 5 */
  radius?: NumberValue
  /** Color del relleno. @default `LayerStyle.color` */
  color?: ColorValue
  /** Opacidad del relleno, de 0 a 1. @default 1 */
  opacity?: NumberValue
  /** Borde del círculo. @default Sin borde */
  stroke?: StrokeStyle
}

/** Cómo se pintan las líneas. */
export interface LineStyle {
  /** Color. @default `LayerStyle.color` */
  color?: ColorValue
  /** Grosor, en píxeles. @default 2 */
  width?: NumberValue
  /** Opacidad, de 0 a 1. @default 1 */
  opacity?: NumberValue
  /** Patrón de discontinuidad en múltiplos del grosor, p. ej. `[2, 2]`. @default Línea continua */
  dash?: number[]
  /** Forma de los extremos. @default 'round' */
  cap?: 'butt' | 'round' | 'square'
  /** Forma de las esquinas. @default 'round' */
  join?: 'miter' | 'round' | 'bevel'
}

/** Cómo se pintan los polígonos. */
export interface PolygonStyle {
  /** Color del relleno. @default `LayerStyle.color` */
  fill?: ColorValue
  /** Opacidad del relleno, de 0 a 1. @default 0.35 */
  fillOpacity?: NumberValue
  /** Borde del polígono. @default Del color del relleno y 2 px */
  stroke?: StrokeStyle
}

/** Estilo de cada geometría. Es lo que define una capa y lo que cambia cada regla. */
export interface SymbolStyle {
  /**
   * Color común: el de todo lo que no tenga uno propio.
   *
   * @default El color primario del tema (`--gb-color-primary`)
   */
  color?: ColorValue
  /** Puntos. */
  point?: PointStyle
  /** Líneas. */
  line?: LineStyle
  /** Polígonos. */
  polygon?: PolygonStyle
}

/**
 * Una regla del estilo: los elementos que cumplen `filter` se pintan con su
 * `style`, mezclado sobre el estilo de la capa (solo cambia lo que indica).
 * Cada regla es una entrada de la leyenda.
 */
export interface StyleRule {
  /** Nombre de la regla en la leyenda. */
  label: string
  /** Qué elementos entran en la regla. */
  filter: StyleFilter
  /** Lo que cambia respecto al estilo de la capa. */
  style: SymbolStyle
}

/**
 * Estilo de una capa vectorial. Va en `LayerConfig.style`, y se aplica igual
 * en Leaflet y en MapLibre.
 */
export interface LayerStyle extends SymbolStyle {
  /**
   * Reglas, en orden: cada elemento usa la primera que cumple y, si no cumple
   * ninguna, el estilo de la capa.
   */
  rules?: StyleRule[]
}
