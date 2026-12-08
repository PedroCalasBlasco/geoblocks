import type {
  ColorValue,
  LineArrowsStyle,
  LineCasingStyle,
  LineFlowStyle,
  LineWavesStyle,
  LineGradientStop,
  NumberValue,
} from '@/map/types/style'
import { flowSpeedLevels } from '@/map/utils/lineFlow'
import { interpolateColor, usesZoom } from '@/map/utils/styleExpressions'
import type { ResolvedLayerStyle } from './resolve'

/**
 * Resolución del borde, las flechas y el degradado de las líneas: los
 * valores por defecto y las comprobaciones, comunes a los dos motores.
 */

/** Valores por defecto del borde y las flechas de las líneas. */
export const LINE_DECORATION_DEFAULTS = {
  casingColor: 'var(--gb-color-surface, #ffffff)',
  casingWidth: 1.5,
  arrowSize: 12,
  arrowSpacing: 100,
  flowColor: 'var(--gb-color-surface, #ffffff)',
  flowSpeed: 1,
  flowDash: [2, 3] as [number, number],
  flowWidth: 0.5,
  waveCount: 3,
  waveSpacing: 6,
  waveWidth: 1.5,
  wavePeriod: 2,
  waveSide: 'right',
} as const

/** El borde de una línea, con todo resuelto. */
export interface ResolvedLineCasing {
  color: ColorValue
  /** Píxeles que sobresale a cada lado de la línea. */
  width: number
}

/** Las flechas de una línea, con todo resuelto. */
export interface ResolvedLineArrows {
  color: ColorValue
  /** Tamaño de cada flecha, en píxeles. */
  size: NumberValue
  /** Píxeles de pantalla entre flechas. */
  spacing: number
  /** Si apuntan del último vértice al primero. */
  reverse: boolean
}

/** El flujo animado de una línea, con todo resuelto. */
export interface ResolvedLineFlow {
  color: ColorValue
  /** Velocidad de cada elemento, en patrones por segundo. */
  speed: NumberValue
  /** Niveles en que se reparte la velocidad (uno si es fija), de menor a mayor. */
  speedLevels: number[]
  /** Largo del trazo y del hueco, en múltiplos del grosor de los trazos. */
  dash: [number, number]
  /** Grosor de los trazos, como fracción del de la línea. */
  width: number
  reverse: boolean
}

/** El oleaje de una línea, con todo resuelto. */
export interface ResolvedLineWaves {
  color: ColorValue
  /** Ondas a la vez. */
  count: number
  /** Píxeles entre ondas. */
  spacing: number
  /** Grosor de cada onda, en píxeles. */
  width: number
  /** Segundos de cada vuelta. */
  period: number
  /** `1` a la derecha de la línea y `-1` a la izquierda (el signo de `line-offset`). */
  side: 1 | -1
}

/** Cómo resolver los colores (tokens del tema incluidos) de un valor del estilo. */
type ColorMapper = (value: ColorValue) => ColorValue

/**
 * Resuelve el borde de una línea.
 *
 * @param casing - El de `LineStyle.casing`.
 * @param color - Cómo resolver sus colores.
 * @returns El borde, o `null` si no tiene.
 * @throws Si el grosor es negativo.
 */
export function resolveLineCasing(
  casing: LineCasingStyle | boolean | undefined,
  color: ColorMapper,
): ResolvedLineCasing | null {
  if (!casing) return null
  const own = casing === true ? {} : casing
  const width = own.width ?? LINE_DECORATION_DEFAULTS.casingWidth
  if (!(width >= 0))
    throw new Error('El borde de una línea (`casing.width`) no puede ser negativo.')
  return { color: color(own.color ?? LINE_DECORATION_DEFAULTS.casingColor), width }
}

/**
 * Resuelve las flechas de una línea.
 *
 * @param arrows - Las de `LineStyle.arrows`.
 * @param lineColor - Color de la línea ya resuelto: el de las flechas sin color propio.
 * @param color - Cómo resolver sus colores.
 * @returns Las flechas, o `null` si no tiene.
 * @throws Si la separación no es mayor que cero, o si el color depende del zoom (va en la
 *   imagen de la flecha en MapLibre, como el de los marcadores).
 */
export function resolveLineArrows(
  arrows: LineArrowsStyle | boolean | undefined,
  lineColor: ColorValue,
  color: ColorMapper,
): ResolvedLineArrows | null {
  if (!arrows) return null
  const own = arrows === true ? {} : arrows
  const spacing = own.spacing ?? LINE_DECORATION_DEFAULTS.arrowSpacing
  if (!(spacing > 0)) {
    throw new Error('La separación de las flechas (`arrows.spacing`) tiene que ser mayor que cero.')
  }
  const arrowColor = own.color === undefined ? lineColor : color(own.color)
  if (typeof arrowColor === 'object' && usesZoom(arrowColor)) {
    throw new Error('El color de las flechas de una línea no puede depender del zoom.')
  }
  return {
    color: arrowColor,
    size: own.size ?? LINE_DECORATION_DEFAULTS.arrowSize,
    spacing,
    reverse: own.reverse ?? false,
  }
}

/**
 * Resuelve el degradado de una línea.
 *
 * @param gradient - El de `LineStyle.gradient`.
 * @param dash - Patrón de discontinuidad de la línea: MapLibre no pinta los dos a la vez.
 * @param resolveColor - Cómo resolver un color CSS.
 * @returns Las paradas con sus colores resueltos, o `null` sin degradado.
 * @throws Si la línea es discontinua, o si las posiciones no van de 0 a 1 en orden creciente.
 */
