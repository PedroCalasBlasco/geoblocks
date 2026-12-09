import type { LayerStyle } from '@/map/types/style'
import type { AnimationFrame } from '@/map/utils/animationClock'
import type { ParticleView } from '@/map/utils/particles'
import type { VectorField } from '@/map/utils/vectorField'
import { createCrestCanvas } from './crestCanvas'
import type { FieldPainter } from './fieldPainter'
import { createParticleCanvas } from './particleCanvas'
import { assertCrestBands, resolveCrests, type ResolvedCrests } from './style/crests'
import { assertParticleBand, resolveParticles, type ResolvedParticles } from './style/particles'
import type { ResolvedLayerAnimation } from './style/resolve'

/**
 * El efecto de una capa `'vectorfield'`: partículas (por defecto) o crestas
 * de oleaje (`style.crests`). Una capa pinta uno de los dos; elegirlo,
 * comprobar sus bandas y crear su pintor es igual en los dos motores.
 */

/** El efecto de la capa, ya resuelto. */
export type VectorFieldEffect =
  { kind: 'particles'; particles: ResolvedParticles } | { kind: 'crests'; crests: ResolvedCrests }

/**
 * Resuelve el efecto de una capa a partir de su estilo.
 *
 * @param style - `LayerConfig.style`.
 * @param resolveColor - Cómo convertir los colores CSS para el tema.
 * @returns Las crestas si hay `style.crests`; si no, las partículas.
 * @throws Si el estilo trae las dos cosas, o si alguna no es válida.
 */
export function resolveVectorFieldEffect(
  style: LayerStyle | undefined,
  resolveColor: (color: string) => string,
): VectorFieldEffect {
  if (style?.crests && style.particles) {
    throw new Error(
      'Una capa vectorfield pinta partículas (`particles`) o crestas (`crests`), no las dos: ' +
        'para verlas juntas, usa dos capas con los mismos datos.',
    )
  }
  if (style?.crests) return { kind: 'crests', crests: resolveCrests(style.crests, resolveColor) }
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
  else assertParticleBand(effect.particles, field)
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
 * Crea el pintor del efecto de una capa. Si el estilo pasa de partículas a
 * crestas (o al revés), el siguiente `restyle` cambia de pintor y lo coloca
 * en la vista que tenía.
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
    return createParticleCanvas({ canvas, field, animation, particles: () => particlesOf() })
  }

  function crestsOf(): ResolvedCrests {
    const effect = options.effect()
    if (effect.kind !== 'crests') throw new Error('El efecto de la capa ya no son crestas.')
    return effect.crests
  }

  function particlesOf(): ResolvedParticles {
    const effect = options.effect()
    if (effect.kind !== 'particles') throw new Error('El efecto de la capa ya no son partículas.')
    return effect.particles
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

  return { setView, frame, restyle }
}
