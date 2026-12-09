import type {
  ArrowsStyle,
  BarbsStyle,
  BarbsUnits,
  ColorValue,
  StreamlinesStyle,
} from '@/map/types/style'
import { mapStyleValue } from '@/map/utils/styleExpressions'
import { hasFieldBand, type VectorField } from '@/map/utils/vectorField'
import { SPEED_BAND } from '@/map/utils/vectorFieldBands'

/**
 * Resolución de los símbolos quietos de una capa `'vectorfield'`
 * (`LayerStyle.arrows`, `barbs` y `streamlines`): valores por defecto y
 * comprobaciones, comunes a los dos motores, que los pintan en el mismo
 * canvas que las partículas.
 */

/** Color por defecto de los tres: el del texto del tema, como las partículas. */
const TEXT_COLOR = 'var(--gb-color-text, #0f172a)'
/** Separación mínima: por debajo, las líneas de corriente y las rejillas se disparan. */
export const MIN_SYMBOL_SPACING = 8

export const ARROWS_DEFAULTS = {
  spacing: 30,
  color: TEXT_COLOR,
  width: 1.5,
  length: 'speed',
} as const

export const BARBS_DEFAULTS = {
  spacing: 42,
  color: TEXT_COLOR,
  width: 1.3,
  units: 'm/s',
} as const

export const STREAMLINES_DEFAULTS = {
  spacing: 22,
  color: TEXT_COLOR,
  width: 1.5,
  arrows: true,
} as const

/** Movimiento por defecto de las líneas de corriente (`streamlines.flow: true`). */
export const STREAMLINES_FLOW_DEFAULTS = { speed: 1 } as const

const BARBS_UNITS: readonly BarbsUnits[] = ['m/s', 'kt', 'km/h']

/** El color de un símbolo y la propiedad de la que depende. */
interface ResolvedSymbolColor {
  /** Color, con los colores ya resueltos para el tema; puede depender de una banda. */
  color: ColorValue
  /** La propiedad de la que depende el color (`'speed'` si es fijo). */
  colorBy: string
}

/** Las flechas de una capa, con todo resuelto. */
export interface ResolvedArrows extends ResolvedSymbolColor {
  spacing: number
  width: number
  length: 'speed' | number
}

/** Las barbas de una capa, con todo resuelto. */
export interface ResolvedBarbs extends ResolvedSymbolColor {
  spacing: number
  width: number
  units: BarbsUnits
}

/** Las líneas de corriente de una capa, con todo resuelto. */
export interface ResolvedStreamlines extends ResolvedSymbolColor {
  spacing: number
  width: number
  arrows: boolean
  /** El movimiento, o `null` si las líneas son quietas. */
  flow: ResolvedStreamlinesFlow | null
}

/** El movimiento de las líneas de corriente, con todo resuelto. */
export interface ResolvedStreamlinesFlow {
  speed: number
}

/** Un símbolo quieto de la capa, ya resuelto. */
export type FieldSymbols =
  | { kind: 'arrows'; arrows: ResolvedArrows }
  | { kind: 'barbs'; barbs: ResolvedBarbs }
  | { kind: 'streamlines'; streamlines: ResolvedStreamlines }

/**
 * Resuelve las flechas de una capa.
 *
 * @param arrows - `LayerStyle.arrows`.
 * @param resolveColor - Cómo convertir los colores CSS (también `var(--gb-*)`) para el tema.
 * @returns Las flechas con sus valores por defecto.
 * @throws Si la separación, el grosor o el largo no son válidos, o si el color depende del zoom.
 */
export function resolveArrows(
  arrows: ArrowsStyle,
  resolveColor: (color: string) => string,
): ResolvedArrows {
  const length = arrows.length ?? ARROWS_DEFAULTS.length
  if (length !== 'speed') positive(length, 'arrows.length')
  return {
    ...resolveColorOf(arrows.color ?? ARROWS_DEFAULTS.color, 'las flechas', resolveColor),
    spacing: spacingOf(arrows.spacing ?? ARROWS_DEFAULTS.spacing, 'arrows.spacing'),
    width: positive(arrows.width ?? ARROWS_DEFAULTS.width, 'arrows.width'),
    length,
  }
}

/**
 * Resuelve las barbas de una capa.
 *
 * @param barbs - `LayerStyle.barbs`.
 * @param resolveColor - Cómo convertir los colores CSS para el tema.
 * @returns Las barbas con sus valores por defecto.
 * @throws Si la separación, el grosor o las unidades no son válidos, o si el color depende del zoom.
 */
