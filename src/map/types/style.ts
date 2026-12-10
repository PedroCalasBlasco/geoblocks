import type { PatternKind } from '@/core/utils/patterns'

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

/** Borde de un círculo, un marcador, un icono o un polígono. */
export interface StrokeStyle {
  /** Color del borde. @default Blanco en puntos; el del relleno en los polígonos */
  color?: ColorValue
  /**
   * Grosor, en píxeles. Con `0` no hay borde.
   *
   * @default 0 en círculos e iconos, 1,5 en los marcadores y 2 en los polígonos
   */
  width?: NumberValue
  /** Opacidad, de 0 a 1. @default 1 */
  opacity?: NumberValue
  /** Patrón de discontinuidad en múltiplos del grosor, p. ej. `[2, 2]`. @default Línea continua */
  dash?: number[]
}

/** Cómo se dibuja cada punto: un círculo, un marcador (forma con icono) o solo un icono. */
export type PointSymbolType = 'circle' | 'marker' | 'icon'

/** Forma de fondo de un marcador. */
export type MarkerShape = 'pin' | 'circle' | 'square' | 'diamond'

/** Qué punto del marcador o del icono cae sobre la coordenada. */
export type MarkerAnchor = 'center' | 'bottom'

/**
 * Icono de un punto: un trazado SVG de 24 × 24 (el formato de `@mdi/js`) o un
 * nombre (`'mdi:waves'`) que traduce el resolvedor de `provideIcons` a un
 * trazado. Fijo o por categorías o clases; no admite rampas ni zoom.
 */
export type IconStyleValue = string | StyleMatch<string> | StyleSteps<string>

/**
 * Cómo se pintan los puntos.
 *
 * En los marcadores y los iconos, los colores y el borde no pueden depender
 * del zoom: MapLibre compone cada marcador como una imagen, y el zoom solo
 * puede cambiar su tamaño, su giro y su opacidad.
 *
 * @example
 * ```ts
 * const point: PointStyle = {
 *   type: 'marker',
 *   shape: 'pin',
 *   color: { property: 'nivel', match: { rojo: 'var(--gb-alert-rojo)' }, default: 'var(--gb-alert-normal)' },
 *   icon: { property: 'tipo', match: { embalse: mdiWaves }, default: mdiGauge },
 * }
 * ```
 */
export interface PointStyle {
  /** Cómo se dibuja cada punto. @default 'circle' */
  type?: PointSymbolType
  /** Radio del círculo, en píxeles. Solo con `type: 'circle'`. @default 5 */
  radius?: NumberValue
  /**
   * Color del círculo, de la forma del marcador o del icono (con `type: 'icon'`).
   *
   * @default `LayerStyle.color`
   */
  color?: ColorValue
  /** Opacidad del círculo o del marcador entero, de 0 a 1. @default 1 */
  opacity?: NumberValue
  /**
   * Borde del círculo, de la forma del marcador o del contorno del icono.
   *
   * @default Sin borde en círculos e iconos; blanco de 1,5 px en los marcadores
   */
  stroke?: StrokeStyle
  /** Forma del marcador. Solo con `type: 'marker'`. @default 'pin' */
  shape?: MarkerShape
  /**
   * Ancho del marcador o del icono, en píxeles (el pin es algo más alto que
   * ancho). Solo con `type: 'marker'` o `'icon'`.
   *
   * @default 28 en los marcadores, 24 en los iconos
   */
  size?: NumberValue
  /**
   * Icono dentro del marcador o, con `type: 'icon'`, el propio símbolo (sin
   * icono, no se pinta nada). Un marcador sin icono es solo la forma.
   */
  icon?: IconStyleValue
  /** Color del icono dentro del marcador. Solo con `type: 'marker'`. @default '#ffffff' */
  iconColor?: ColorValue
  /**
   * Giro del marcador o del icono, en grados y en el sentido de las agujas
   * del reloj (p. ej. la dirección del viento desde una propiedad).
   *
   * @default 0
   */
  rotation?: NumberValue
  /** Qué punto cae sobre la coordenada. @default 'bottom' en el pin, 'center' en el resto */
  anchor?: MarkerAnchor
  /**
   * Pulso animado: un disco que sale del borde del símbolo, crece y se
   * desvanece, para llamar la atención sobre unos pocos puntos (estaciones en
   * aviso, la última lectura). Va en el simbolizador, así que una regla puede
   * ponérselo solo a los que cumplan algo. `true` usa el pulso por defecto.
   *
   * Lo mueve el reloj del mapa (`GBMap`, prop `animations`); con movimiento
   * reducido, `animations: 'off'`, en pausa o al exportar se pinta quieto: un
   * halo a medio crecer. En Leaflet cada punto con pulso se repinta en cada
   * fotograma: pensado para decenas de puntos, no para miles.
   *
   * @default Sin pulso
   * @example
   * ```ts
   * rules: [{ label: 'En aviso', filter: ['==', 'nivel', 'rojo'], style: { point: { pulse: true } } }]
   * ```
   */
  pulse?: PointPulseStyle | boolean
}

