import type { ColorValue, CrestsMode, CrestsStyle } from '@/map/types/style'
import { mapStyleValue } from '@/map/utils/styleExpressions'
import { hasFieldBand, type VectorField } from '@/map/utils/vectorField'
import { SPEED_BAND } from '@/map/utils/vectorFieldBands'

/**
 * Resolución de `LayerStyle.crests` (capa `'vectorfield'`): valores por
 * defecto y comprobaciones, comunes a los dos motores, que pintan las
 * crestas en el mismo canvas que las partículas.
 */

/** Valores por defecto de las crestas (sin `shallow`, que sale de la máscara). */
export const CRESTS_DEFAULTS = {
  mode: 'both',
  // La espuma es blanca en los dos temas: sobre el mar del mapa base se lee igual.
  color: '#ffffff',
  height: SPEED_BAND,
  period: 10,
  spacing: 6,
  speed: 1,
  foam: true,
  width: 1.5,
} as const

const MODES: readonly CrestsMode[] = ['texture', 'lines', 'both']

/** Las crestas de una capa, con todo resuelto. */
export interface ResolvedCrests {
  mode: CrestsMode
  /** Color, con los colores ya resueltos para el tema; puede depender de una banda. */
  color: ColorValue
  /** La propiedad de la que depende el color (`'speed'` si es fijo). */
  colorBy: string
  height: string
  period: number | string
  spacing: number
  speed: number
  /** Anchura de la franja somera en metros, o `undefined` para usar la de la máscara. */
  shallow: number | undefined
  foam: boolean
  width: number
}

/**
 * Resuelve las crestas de una capa.
 *
 * @param crests - `LayerStyle.crests`.
 * @param resolveColor - Cómo convertir los colores CSS (también `var(--gb-*)`) para el tema.
 * @returns Las crestas con sus valores por defecto.
 * @throws Si el modo no existe, si un número no es válido o si el color depende del zoom.
 */
export function resolveCrests(
  crests: CrestsStyle,
  resolveColor: (color: string) => string,
): ResolvedCrests {
  const mode = crests.mode ?? CRESTS_DEFAULTS.mode
  if (!MODES.includes(mode)) {
    throw new Error(`El modo de las crestas (\`crests.mode\`) es ${MODES.join(', ')}.`)
  }
  const spacing = positive(crests.spacing ?? CRESTS_DEFAULTS.spacing, 'crests.spacing')
  const width = positive(crests.width ?? CRESTS_DEFAULTS.width, 'crests.width')
  const speed = crests.speed ?? CRESTS_DEFAULTS.speed
  if (!(speed >= 0) || !Number.isFinite(speed)) {
    throw new Error('La velocidad de las crestas (`crests.speed`) no puede ser negativa.')
  }
  const period = crests.period ?? CRESTS_DEFAULTS.period
  if (typeof period === 'number') positive(period, 'crests.period')
  const shallow =
    crests.shallow === undefined ? undefined : positive(crests.shallow, 'crests.shallow')
  const color = crests.color ?? CRESTS_DEFAULTS.color
  return {
    mode,
    color: mapStyleValue(color, resolveColor),
    colorBy: colorProperty(color),
    height: crests.height ?? CRESTS_DEFAULTS.height,
    period,
    spacing,
    speed,
    shallow,
    foam: crests.foam ?? CRESTS_DEFAULTS.foam,
    width,
  }
}

/**
 * Comprueba que el campo tiene las bandas que piden las crestas: la altura,
 * el periodo (si es una banda) y la del color. Se llama al tener los datos.
 *
 * @param crests - Las crestas resueltas.
 * @param field - El campo ya leído.
 * @throws Si falta alguna banda, diciendo cuáles hay.
 */
export function assertCrestBands(crests: ResolvedCrests, field: VectorField): void {
  const wanted: [string, string][] = [
    [crests.height, 'La altura (`crests.height`)'],
    [crests.colorBy, 'El color de las crestas'],
  ]
  if (typeof crests.period === 'string')
    wanted.push([crests.period, 'El periodo (`crests.period`)'])
  for (const [band, what] of wanted) {
    if (hasFieldBand(field, band)) continue
    const known = [SPEED_BAND, ...Object.keys(field.bands)].join(', ')
    throw new Error(`${what} usa la banda '${band}', que no está en el campo (hay: ${known}).`)
  }
}

function colorProperty(color: ColorValue): string {
  if (typeof color !== 'object') return SPEED_BAND
  if (!('property' in color)) {
    throw new Error(
      `El color de las crestas puede depender de '${SPEED_BAND}' o de una banda del campo, no del zoom.`,
    )
  }
  return color.property
}

function positive(value: number, name: string): number {
  if (!(value > 0) || !Number.isFinite(value)) {
    throw new Error(`\`${name}\` tiene que ser mayor que 0.`)
  }
  return value
}