export function resolveLineGradient(
  gradient: LineGradientStop[] | undefined,
  dash: number[] | null,
  resolveColor: (color: string) => string,
): LineGradientStop[] | null {
  if (!gradient?.length) return null
  if (dash)
    throw new Error('Una línea con degradado (`gradient`) no puede ser discontinua (`dash`).')
  const isAscending = gradient.every(
    ([position], index) =>
      position >= 0 && position <= 1 && (index === 0 || position > (gradient[index - 1]?.[0] ?? 0)),
  )
  if (!isAscending) {
    throw new Error(
      'Las posiciones del degradado de una línea van de 0 a 1, en orden estrictamente creciente.',
    )
  }
  return gradient.map(([position, stopColor]) => [position, resolveColor(stopColor)])
}

/**
 * Color del degradado en un punto de la línea, interpolado en RGB como lo
 * hace `line-gradient` en MapLibre.
 *
 * @param stops - Paradas resueltas, en orden.
 * @param progress - Posición a lo largo de la línea, de 0 a 1.
 * @returns El color; fuera de las paradas, el de la más cercana.
 */
export function lineGradientColorAt(stops: LineGradientStop[], progress: number): string {
  const first = stops[0]
  const last = stops[stops.length - 1]
  if (!first || !last) return 'transparent'
  if (progress <= first[0]) return first[1]
  if (progress >= last[0]) return last[1]
  const nextIndex = stops.findIndex(([position]) => position >= progress)
  const next = stops[nextIndex] ?? last
  const previous = stops[nextIndex - 1] ?? first
  const ratio = (progress - previous[0]) / (next[0] - previous[0])
  // Un color que no se puede leer (p. ej. un token sin resolver) no se mezcla.
  return interpolateColor(previous[1], next[1], ratio) ?? previous[1]
}

/**
 * Si alguna línea del estilo (de la capa o de una regla) tiene degradado: la
 * fuente GeoJSON de MapLibre necesita entonces `lineMetrics`.
 *
 * @param style - Estilo resuelto.
 */
export function hasLineGradient(style: ResolvedLayerStyle): boolean {
  return [style.base, ...style.rules.map((rule) => rule.symbolizer)].some(
    (symbolizer) => symbolizer.line.gradient !== null,
  )
}

/**
 * Resuelve el flujo animado de una línea.
 *
 * @param flow - El de `LineStyle.flow`.
 * @param color - Cómo resolver sus colores.
 * @returns El flujo, o `null` si no tiene.
 * @throws Si la velocidad depende del zoom o es negativa, si el trazo o el hueco no son
 *   positivos, o si el grosor no es mayor que cero.
 */
export function resolveLineFlow(
  flow: LineFlowStyle | boolean | undefined,
  color: ColorMapper,
): ResolvedLineFlow | null {
  if (!flow) return null
  const own = flow === true ? {} : flow
  const speed = own.speed ?? LINE_DECORATION_DEFAULTS.flowSpeed
  if (usesZoom(speed)) {
    throw new Error('La velocidad del flujo (`flow.speed`) no puede depender del zoom.')
  }
  const speedLevels = flowSpeedLevels(speed)
  if (speedLevels.some((level) => !(level >= 0))) {
    throw new Error('La velocidad del flujo (`flow.speed`) no puede ser negativa.')
  }
  const dash = own.dash ?? LINE_DECORATION_DEFAULTS.flowDash
  if (dash.length !== 2 || !dash.every((length) => length > 0)) {
    throw new Error('El patrón del flujo (`flow.dash`) son dos largos positivos: trazo y hueco.')
  }
  const width = own.width ?? LINE_DECORATION_DEFAULTS.flowWidth
  if (!(width > 0)) throw new Error('El grosor del flujo (`flow.width`) tiene que ser mayor que 0.')
  return {
    color: color(own.color ?? LINE_DECORATION_DEFAULTS.flowColor),
    speed,
    speedLevels,
    dash: [dash[0], dash[1]],
    width,
    reverse: own.reverse ?? false,
  }
}

/**
 * Resuelve el oleaje de una línea.
 *
 * @param waves - `LineStyle.waves`.
 * @param lineColor - El color de la línea, ya resuelto: el de las ondas por defecto.
 * @param color - Cómo resolver sus colores.
 * @returns El oleaje, o `null` si no tiene.
 * @throws Si `count` no es un entero de 1 en adelante, o si la separación, el grosor o el
 *   periodo no son mayores que cero.
 */
export function resolveLineWaves(
  waves: LineWavesStyle | boolean | undefined,
  lineColor: ColorValue,
  color: ColorMapper,
): ResolvedLineWaves | null {
  if (!waves) return null
  const own = waves === true ? {} : waves
  const count = own.count ?? LINE_DECORATION_DEFAULTS.waveCount
  if (!Number.isInteger(count) || count < 1) {
    throw new Error('Las ondas del oleaje (`waves.count`) son un entero de 1 en adelante.')
  }
  const spacing = positive(own.spacing ?? LINE_DECORATION_DEFAULTS.waveSpacing, 'waves.spacing')
  const width = positive(own.width ?? LINE_DECORATION_DEFAULTS.waveWidth, 'waves.width')
  const period = positive(own.period ?? LINE_DECORATION_DEFAULTS.wavePeriod, 'waves.period')
  const side = own.side ?? LINE_DECORATION_DEFAULTS.waveSide
  return {
    color: own.color ? color(own.color) : lineColor,
    count,
    spacing,
    width,
    period,
    side: side === 'left' ? -1 : 1,
  }
}

/** Un número del oleaje, que tiene que ser finito y mayor que cero. */
function positive(value: number, name: string): number {
  if (!(value > 0 && Number.isFinite(value))) {
    throw new Error(`\`${name}\` tiene que ser mayor que 0.`)
  }
  return value
}