/** Pulso animado alrededor de un punto. */
export interface PointPulseStyle {
  /** Color del disco. @default El del punto */
  color?: ColorValue
  /** Píxeles que crece el disco más allá del borde del símbolo. @default 12 */
  radius?: number
  /** Segundos que dura cada pulso. @default 1.5 */
  period?: number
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
  /**
   * Borde de la línea: otra línea más ancha debajo, para que se lea sobre
   * cualquier fondo (calles, ríos sobre el relieve). `true` usa el borde por
   * defecto.
   *
   * @default Sin borde
   * @example
   * ```ts
   * line: { color: '#f59e0b', width: 4, casing: { color: '#7c2d12', width: 1 } }
   * ```
   */
  casing?: LineCasingStyle | boolean
  /**
   * Flechas a lo largo de la línea, en el sentido en que está dibujada (del
   * primer vértice al último): el sentido de la corriente de un río o de la
   * circulación. `true` usa las flechas por defecto.
   *
   * @default Sin flechas
   */
  arrows?: LineArrowsStyle | boolean
  /**
   * Degradado a lo largo de la línea, del principio (`0`) al final (`1`):
   * sustituye a `color`. No admite `dash`. Las teselas vectoriales (MVT) no
   * guardan la longitud de cada línea, así que ahí se pinta con `color`.
   *
   * @default Sin degradado
   * @example
   * ```ts
   * line: { width: 5, gradient: [[0, '#22c55e'], [0.5, '#eab308'], [1, '#dc2626']] }
   * ```
   */
  gradient?: LineGradientStop[]
  /**
   * Flujo animado («hormigas en marcha»): trazos que avanzan encima de la
   * línea en el sentido en que está dibujada, para enseñar el sentido y la
   * velocidad del agua en ríos, canales o trasvases. `true` usa el flujo por
   * defecto. Con movimiento reducido, `GBMap animations="off"` o al exportar,
   * los trazos se quedan quietos.
   *
   * @default Sin flujo
   * @example
   * ```ts
   * line: { width: 4, flow: { speed: { property: 'caudal', interpolate: [[0, 0.2], [500, 2]] } } }
   * ```
   */
  flow?: LineFlowStyle | boolean
  /**
   * Oleaje animado: líneas paralelas que salen del borde de la línea hacia un
   * lado, se alejan y se desvanecen, como olas que llegan a la costa o un
   * aviso costero. `true` usa el oleaje por defecto.
   *
   * Lo mueve el reloj del mapa (`GBMap`, prop `animations`); con movimiento
   * reducido, `animations: 'off'`, en pausa o al exportar se pinta quieto, con
   * las ondas a media vuelta. En Leaflet, que no tiene `line-offset`, cada onda
   * es la línea desplazada en píxeles: pensado para unas pocas líneas de costa.
   *
   * @default Sin oleaje
   * @example
   * ```ts
   * line: { color: 'var(--gb-data-seq-600)', width: 3, waves: { side: 'left', count: 4 } }
   * ```
   */
  waves?: LineWavesStyle | boolean
}

/** Oleaje animado junto a una línea. */
export interface LineWavesStyle {
  /** Color de las ondas. @default El de la línea */
  color?: ColorValue
  /** Ondas a la vez. @default 3 */
  count?: number
  /** Píxeles entre una onda y la siguiente. @default 6 */
  spacing?: number
  /** Grosor de cada onda, en píxeles. @default 1.5 */
  width?: number
  /** Segundos que tarda cada onda en ocupar el sitio de la siguiente. @default 2 */
  period?: number
  /**
   * Lado de la línea por el que salen, según el sentido en que está dibujada
   * (del primer vértice al último).
   *
   * @default 'right'
   */
  side?: 'left' | 'right'
}

/** Flujo animado a lo largo de una línea. */
export interface LineFlowStyle {
  /** Color de los trazos. @default 'var(--gb-color-surface, #ffffff)' */
  color?: ColorValue
  /**
   * Velocidad, en patrones (trazo + hueco) por segundo. Puede depender de los
   * datos (no del zoom): entonces se reparte en 8 niveles, los mismos en los
   * dos motores. `0` deja los trazos quietos.
   *
   * @default 1
   */
  speed?: NumberValue
  /** Largo del trazo y del hueco, en múltiplos del grosor de los trazos. @default [2, 3] */
  dash?: [number, number]
  /** Grosor de los trazos, como fracción del grosor de la línea. @default 0.5 */
  width?: number
  /** Si avanzan del último vértice al primero. @default false */
  reverse?: boolean
}

/** Borde de una línea: otra línea más ancha, debajo de ella. */
export interface LineCasingStyle {
  /** Color del borde. @default 'var(--gb-color-surface, #ffffff)' */
  color?: ColorValue
  /**
   * Píxeles que el borde sobresale a cada lado de la línea (con el grosor de
   * la línea, también si cambia por zoom o por estado).
   *
   * @default 1.5
   */
  width?: number
}

/** Flechas a lo largo de una línea. */
export interface LineArrowsStyle {
  /** Color de las flechas. @default El de la línea */
  color?: ColorValue
  /** Tamaño de cada flecha, en píxeles. @default 12 */
  size?: NumberValue
  /** Píxeles de pantalla entre una flecha y la siguiente. @default 100 */
  spacing?: number
  /** Si apuntan al revés: del último vértice al primero. @default false */
  reverse?: boolean
}

/**
 * Una parada del degradado de una línea: posición a lo largo de ella, de `0`
 * (el primer vértice) a `1` (el último), y su color CSS.
 */
export type LineGradientStop = [position: number, color: string]

