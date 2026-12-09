import type { LayerStyle } from '@/map/types/style'
import type { AnimationFrame } from '@/map/utils/animationClock'
import type { ParticleView } from '@/map/utils/particles'
import type { VectorField } from '@/map/utils/vectorField'
import { createCloudCanvas } from './cloudCanvas'
import { createCrestCanvas } from './crestCanvas'
import type { FieldPainter } from './fieldPainter'
import { createParticleCanvas } from './particleCanvas'
import { createPrecipitationCanvas } from './precipitationCanvas'
import { createSymbolCanvas } from './symbolCanvas'
import { assertCloudsBand, resolveClouds, type ResolvedClouds } from './style/clouds'
import { assertCrestBands, resolveCrests, type ResolvedCrests } from './style/crests'
import {
  assertSymbolBand,
  resolveArrows,
  resolveBarbs,
  resolveStreamlines,
  type FieldSymbols,
} from './style/fieldSymbols'
import { assertParticleBand, resolveParticles, type ResolvedParticles } from './style/particles'
import {
  assertPrecipitationBands,
  resolvePrecipitation,
  type ResolvedPrecipitation,
} from './style/precipitation'
import type { ResolvedLayerAnimation } from './style/resolve'

/**
 * El efecto de una capa `'vectorfield'`: partículas (por defecto), crestas
 * de oleaje (`style.crests`), un velo (`style.clouds`), lluvia o nieve
 * (`style.precipitation`) o un símbolo
 * (`arrows`, `barbs` o `streamlines`). Una capa pinta uno solo; elegirlo, comprobar sus bandas y
 * crear su pintor es igual en los dos motores.
 */

/** El efecto de la capa, ya resuelto. */
export type VectorFieldEffect =
  | { kind: 'particles'; particles: ResolvedParticles }
  | { kind: 'crests'; crests: ResolvedCrests }
  | { kind: 'clouds'; clouds: ResolvedClouds }
  | { kind: 'precipitation'; precipitation: ResolvedPrecipitation }
  | FieldSymbols

/** Las propiedades del estilo que eligen el efecto, en el orden en que se nombran en los errores. */
const EFFECT_KEYS = [
  'particles',
  'crests',
  'clouds',
  'precipitation',
  'arrows',
  'barbs',
  'streamlines',
] as const

/**
 * Resuelve el efecto de una capa a partir de su estilo.
 *
 * @param style - `LayerConfig.style`.
 * @param resolveColor - Cómo convertir los colores CSS para el tema.
 * @returns El efecto que trae el estilo; sin ninguno, las partículas.
 * @throws Si el estilo trae más de uno, o si el suyo no es válido.
 */
export function resolveVectorFieldEffect(
  style: LayerStyle | undefined,
  resolveColor: (color: string) => string,
): VectorFieldEffect {
  const present = EFFECT_KEYS.filter((key) => style?.[key] !== undefined)
  if (present.length > 1) {
    throw new Error(
      `Una capa vectorfield pinta una sola cosa, y esta trae ${present.join(', ')}: para ` +
        'verlas juntas, usa dos capas con los mismos datos.',
    )
  }
  if (style?.crests) return { kind: 'crests', crests: resolveCrests(style.crests, resolveColor) }
  if (style?.clouds) return { kind: 'clouds', clouds: resolveClouds(style.clouds, resolveColor) }
  if (style?.precipitation) {
    const precipitation = resolvePrecipitation(style.precipitation, resolveColor)
    return { kind: 'precipitation', precipitation }
  }
  if (style?.arrows) return { kind: 'arrows', arrows: resolveArrows(style.arrows, resolveColor) }
  if (style?.barbs) return { kind: 'barbs', barbs: resolveBarbs(style.barbs, resolveColor) }
  if (style?.streamlines) {
    return { kind: 'streamlines', streamlines: resolveStreamlines(style.streamlines, resolveColor) }
  }
  return { kind: 'particles', particles: resolveParticles(style?.particles, resolveColor) }
}

