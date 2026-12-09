import type { CloudsLook, CloudsStyle } from '@/map/types/style'
import { hasFieldBand, type VectorField } from '@/map/utils/vectorField'
import { SPEED_BAND } from '@/map/utils/vectorFieldBands'

/**
 * Resolución de `LayerStyle.clouds` (capa `'vectorfield'`): valores por
 * defecto, que dependen del aspecto, y comprobaciones, comunes a los dos
 * motores, que pintan el velo en el mismo canvas que las partículas.
 */

/** Valores por defecto que no dependen del aspecto. */
export const CLOUDS_DEFAULTS = {
  look: 'clouds',
  speed: 1,
} as const

/**
 * Valores por defecto de cada aspecto. Los colores son fijos y no salen de
 * los tokens: las nubes y el polvo tienen el mismo color en los dos temas.
 */
export const CLOUDS_LOOK_DEFAULTS: Record<
  CloudsLook,
  { color: string; opacity: number; scale: number; shadow: boolean }
> = {
  clouds: { color: '#ffffff', opacity: 0.9, scale: 38, shadow: true },
  haze: { color: '#b8782e', opacity: 0.85, scale: 34, shadow: false },
}

const LOOKS = Object.keys(CLOUDS_LOOK_DEFAULTS) as CloudsLook[]

/** Tamaño mínimo de los grumos: por debajo, la textura es ruido sin forma. */
export const MIN_CLOUD_SCALE = 4

/** El velo de una capa, con todo resuelto. */
export interface ResolvedClouds {
  look: CloudsLook
  /** Banda de la densidad, o `null` para una densidad uniforme. */
  band: string | null
  /** Valores de densidad 0 y 1, o `null` para usar los de los datos. */
  range: [number, number] | null
  /** Color CSS ya resuelto para el tema. */
  color: string
  opacity: number
  scale: number
  speed: number
  shadow: boolean
}

/**
 * Resuelve el velo de una capa.
 *
 * @param clouds - `LayerStyle.clouds`.
 * @param resolveColor - Cómo convertir los colores CSS (también `var(--gb-*)`) para el tema.
 * @returns El velo con los valores por defecto de su aspecto.
 * @throws Si el aspecto no existe o si un número o el rango no son válidos.
 */
export function resolveClouds(
  clouds: CloudsStyle,
  resolveColor: (color: string) => string,
): ResolvedClouds {
  const look = clouds.look ?? CLOUDS_DEFAULTS.look
  if (!LOOKS.includes(look)) {
    throw new Error(`El aspecto del velo (\`clouds.look\`) es ${LOOKS.join(', ')}.`)
  }
  const defaults = CLOUDS_LOOK_DEFAULTS[look]
  const opacity = clouds.opacity ?? defaults.opacity
  if (!(opacity >= 0 && opacity <= 1)) {
    throw new Error('La opacidad del velo (`clouds.opacity`) va de 0 a 1.')
  }
  const scale = clouds.scale ?? defaults.scale
  if (!(scale >= MIN_CLOUD_SCALE) || !Number.isFinite(scale)) {
    throw new Error(`\`clouds.scale\` tiene que ser de al menos ${MIN_CLOUD_SCALE} píxeles.`)
  }
  const speed = clouds.speed ?? CLOUDS_DEFAULTS.speed
  if (!(speed >= 0) || !Number.isFinite(speed)) {
    throw new Error('La velocidad del velo (`clouds.speed`) no puede ser negativa.')
  }
  return {
    look,
    band: clouds.band ?? null,
    range: clouds.range ? rangeOf(clouds.range) : null,
    color: resolveColor(clouds.color ?? defaults.color),
    opacity,
    scale,
    speed,
    shadow: clouds.shadow ?? defaults.shadow,
  }
}

/**
 * Comprueba que el campo tiene la banda de la densidad. Se llama al cargar
 * los datos y en cada cambio de estilo.
 *
 * @param clouds - El velo resuelto.
 * @param field - El campo ya leído.
 * @throws Si la banda no está en el campo, con las que hay.
 */
export function assertCloudsBand(clouds: ResolvedClouds, field: VectorField): void {
  if (clouds.band === null || hasFieldBand(field, clouds.band)) return
  const known = [SPEED_BAND, ...Object.keys(field.bands)].join(', ')
  throw new Error(
    `La densidad del velo (\`clouds.band\`) usa la banda '${clouds.band}', que no está en el campo (hay: ${known}).`,
  )
}

function rangeOf([min, max]: [number, number]): [number, number] {
  if (!Number.isFinite(min) || !Number.isFinite(max) || !(max > min)) {
    throw new Error(
      '`clouds.range` son dos números, `[densidad 0, densidad 1]`, con el segundo mayor.',
    )
  }
  return [min, max]
}