/** Cómo se pintan los polígonos. */
export interface PolygonStyle {
  /** Color del relleno. @default `LayerStyle.color` */
  fill?: ColorValue
  /** Opacidad del relleno, de 0 a 1. @default 0.35 */
  fillOpacity?: NumberValue
  /** Borde del polígono. @default Del color del relleno y 2 px */
  stroke?: StrokeStyle
  /**
   * Trama encima del relleno (rayado, puntos...), para distinguir zonas sin
   * depender solo del color: una zona inundable, un espacio protegido, o
   * una impresión en blanco y negro.
   *
   * @default Sin trama
   * @example
   * ```ts
   * polygon: { fill: '#0891b2', pattern: { kind: 'diagonal' } }
   * ```
   */
  pattern?: PolygonPatternStyle
  /**
   * Polígonos en 3D, con una altura en metros (edificios, volumen de un
   * embalse). Solo en MapLibre, que puede inclinar el mapa (`pitch`); en
   * Leaflet se quedan planos, con su relleno. No se combina con `pattern`.
   *
   * @default Planos
   * @example
   * ```ts
   * polygon: { extrusion: { height: { property: 'altura', interpolate: [[0, 0], [100, 100]] } } }
   * ```
   */
  extrusion?: PolygonExtrusionStyle
}

/** Una trama de relleno, o ninguna. */
export type PolygonPatternKind = PatternKind | 'none'

/** Trama de un polígono, encima de su relleno. */
export interface PolygonPatternStyle {
  /**
   * La trama: `diagonal`, `diagonal-reverse`, `horizontal`, `vertical`,
   * `grid`, `dots` o `none`. Puede depender de los datos (`match`, `steps`),
   * pero no del zoom.
   */
  kind: StyleValue<PolygonPatternKind>
  /**
   * Color de las líneas o los puntos de la trama. Puede depender de los
   * datos, pero no del zoom.
   *
   * @default El del relleno
   */
  color?: ColorValue
}

/** Polígonos en 3D (solo MapLibre). */
export interface PolygonExtrusionStyle {
  /** Altura de la cara de arriba, en metros. */
  height: NumberValue
  /** Altura de la cara de abajo, en metros (p. ej. un piso que vuela). @default 0 */
  base?: NumberValue
  /** Color. @default El del relleno */
  color?: ColorValue
  /** Opacidad, de 0 a 1 (la misma para todos los polígonos de la capa). @default 0.9 */
  opacity?: number
}

/** Dónde va la etiqueta de un punto respecto a él. */
export type LabelPosition = 'center' | 'top' | 'bottom' | 'left' | 'right'

/** Contorno del texto de una etiqueta, para que se lea sobre cualquier fondo. */
export interface LabelHalo {
  /** Color del contorno. @default El color de superficie del tema (`--gb-color-surface`) */
  color?: ColorValue
  /** Grosor, en píxeles. Con `0` no hay contorno. @default 1.5 */
  width?: NumberValue
}

/**
 * Etiqueta de texto de cada elemento.
 *
 * - Puntos: junto al símbolo, en `position`.
 * - Líneas: en el centro de cada línea, girada con ella y siempre legible.
 * - Polígonos: en su polo de inaccesibilidad (el punto interior más alejado del borde).
 *
 * Las etiquetas que chocan con otra ya colocada se ocultan (salvo con
 * `allowOverlap`). En MapLibre, el texto se dibuja con las fuentes del
 * navegador, sin servidor de glifos. En Leaflet, las capas MVT no tienen etiquetas.
 *
 * @example
 * ```ts
 * const label: LabelStyle = { text: '{nombre} ({caudal} m³/s)', decimals: 1, minZoom: 8 }
 * ```
 */
