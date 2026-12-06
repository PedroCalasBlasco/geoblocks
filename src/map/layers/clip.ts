import type { ScreenPoint, ScreenRect } from '@/map/types/map'
import type { LayerConfig } from '@/map/types/layers'
import type { LayerRenderer, LayerRenderHooks, RenderedLayer } from './types'

/** Aplica o quita el recorte de una capa ya pintada. */
export type ApplyLayerClip = (rect: ScreenRect | null) => void

/** Lo que cada motor aporta para recortar sus capas. */
export interface LayerClipEngine<TMap> {
  /**
   * Cómo recortar una capa ya pintada, o `undefined` si ese tipo de capa no
   * se puede recortar.
   */
  createClip: (map: TMap, layer: LayerConfig, rendered: RenderedLayer) => ApplyLayerClip | undefined
  /** Píxeles de una coordenada `[lng, lat]` en el contenedor del mapa. */
  project: (map: TMap, coordinates: [number, number]) => ScreenPoint
}

/**
 * Si un punto cae dentro de un rectángulo (los bordes cuentan como dentro).
 *
 * @param rect - El rectángulo.
 * @param point - El punto, en las mismas coordenadas.
 * @returns `true` si está dentro.
 */
export function rectContains(rect: ScreenRect, point: ScreenPoint): boolean {
  return (
    point.x >= rect.x &&
    point.x <= rect.x + rect.width &&
    point.y >= rect.y &&
    point.y <= rect.y + rect.height
  )
}

/**
 * Envuelve el renderer de un tipo de capa para que se pueda recortar: añade
 * `setClip` a la capa pintada y descarta los clics que caen fuera del
 * recorte (en MapLibre, la parte recortada seguiría respondiendo: el
 * recorte es solo de pintado). Al quitar la capa, quita antes su recorte.
 *
 * @param renderer - El renderer del motor para ese tipo de capa.
 * @param engine - Cómo recorta y proyecta el motor.
 * @returns El mismo renderer, con recorte.
 */
export function withLayerClip<TMap>(
  renderer: LayerRenderer<TMap>,
  engine: LayerClipEngine<TMap>,
): LayerRenderer<TMap> {
  async function render(
    map: TMap,
    layer: LayerConfig,
    hooks: LayerRenderHooks,
  ): Promise<RenderedLayer> {
    let clip: ScreenRect | null = null
    const onFeatureSelected = hooks.onFeatureSelected
    const clippedHooks: LayerRenderHooks = onFeatureSelected
      ? {
          ...hooks,
          onFeatureSelected: (event) => {
            if (clip && !rectContains(clip, engine.project(map, event.coordinates))) return
            onFeatureSelected(event)
          },
        }
      : hooks
    const rendered = await renderer.render(map, layer, clippedHooks)
    if (rendered.event.error) return rendered
    const apply = engine.createClip(map, layer, rendered)
    if (!apply) return rendered
    return {
      ...rendered,
      remove: () => {
        apply(null)
        rendered.remove()
      },
      setClip: (rect) => {
        clip = rect
        apply(rect)
      },
    }
  }
  return { render, detectCapabilities: renderer.detectCapabilities }
}

/**
 * Envuelve todos los renderers de un registro con {@link withLayerClip}.
 *
 * @param registry - Los renderers del motor, por tipo de capa.
 * @param engine - Cómo recorta y proyecta el motor.
 * @returns El registro, con recorte en todas sus capas.
 */
export function withLayerClipRegistry<TMap, TType extends string>(
  registry: Record<TType, LayerRenderer<TMap>>,
  engine: LayerClipEngine<TMap>,
): Record<TType, LayerRenderer<TMap>> {
  const entries = Object.entries(registry) as [TType, LayerRenderer<TMap>][]
  return Object.fromEntries(
    entries.map(([type, renderer]) => [type, withLayerClip(renderer, engine)]),
  ) as Record<TType, LayerRenderer<TMap>>
}