/**
 * Comprueba que el campo tiene las bandas que pide el efecto.
 *
 * @param effect - El efecto resuelto.
 * @param field - El campo ya leído.
 * @throws Si falta alguna banda.
 */
export function assertEffectBands(effect: VectorFieldEffect, field: VectorField): void {
  if (effect.kind === 'crests') assertCrestBands(effect.crests, field)
  else if (effect.kind === 'clouds') assertCloudsBand(effect.clouds, field)
  else if (effect.kind === 'precipitation') assertPrecipitationBands(effect.precipitation, field)
  else if (effect.kind === 'particles') assertParticleBand(effect.particles, field)
  else assertSymbolBand(effect, field)
}

/** Opciones de {@link createEffectPainter}. */
export interface EffectPainterOptions {
  canvas: HTMLCanvasElement
  field: VectorField
  /** El efecto de ahora (cambia con el tema y el estilo). */
  effect: () => VectorFieldEffect
  animation: () => ResolvedLayerAnimation
}

/**
 * Crea el pintor del efecto de una capa. Si el estilo cambia de efecto
 * (p. ej. de partículas a crestas), el siguiente `restyle` cambia de pintor y
 * lo coloca en la vista que tenía.
 *
 * @param options - El canvas, el campo, el efecto y el control de animación.
 * @returns Un pintor que delega en el del efecto de cada momento.
 */
export function createEffectPainter(options: EffectPainterOptions): FieldPainter {
  let kind = options.effect().kind
  let painter = painterFor(kind)
  let view: ParticleView | null = null

  function painterFor(next: VectorFieldEffect['kind']): FieldPainter {
    const { canvas, field, animation } = options
    if (next === 'crests') {
      return createCrestCanvas({ canvas, field, animation, crests: () => crestsOf() })
    }
    if (next === 'clouds') {
      return createCloudCanvas({ canvas, field, animation, clouds: () => cloudsOf() })
    }
    if (next === 'precipitation') {
      return createPrecipitationCanvas({
        canvas,
        field,
        animation,
        precipitation: () => precipitationOf(),
      })
    }
    if (next === 'particles') {
      return createParticleCanvas({ canvas, field, animation, particles: () => particlesOf() })
    }
    return createSymbolCanvas({ canvas, field, animation, symbols: () => symbolsOf() })
  }

  function crestsOf(): ResolvedCrests {
    const effect = options.effect()
    if (effect.kind !== 'crests') throw new Error('El efecto de la capa ya no son crestas.')
    return effect.crests
  }

  function cloudsOf(): ResolvedClouds {
    const effect = options.effect()
    if (effect.kind !== 'clouds') throw new Error('El efecto de la capa ya no es un velo.')
    return effect.clouds
  }

  function precipitationOf(): ResolvedPrecipitation {
    const effect = options.effect()
    if (effect.kind !== 'precipitation') {
      throw new Error('El efecto de la capa ya no es precipitación.')
    }
    return effect.precipitation
  }

  function particlesOf(): ResolvedParticles {
    const effect = options.effect()
    if (effect.kind !== 'particles') throw new Error('El efecto de la capa ya no son partículas.')
    return effect.particles
  }

  function symbolsOf(): FieldSymbols {
    const effect = options.effect()
    if (effect.kind === 'arrows' || effect.kind === 'barbs' || effect.kind === 'streamlines') {
      return effect
    }
    throw new Error('El efecto de la capa ya no es un símbolo quieto.')
  }

  function setView(next: ParticleView): void {
    view = next
    painter.setView(next)
  }

  function frame(next: AnimationFrame): boolean {
    return painter.frame(next)
  }

  function restyle(): void {
    const next = options.effect().kind
    if (next === kind) return painter.restyle()
    kind = next
    painter = painterFor(next)
    if (view) painter.setView(view)
  }

  return { setView, frame, restyle, fieldChanged: () => painter.fieldChanged() }
}