export interface LabelStyle {
  /**
   * Texto, con las propiedades del elemento entre llaves: `'{nombre}'`,
   * `'{caudal} m³/s'`. Los números salen con el formato del idioma activo, y
   * una propiedad que falta, vacía. Sin texto no hay etiqueta: así una regla
   * puede cambiar solo el color de la etiqueta de la capa.
   */
  text?: string
  /** Tamaño de letra, en píxeles. @default 12 */
  size?: NumberValue
  /** Color del texto. @default El color de texto del tema (`--gb-color-text`) */
  color?: ColorValue
  /** Contorno del texto, o `false` para no tenerlo. @default Del color de superficie y 1,5 px */
  halo?: LabelHalo | false
  /** Texto en negrita. @default false */
  bold?: boolean
  /** Dónde va la etiqueta de un punto (en líneas y polígonos, siempre centrada). @default 'bottom' */
  position?: LabelPosition
  /**
   * Separación entre el punto y la etiqueta, en píxeles.
   *
   * @default La que deja libre el símbolo del punto (su radio o medio marcador) más 3 px
   */
  offset?: number
  /** Zoom desde el que se ven las etiquetas. @default Todos los zooms */
  minZoom?: number
  /** Si se pintan aunque choquen con otras etiquetas. @default false */
  allowOverlap?: boolean
  /** Decimales máximos de los números del texto. @default 2 */
  decimals?: number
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
  /** Etiqueta de texto, o `false` para quitar la de la capa en una regla. @default Sin etiqueta */
  label?: LabelStyle | false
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
 * Cómo cambia un elemento en un estado (al pasar el puntero, seleccionado o
 * atenuado), respecto a su propio estilo. Cada campo que se indica sustituye
 * al del aspecto por defecto del estado; el resto se queda.
 */
export interface FeatureStateStyle {
  /**
   * Píxeles que crecen el radio de los círculos, el grosor de las líneas y
   * los bordes, y el doble, el ancho de los marcadores.
   *
   * @default 1 al pasar el puntero, 2 seleccionado y 0 atenuado
   */
  grow?: number
  /** Color fijo del elemento (relleno, línea, círculo o marcador). @default Su color */
  color?: string
  /** Opacidad, que multiplica la del elemento. @default 1 */
  opacity?: number
  /** Cuánto sube la opacidad del relleno de los polígonos (se suma, hasta 1). @default 0.1 al pasar el puntero, 0.15 seleccionado y 0 atenuado */
  fillOpacity?: number
  /** Color del borde de círculos, polígonos y marcadores. @default Blanco al pasar el puntero y seleccionado; el suyo, atenuado */
  strokeColor?: string
  /** Grosor mínimo de ese borde, en píxeles. @default 1,5 al pasar el puntero, 2 seleccionado y el suyo atenuado */
  strokeWidth?: number
  /**
   * Brillo alrededor: `true` del color del elemento (en los marcadores, el
   * primario del tema), un color CSS o `false` sin brillo.
   *
   * @default Solo seleccionado
   */
  glow?: boolean | string
}

/** Aspecto de cada estado de los elementos de una capa. */
export interface FeatureStates {
  /** Al pasar el puntero, o al resaltarlo desde fuera (`MapAdapter.setHoveredFeature`). `false`: sin cambio. */
  hover?: FeatureStateStyle | false
  /** El elemento seleccionado. `false`: sin cambio. */
  selected?: FeatureStateStyle | false
  /**
   * El resto de elementos de la capa mientras uno de ellos está seleccionado.
   * `true` usa el aspecto por defecto (opacidad 0,35).
   *
   * @default Sin atenuar
   */
  dimmed?: FeatureStateStyle | boolean
}

/**
 * Cómo se resume una propiedad numérica de los puntos de un grupo: su suma,
 * su máximo o su mínimo. Solo cuentan los valores que son números.
 *
 * @example
 * ```ts
 * ['max', 'nivelNum'] // el peor nivel de aviso del grupo
 * ```
 */
export type ClusterAggregate = ['sum' | 'max' | 'min', string]

/** Número de puntos en el centro del grupo. */
export interface ClusterCountStyle {
  /** Color del número. @default Blanco */
  color?: string
  /** Tamaño de letra, en píxeles. @default 12 */
  size?: number
  /** Negrita. @default true */
  bold?: boolean
}

/**
 * Anillo alrededor del grupo con cuántos puntos hay de cada categoría de una
 * propiedad, como una tarta.
 */
export interface ClusterDonut {
  /** Propiedad de los puntos con la categoría. */
  property: string
  /** Color de cada categoría, en el orden en que salen en el anillo. Las claves son texto. */
  colors: Record<string, string>
  /** Color del resto de puntos (otra categoría o sin ella). @default '#888888' */
  default?: string
  /** Grosor del anillo, en píxeles. @default 5 */
  width?: number
  /** Cómo se explica en la leyenda (título y texto de cada categoría). */
  legend?: StyleValueLegend
}

/**
 * Agrupación de los puntos cercanos en un círculo con su número, para capas
 * con cientos o miles de puntos. Los valores del grupo pueden depender de
 * `point_count` (los puntos que tiene) o de un agregado de `aggregate`, pero
 * no del zoom.
 *
 * @example
 * ```ts
 * cluster: {
 *   radius: 60,
 *   color: { property: 'peorNivel', match: { 3: 'var(--gb-alert-rojo)' }, default: 'var(--gb-data-cat-1)' },
 *   aggregate: { peorNivel: ['max', 'nivelNum'] },
 * }
 * ```
 */
export interface ClusterStyle {
  /** Distancia, en píxeles, dentro de la cual se agrupan los puntos. @default 50 */
  radius?: number
  /** Zoom a partir del cual los puntos ya no se agrupan. @default 14 */
  maxZoom?: number
  /** Puntos mínimos para formar un grupo. @default 2 */
  minPoints?: number
  /** Si un clic en un grupo acerca el mapa hasta que se separa. @default true */
  zoomOnClick?: boolean
  /**
   * Radio del círculo, en píxeles.
   *
   * @default 14, 18 desde 10 puntos, 24 desde 100 y 30 desde 1000
   */
  size?: NumberValue
  /** Color del círculo. @default El color común de la capa si es fijo; si no, el primario del tema */
  color?: ColorValue
  /** Opacidad del círculo. @default 0.9 */
  opacity?: number
  /** Borde del círculo. @default Blanco de 2 px */
  stroke?: { color?: string; width?: number }
  /** Número de puntos en el centro, o `false` para no ponerlo. */
  count?: ClusterCountStyle | false
  /**
   * Propiedades que resumen los puntos de cada grupo, por nombre, para usarlas
   * en `size` o `color`.
   */
  aggregate?: Record<string, ClusterAggregate>
  /** Anillo con cuántos puntos hay de cada categoría. @default Sin anillo */
  donut?: ClusterDonut
}

/** Un número fijo o que cambia con el zoom (no con los datos). */
export type ZoomNumberValue = number | StyleZoom<number>

/** Una parada de la rampa del mapa de calor: densidad (de 0 a 1) y su color. */
export type HeatmapColorStop = [number, string]

/**
 * Mapa de calor: la densidad de los puntos, como una mancha que se colorea
 * según cuántos puntos (o cuánto peso) hay cerca.
 *
 * @example
 * ```ts
 * heatmap: {
 *   radius: { zoom: [[6, 15], [12, 40]] },
 *   weight: { property: 'lluvia', interpolate: [[0, 0], [50, 1]] },
 *   maxZoom: 12,
 * }
 * ```
 */
export interface HeatmapStyle {
  /** Radio de influencia de cada punto, en píxeles. Puede cambiar con el zoom. @default 20 */
  radius?: ZoomNumberValue
  /**
   * Cuánto aporta cada punto a la densidad: fijo o según sus datos (p. ej. la
   * lluvia de la estación). Los valores negativos cuentan como 0.
   *
   * @default 1
   */
  weight?: NumberValue
  /** Multiplica la densidad de todos los puntos. Puede cambiar con el zoom. @default 1 */
  intensity?: ZoomNumberValue
  /**
   * Color según la densidad, de 0 (sin puntos cerca) a 1 (densidad máxima o
   * más), como pares `[densidad, color]`. Al menos dos paradas.
   *
   * @default Transparente en 0 y la rampa secuencial del tema (`--gb-data-seq-*`)
   */
  colors?: HeatmapColorStop[]
  /** Opacidad del mapa de calor. Puede cambiar con el zoom. @default 0.8 */
  opacity?: ZoomNumberValue
  /**
   * Zoom desde el que la capa deja el mapa de calor y pinta sus elementos con
   * el resto del estilo.
   *
   * @default Siempre mapa de calor
   */
  maxZoom?: number
  /** Título del grupo de la leyenda. @default 'Densidad' */
  legend?: Pick<StyleValueLegend, 'title'>
}

/**
 * Cómo se rellenan los píxeles al ampliar un ráster por encima de su
 * resolución: mezclando los vecinos (`'linear'`, suave) o repitiendo el más
 * cercano (`'nearest'`, en bloques, para datos por clases).
 */
export type RasterResampling = 'linear' | 'nearest'

/**
 * Ajustes de color de una capa ráster (`wms`, `tiles`, `wmts` y `cog`), con
 * el mismo resultado en Leaflet y en MapLibre. Se aplican en este orden: tono,
 * saturación, contraste y brillo.
 *
 * @example
 * ```ts
 * raster: { saturation: -1, contrast: 0.2 } // en grises y con más contraste
 * ```
 */
export interface RasterStyle {
  /**
   * Brillo, de -1 a 1. Con valores positivos los oscuros se aclaran (en 1, todo
   * blanco) y con negativos los claros se oscurecen (en -1, todo negro).
   *
   * @default 0
   */
  brightness?: number
  /** Contraste, de -1 (todo gris medio) a 1 (máximo). @default 0 */
  contrast?: number
  /** Saturación, de -1 (en grises) a 1 (colores muy vivos). @default 0 */
  saturation?: number
  /** Giro del tono, en grados (180 cambia cada color por su opuesto). @default 0 */
  hueRotate?: number
  /** Cómo se amplían los píxeles. @default 'linear' */
  resampling?: RasterResampling
}

/**
 * Estilo de una capa. Va en `LayerConfig.style`, y se aplica igual en Leaflet
 * y en MapLibre. Las capas ráster solo usan `raster`, y las vectoriales lo
 * ignoran.
 */
export interface LayerStyle extends SymbolStyle {
  /**
   * Reglas, en orden: cada elemento usa la primera que cumple y, si no cumple
   * ninguna, el estilo de la capa.
   */
  rules?: StyleRule[]
  /**
   * Aspecto al pasar el puntero, seleccionado y atenuado.
   *
   * @example
   * ```ts
   * states: { hover: { color: 'var(--gb-color-primary)' }, dimmed: true }
   * ```
   */
  states?: FeatureStates
  /**
   * Texto que sale junto al puntero al pasar por un elemento, con sus
   * propiedades entre llaves (como `LabelStyle.text`): `'{nombre} · {caudal} m³/s'`.
   * Los números, en el formato del idioma activo.
   *
   * @default Sin tooltip
   */
  tooltip?: string
  /**
   * Agrupa los puntos cercanos (`true`, con los valores por defecto). La capa
   * solo pinta entonces sus puntos: las líneas y los polígonos se quedan fuera.
   *
   * @default Sin agrupar
   */
  cluster?: ClusterStyle | boolean
  /**
   * Pinta los puntos como un mapa de calor (`true`, con los valores por
   * defecto). Hasta `maxZoom`, la capa es solo el mapa de calor de sus puntos:
   * ni líneas, ni polígonos, ni clics. No se combina con `cluster`.
   *
   * @default Sin mapa de calor
   */
  heatmap?: HeatmapStyle | boolean
  /**
   * Ajustes de color de las capas ráster (`wms`, `tiles`, `wmts` y `cog`).
   *
   * @default Sin ajustes
   */
  raster?: RasterStyle
  /**
   * Partículas de las capas `'vectorfield'` (viento, corrientes). Las demás
   * capas lo ignoran.
   *
   * @default Partículas del color del texto, como en {@link ParticlesStyle}
   * @example
   * ```ts
   * particles: {
   *   color: { property: 'speed', interpolate: [[0, 'var(--gb-data-seq-200)'], [20, 'var(--gb-data-seq-700)']] },
   *   density: 30,
   * }
   * ```
   */
  particles?: ParticlesStyle
  /**
   * Oleaje de las capas `'vectorfield'`: crestas que avanzan con la dirección
   * del campo y, cerca de la costa (`mask.coast`), frenan, giran hasta
   * ponerse paralelas a ella y rompen con espuma. En vez de las partículas:
   * una capa `'vectorfield'` pinta una sola cosa (partículas, crestas, velos, precipitación,
   * flechas, barbas o líneas de corriente).
   *
   * @default Sin crestas (partículas)
   * @example
   * ```ts
   * crests: { height: 'hs', period: 'tp', mode: 'both' }
   * ```
   */
  crests?: CrestsStyle
  /**
   * Flechas quietas de una capa `'vectorfield'`, en una rejilla anclada al
   * mapa: hacia dónde va el campo y, con su largo y su color, con qué fuerza.
   * En vez de las partículas (una capa pinta una sola cosa).
   *
   * @default Sin flechas (partículas)
   * @example
   * ```ts
   * arrows: { spacing: 30, color: { property: 'speed', interpolate: [[0, '#93c5fd'], [1, '#1e3a8a']] } }
   * ```
   */
  arrows?: ArrowsStyle
  /**
   * Barbas de viento de una capa `'vectorfield'`, en una rejilla anclada al
   * mapa: el asta apunta hacia de dónde viene el viento y las barbas dicen su
   * fuerza en nudos (media barba 5, barba 10, banderín 50). En vez de las
   * partículas (una capa pinta una sola cosa).
   *
   * @default Sin barbas (partículas)
   * @example
   * ```ts
   * barbs: { spacing: 42, units: 'm/s' }
   * ```
   */
  barbs?: BarbsStyle
  /**
   * Líneas de corriente de una capa `'vectorfield'`: líneas que siguen el
   * campo, repartidas a la misma distancia unas de otras, con puntas de
   * flecha. En vez de las partículas (una capa pinta una sola cosa).
   *
   * @default Sin líneas de corriente (partículas)
   * @example
   * ```ts
   * streamlines: { spacing: 22, arrows: true }
   * ```
   */
  streamlines?: StreamlinesStyle
  /**
   * Nubes, calima o ceniza de una capa `'vectorfield'`: un velo cuya densidad
   * sale de una banda (cobertura nubosa, concentración de polvo) y cuya
   * textura avanza con el viento de cada punto. En vez de las partículas
   * (una capa pinta una sola cosa).
   *
   * @default Sin velos (partículas)
   * @example
   * ```ts
   * clouds: { band: 'cover', range: [0, 100] }
   * clouds: { look: 'haze', band: 'dust' }
   * ```
   */
  clouds?: CloudsStyle
  /**
   * Lluvia o nieve de una capa `'vectorfield'`: gotas o copos que nacen
   * donde hay precipitación (más cuanto más intensa) y caen arrastrados por
   * el viento. En vez de las partículas (una capa pinta una sola cosa).
   *
   * @default Sin precipitación (partículas)
   * @example
   * ```ts
   * precipitation: { band: 'rate', range: [0, 30] }
   * precipitation: { look: 'snow', band: 'rate' }
   * precipitation: { band: 'rate', snow: { band: 't2m', below: 1 } }   // con cota de nieve
   * ```
   */
  precipitation?: PrecipitationStyle
  /**
   * Fundido y precarga de una capa `'frames'` (radar, satélite). Las demás
   * capas lo ignoran.
   *
   * @default Fundido de 300 ms y 2 fotogramas precargados a cada lado
   * @example
   * ```ts
   * frames: { fade: 500, preload: 3 }
   * ```
   */
  frames?: FramesStyle
  /**
   * Cómo pasa una capa `'vectorfield'` de un instante a otro cuando cambia
   * `options.current` (campos que cambian en el tiempo).
   *
   * @default Transición de 1500 ms
   * @example
   * ```ts
   * time: { transition: 2000 } // con GBMapTimeControls a step-ms 2000: sin saltos
   * ```
   */
  time?: FieldTimeStyle
  /**
   * Control de las animaciones de la capa (`line.flow`, `point.pulse`,
   * `line.waves` y las partículas).
   *
   * @default Al ritmo de cada efecto, sin pausa
   */
  animation?: LayerAnimation
}

/**
 * Cómo se pintan las partículas de un campo de vectores: cada una sigue el
 * campo durante unos segundos, deja una estela que se desvanece y vuelve a
 * salir en otro sitio.
 */
export interface ParticlesStyle {
  /**
   * Color de cada partícula. Puede depender de su velocidad con la propiedad
   * `'speed'` (en las unidades de los datos, normalmente m/s) o de cualquier
   * banda del campo (`VectorFieldGrid.values`, p. ej. `'hs'`), no del zoom.
   *
   * @default 'var(--gb-color-text, #0f172a)'
   */
  color?: ColorValue
  /** Grosor de la estela, en píxeles. @default 1.5 */
  width?: number
  /** Partículas por cada 100 × 100 píxeles de la vista. @default 30 */
  density?: number
  /**
   * Cuánto queda de la estela de un fotograma al siguiente, de 0 (sin estela)
   * a menos de 1 (estelas largas).
   *
   * @default 0.9
   */
  trail?: number
  /** Multiplicador de la velocidad con que avanzan las partículas. @default 1 */
  speed?: number
}

/**
 * Cómo se pintan las crestas del oleaje: `'texture'` tiñe el agua con el
 * perfil de cada ola (frente empinado hacia la costa, espalda larga) y la
 * espuma; `'lines'` dibuja solo la línea de cada cresta; `'both'`, las dos.
 */
export type CrestsMode = 'texture' | 'lines' | 'both'

/**
 * El oleaje como crestas que llegan a la costa. No es un modelo de oleaje:
 * es una aproximación visual. Mar adentro las crestas son rectas, con la
 * dirección media del campo en la vista; en la franja somera (los
 * `shallow` metros junto a la costa de `mask.coast`) frenan con la raíz de la
 * distancia a la costa, como con la profundidad, así que giran, se juntan y
 * crecen, y en la orilla rompen con espuma.
 */
export interface CrestsStyle {
  /** Qué se pinta. @default 'both' */
  mode?: CrestsMode
  /**
   * Color de las crestas y de la espuma. Puede depender de `'speed'` o de una
   * banda del campo (p. ej. `'hs'`), no del zoom.
   *
   * @default '#ffffff'
   */
  color?: ColorValue
  /**
   * Banda con la altura significativa, en metros: de ella salen la fuerza de
   * cada cresta y lo ancha que es la rompiente.
   *
   * @default 'speed' (el módulo del campo)
   */
  height?: string
  /**
   * Periodo del oleaje, en segundos, o la banda que lo trae (se usa su media
   * en la vista). Marca la separación y el ritmo de las crestas.
   *
   * @default 10
   */
  period?: number | string
  /** Píxeles entre dos crestas mar adentro por cada segundo de periodo. @default 6 */
  spacing?: number
  /** Multiplicador del ritmo con que avanzan. @default 1 */
  speed?: number
  /**
   * Anchura de la franja somera junto a la costa, en metros: donde las
   * crestas frenan y giran.
   *
   * @default El ancho de `mask.coast` (2000 si no se da)
   */
  shallow?: number
  /** Si rompen en la orilla dejando espuma. @default true */
  foam?: boolean
  /** Grosor de las líneas de cresta (`'lines'` y `'both'`), en píxeles. @default 1.5 */
  width?: number
}

/**
 * Flechas quietas de un campo de vectores. Se pintan una vez por vista, en
 * los centros de una rejilla anclada al mapa (no se mueven al arrastrarlo).
 */
export interface ArrowsStyle {
  /** Píxeles entre dos flechas. @default 30 */
  spacing?: number
  /**
   * Color de las flechas. Puede depender de `'speed'` o de una banda del
   * campo, no del zoom.
   *
   * @default 'var(--gb-color-text, #0f172a)'
   */
  color?: ColorValue
  /** Grosor del trazo, en píxeles. @default 1.5 */
  width?: number
  /**
   * Largo de cada flecha: `'speed'` lo hace crecer con la velocidad (del 35 %
   * al 95 % de `spacing`, sin pintar las de menos del 8 % del máximo), y un
   * número lo fija en píxeles.
   *
   * @default 'speed'
   */
  length?: 'speed' | number
}

/** Unidades de la velocidad de los datos, para pasarla a nudos en las barbas. */
export type BarbsUnits = 'm/s' | 'kt' | 'km/h'

/**
 * Barbas de viento de un campo de vectores (convención de la OMM). Se pintan
 * una vez por vista, en los centros de una rejilla anclada al mapa. En el
 * hemisferio norte las barbas van del lado de las bajas presiones (a la
 * derecha del asta, mirando hacia de dónde viene el viento) y en el sur, al
 * otro lado. Por debajo de 2,5 nudos se pinta un círculo de calma.
 */
export interface BarbsStyle {
  /** Píxeles entre dos barbas. @default 42 */
  spacing?: number
  /**
   * Color de las barbas. Puede depender de `'speed'` o de una banda del
   * campo, no del zoom.
   *
   * @default 'var(--gb-color-text, #0f172a)'
   */
  color?: ColorValue
  /** Grosor del trazo, en píxeles. @default 1.3 */
  width?: number
  /** Unidades de la velocidad de los datos. @default 'm/s' */
  units?: BarbsUnits
}

/**
 * Líneas de corriente de un campo de vectores: siguen el campo y se reparten
 * a la misma distancia unas de otras (Jobard y Lefer). Se calculan una vez por
 * vista. El grosor crece algo con la velocidad.
 */
export interface StreamlinesStyle {
  /** Píxeles entre dos líneas. @default 22 */
  spacing?: number
  /**
   * Color de las líneas. Puede depender de `'speed'` o de una banda del
   * campo, no del zoom: cambia a lo largo de cada línea.
   *
   * @default 'var(--gb-color-text, #0f172a)'
   */
  color?: ColorValue
  /** Grosor del trazo a la velocidad media, en píxeles. @default 1.5 */
  width?: number
  /**
   * Si llevan puntas de flecha cada 90 px, en el sentido del campo. Con
   * `flow`, solo en la versión quieta: en movimiento, el sentido lo dan las
   * ráfagas.
   *
   * @default true
   */
  arrows?: boolean
  /**
   * Movimiento: la línea queda tenue y por ella viajan ráfagas brillantes
   * con estela, más deprisa donde el campo es más fuerte. `true` usa el
   * movimiento por defecto. Lo mueve el reloj del mapa (`GBMap`, prop
   * `animations`); con movimiento reducido, `animations: 'off'`, en pausa o
   * al exportar, las líneas se pintan quietas, como sin `flow`.
   *
   * @default Quietas
   * @example
   * ```ts
   * streamlines: { spacing: 26, flow: true }
   * streamlines: { flow: { speed: 0.5 } }   // ráfagas más lentas
   * ```
   */
  flow?: StreamlinesFlowStyle | boolean
}

/**
 * Aspecto de un velo: `'clouds'`, nubes blancas con grumos y bordes, que
 * tapan más cielo cuanta más densidad, con una sombra debajo; `'haze'`, un
 * velo tintado sin bordes y estirado en el sentido del viento (calima,
 * ceniza, humo disperso).
 */
export type CloudsLook = 'clouds' | 'haze'

/**
 * Un velo que avanza con el campo (`LayerStyle.clouds`). La banda es una
 * foto (no cambia); lo que se mueve es la textura de dentro, con el viento
 * de cada punto. Con movimiento reducido, `animations: 'off'`, en pausa o al
 * exportar, se pinta la misma textura parada.
 */
export interface CloudsStyle {
  /** Aspecto del velo. @default 'clouds' */
  look?: CloudsLook
  /**
   * Banda de la densidad (cobertura nubosa, concentración...). Sin banda, el
   * velo cubre todo el campo por igual.
   *
   * @default Densidad uniforme
   */
  band?: string
  /**
   * Valores de la banda que corresponden a densidad 0 y 1; fuera, se
   * recortan. Para una cobertura en %, `[0, 100]`.
   *
   * @default El mínimo y el máximo de la banda en los datos
   */
  range?: [number, number]
  /**
   * Color del velo, fijo: no depende de los datos (la densidad ya va en la
   * opacidad). Igual en los dos temas, como las nubes y el polvo reales.
   *
   * @default '#ffffff' con `look: 'clouds'`; '#b8782e' (ocre) con `'haze'`
   */
  color?: string
  /** Opacidad donde la densidad es máxima, de 0 a 1. @default 0.9 con `'clouds'`; 0.85 con `'haze'` */
  opacity?: number
  /**
   * Tamaño de los grumos de la textura, en píxeles (con `'haze'`, su anchura:
   * a lo largo del viento miden el triple).
   *
   * @default 38 con `'clouds'`; 34 con `'haze'`
   */
  scale?: number
  /** Multiplica lo deprisa que avanza la textura; `0` la deja quieta. @default 1 */
  speed?: number
  /** Sombra oscura desplazada debajo del velo, para que se lea sobre un mapa claro. @default true con `'clouds'`; false con `'haze'` */
  shadow?: boolean
}

/**
 * Cómo cae la precipitación: `'rain'`, trazos finos que caen deprisa,
 * inclinados por el viento; `'snow'`, copos que bajan despacio y se
 * balancean.
 */
export type PrecipitationLook = 'rain' | 'snow'

/** Dónde la precipitación es nieve (`PrecipitationStyle.snow`). */
export interface PrecipitationSnowLine {
  /** Banda que decide la fase, p. ej. la temperatura a 2 m. */
  band: string
  /** Por debajo de este valor de la banda cae nieve; por encima, lluvia. */
  below: number
}

/**
 * Lluvia o nieve que cae con el viento (`LayerStyle.precipitation`). Las
 * gotas y los copos son pocos cientos o miles, repartidos al azar según la
 * intensidad: no es un modelo, es una imagen de dónde y cuánto llueve. Con
 * movimiento reducido, `animations: 'off'`, en pausa o al exportar se pinta
 * un instante quieto.
 */
export interface PrecipitationStyle {
  /** Cómo cae. Con `snow`, la fase la decide la banda y esto no se usa. @default 'rain' */
  look?: PrecipitationLook
  /**
   * Banda de la intensidad (mm/h, dBZ...). Sin banda, cae igual en todo el
   * campo.
   *
   * @default Intensidad uniforme
   */
  band?: string
  /**
   * Valores de la banda sin precipitación y con la máxima; por debajo del
   * primero no cae nada, y por encima del segundo, como en el máximo.
   *
   * @default `[0, máximo de la banda]`
   */
  range?: [number, number]
  /**
   * Cota de nieve: donde la banda queda por debajo de `below` cae nieve, y
   * lluvia en lo demás.
   *
   * @default Todo con el aspecto de `look`
   */
  snow?: PrecipitationSnowLine
  /**
   * Color de las gotas y de los copos (sin depender de los datos).
   *
   * @default 'var(--gb-data-seq-600, #184f95)' en la lluvia (azul que se lee en los dos temas); '#ffffff' en la nieve
   */
  color?: string
  /** Multiplica cuántas gotas o copos hay. @default 1 */
  density?: number
  /** Multiplica lo deprisa que caen y avanzan; `0` las deja quietas. @default 1 */
  speed?: number
}

/** Movimiento de las líneas de corriente (`StreamlinesStyle.flow`). */
export interface StreamlinesFlowStyle {
  /**
   * Velocidad de las ráfagas, que se multiplica por la del control
   * `animation` de la capa. A 1, una ráfaga recorre 60 px por segundo donde
   * el campo llega a su máximo.
   *
   * @default 1
   */
  speed?: number
}

/**
 * El paso de un instante a otro en un campo de vectores que cambia en el
 * tiempo: el campo se interpola celda a celda (`u`, `v` y las bandas) del
 * instante anterior al nuevo.
 */
export interface FieldTimeStyle {
  /**
   * Duración de la transición, en milisegundos; 0, el instante nuevo entra de
   * golpe. Si es parecida al paso de `GBMapTimeControls` (`step-ms`), el
   * campo parece avanzar sin saltos. Con movimiento reducido,
   * `animations="off"` en GBMap, en pausa o al exportar, el cambio es
   * inmediato.
   *
   * @default 1500
   */
  transition?: number
}

/** Cómo pasa una capa `'frames'` de un fotograma al siguiente. */
export interface FramesStyle {
  /**
   * Duración del fundido entre dos fotogramas, en milisegundos; 0, sin
   * fundido. Con movimiento reducido, `animations="off"` en GBMap o al
   * exportar, el cambio es inmediato.
   *
   * @default 300
   */
  fade?: number
  /**
   * Fotogramas que se tienen cargados a cada lado del que se ve, para que al
   * avanzar o retroceder ya estén. La capa carga como mucho `2 × preload + 1`
   * fotogramas a la vez.
   *
   * @default 2
   */
  preload?: number
}

/** Control de las animaciones de una capa. */
export interface LayerAnimation {
  /** Multiplica la velocidad de todos los efectos de la capa. @default 1 */
  speed?: number
  /** Deja los efectos de la capa en su versión quieta. @default false */
  paused?: boolean
}