export function resolveBarbs(
  barbs: BarbsStyle,
  resolveColor: (color: string) => string,
): ResolvedBarbs {
  const units = barbs.units ?? BARBS_DEFAULTS.units
  if (!BARBS_UNITS.includes(units)) {
    throw new Error(`Las unidades de las barbas (\`barbs.units\`) son ${BARBS_UNITS.join(', ')}.`)
  }
  return {
    ...resolveColorOf(barbs.color ?? BARBS_DEFAULTS.color, 'las barbas', resolveColor),
    spacing: spacingOf(barbs.spacing ?? BARBS_DEFAULTS.spacing, 'barbs.spacing'),
    width: positive(barbs.width ?? BARBS_DEFAULTS.width, 'barbs.width'),
    units,
  }
}

/**
 * Resuelve las líneas de corriente de una capa.
 *
 * @param streamlines - `LayerStyle.streamlines`.
 * @param resolveColor - Cómo convertir los colores CSS para el tema.
 * @returns Las líneas con sus valores por defecto.
 * @throws Si la separación, el grosor o la velocidad no son válidos, o si el color depende del zoom.
 */
export function resolveStreamlines(
  streamlines: StreamlinesStyle,
  resolveColor: (color: string) => string,
): ResolvedStreamlines {
  return {
    ...resolveColorOf(
      streamlines.color ?? STREAMLINES_DEFAULTS.color,
      'las líneas de corriente',
      resolveColor,
    ),
    spacing: spacingOf(streamlines.spacing ?? STREAMLINES_DEFAULTS.spacing, 'streamlines.spacing'),
    width: positive(streamlines.width ?? STREAMLINES_DEFAULTS.width, 'streamlines.width'),
    arrows: streamlines.arrows ?? STREAMLINES_DEFAULTS.arrows,
    flow: resolveFlow(streamlines.flow),
  }
}

function resolveFlow(flow: StreamlinesStyle['flow']): ResolvedStreamlinesFlow | null {
  if (!flow) return null
  const speed = flow === true ? undefined : flow.speed
  return {
    speed: positive(speed ?? STREAMLINES_FLOW_DEFAULTS.speed, 'streamlines.flow.speed'),
  }
}

/** El color y la propiedad de la que depende un símbolo quieto, sea cual sea. */
export function symbolColorOf(symbols: FieldSymbols): ResolvedSymbolColor {
  if (symbols.kind === 'arrows') return symbols.arrows
  if (symbols.kind === 'barbs') return symbols.barbs
  return symbols.streamlines
}

/**
 * Comprueba que el campo tiene la banda de la que depende el color. Se llama
 * al tener los datos.
 *
 * @param symbols - El símbolo resuelto.
 * @param field - El campo ya leído.
 * @throws Si el color depende de una banda que el campo no tiene, diciendo cuáles hay.
 */
export function assertSymbolBand(symbols: FieldSymbols, field: VectorField): void {
  const { colorBy } = symbolColorOf(symbols)
  if (hasFieldBand(field, colorBy)) return
  const known = [SPEED_BAND, ...Object.keys(field.bands)].join(', ')
  throw new Error(
    `El color de \`${symbols.kind}\` depende de '${colorBy}', que no es una banda del campo ` +
      `(hay: ${known}).`,
  )
}

function resolveColorOf(
  color: ColorValue,
  what: string,
  resolveColor: (color: string) => string,
): ResolvedSymbolColor {
  if (typeof color === 'object' && !('property' in color)) {
    throw new Error(
      `El color de ${what} puede depender de '${SPEED_BAND}' o de una banda del campo, no del zoom.`,
    )
  }
  const colorBy = typeof color === 'object' ? color.property : SPEED_BAND
  return { color: mapStyleValue(color, resolveColor), colorBy }
}

function spacingOf(value: number, name: string): number {
  if (!(value >= MIN_SYMBOL_SPACING) || !Number.isFinite(value)) {
    throw new Error(`\`${name}\` tiene que ser de al menos ${MIN_SYMBOL_SPACING} píxeles.`)
  }
  return value
}

function positive(value: number, name: string): number {
  if (!(value > 0) || !Number.isFinite(value)) {
    throw new Error(`\`${name}\` tiene que ser mayor que 0.`)
  }
  return value
}
