import type {
  PrecipitationLook,
  PrecipitationSnowLine,
  PrecipitationStyle,
} from '@/map/types/style'
import { hasFieldBand, type VectorField } from '@/map/utils/vectorField'
import { SPEED_BAND } from '@/map/utils/vectorFieldBands'

/**
 * Resolución de `LayerStyle.precipitation` (capa `'vectorfield'`): valores
 * por defecto y comprobaciones, comunes a los dos motores, que pintan las
 * gotas y los copos en el mismo canvas que las partículas.
 */

/** Valores por defecto que no dependen del aspecto. */
export const PRECIPITATION_DEFAULTS = {
  look: 'rain',
  density: 1,
  speed: 1,
} as const

/**
 * Color por defecto de cada aspecto: la lluvia, un azul de la paleta de
 * magnitud que se lee en los dos temas; la nieve, blanca en los dos (lleva
 * un borde oscuro para verse sobre un mapa claro).
 */
export const PRECIPITATION_COLORS: Record<PrecipitationLook, string> = {
  rain: 'var(--gb-data-seq-600, #184f95)',
  snow: '#ffffff',
}

const LOOKS = Object.keys(PRECIPITATION_COLORS) as PrecipitationLook[]

/** La precipitación de una capa, con todo resuelto. */
export interface ResolvedPrecipitation {
  look: PrecipitationLook
  /** Banda de la intensidad, o `null` para una intensidad uniforme. */
  band: string | null
  /** Valores sin precipitación y con la máxima, o `null` para `[0, máximo]`. */
  range: [number, number] | null
  /** Cota de nieve, o `null` si todo cae con `look`. */
  snow: PrecipitationSnowLine | null
  /** Color de cada aspecto, ya resuelto para el tema. */
  colors: Record<PrecipitationLook, string>
  density: number
  speed: number
}

/**
 * Resuelve la precipitación de una capa.
 *
 * @param precipitation - `LayerStyle.precipitation`.
 * @param resolveColor - Cómo convertir los colores CSS (también `var(--gb-*)`) para el tema.
 * @returns La precipitación con sus valores por defecto.
 * @throws Si el aspecto no existe o si un número, el rango o la cota no son válidos.
 */
export function resolvePrecipitation(
  precipitation: PrecipitationStyle,
  resolveColor: (color: string) => string,
): ResolvedPrecipitation {
  const look = precipitation.look ?? PRECIPITATION_DEFAULTS.look
  if (!LOOKS.includes(look)) {
    throw new Error(
      `El aspecto de la precipitación (\`precipitation.look\`) es ${LOOKS.join(', ')}.`,
    )
  }
  const density = precipitation.density ?? PRECIPITATION_DEFAULTS.density
  if (!(density > 0) || !Number.isFinite(density)) {
    throw new Error('`precipitation.density` tiene que ser mayor que 0.')
  }
  const speed = precipitation.speed ?? PRECIPITATION_DEFAULTS.speed
  if (!(speed >= 0) || !Number.isFinite(speed)) {
    throw new Error(
      'La velocidad de la precipitación (`precipitation.speed`) no puede ser negativa.',
    )
  }
  const { color } = precipitation
  return {
    look,
    band: precipitation.band ?? null,
    range: precipitation.range ? rangeOf(precipitation.range) : null,
    snow: precipitation.snow ? snowLineOf(precipitation.snow) : null,
    colors: {
      rain: resolveColor(color ?? PRECIPITATION_COLORS.rain),
      snow: resolveColor(color ?? PRECIPITATION_COLORS.snow),
    },
    density,
    speed,
  }
}

/**
 * Comprueba que el campo tiene las bandas de la intensidad y de la cota de
 * nieve. Se llama al cargar los datos y en cada cambio de estilo.
 *
 * @param precipitation - La precipitación resuelta.
 * @param field - El campo ya leído.
 * @throws Si falta alguna banda, con las que hay.
 */
export function assertPrecipitationBands(
  precipitation: ResolvedPrecipitation,
  field: VectorField,
): void {
  const wanted: [string | null, string][] = [
    [precipitation.band, 'La intensidad (`precipitation.band`)'],
    [precipitation.snow?.band ?? null, 'La cota de nieve (`precipitation.snow.band`)'],
  ]
  for (const [band, what] of wanted) {
    if (band === null || hasFieldBand(field, band)) continue
    const known = [SPEED_BAND, ...Object.keys(field.bands)].join(', ')
    throw new Error(`${what} usa la banda '${band}', que no está en el campo (hay: ${known}).`)
  }
}

function rangeOf([min, max]: [number, number]): [number, number] {
  if (!Number.isFinite(min) || !Number.isFinite(max) || !(max > min)) {
    throw new Error(
      '`precipitation.range` son dos números, `[sin precipitación, máxima]`, con el segundo mayor.',
    )
  }
  return [min, max]
}

function snowLineOf(snow: PrecipitationSnowLine): PrecipitationSnowLine {
  if (typeof snow.band !== 'string' || !Number.isFinite(snow.below)) {
    throw new Error('`precipitation.snow` es `{ band, below }`, con `below` un número.')
  }
  return { band: snow.band, below: snow.below }
}
