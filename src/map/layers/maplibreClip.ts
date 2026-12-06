import type { CustomLayerInterface, MapLibreMap } from 'maplibre-gl'
import type { ScreenRect } from '@/map/types/map'
import type { ApplyLayerClip } from './clip'

/** Sufijos de las dos capas `custom` que encierran a las de la capa recortada. */
const CLIP_START_SUFFIX = '-gb-clip-start'
const CLIP_END_SUFFIX = '-gb-clip-end'

/**
 * Recorte de una capa en MapLibre. MapLibre pinta todas las capas en un solo
 * canvas WebGL, así que no hay un elemento que recortar: se encierran las
 * capas de estilo de la capa entre dos capas `custom`. La primera activa el
 * *scissor test* de WebGL con el rectángulo y la segunda lo desactiva, de
 * modo que solo lo que se pinta entre las dos queda recortado. MapLibre no
 * usa el scissor para pintar (solo en su modo de depuración), así que no lo
 * pisa ni lo restaura entre capas.
 *
 * Con relieve 3D (`terrain`), MapLibre pinta las capas en texturas aparte y
 * el rectángulo no corresponde a la pantalla: ahí el recorte no se aplica.
 *
 * @param map - El mapa.
 * @param layerId - Id de la capa (`LayerConfig.id`), para nombrar las capas `custom`.
 * @param styleLayerIds - Las capas de estilo que pintan la capa.
 * @returns Cómo aplicar o quitar el recorte.
 */
export function createMaplibreLayerClip(
  map: MapLibreMap,
  layerId: string,
  styleLayerIds: string[],
): ApplyLayerClip {
  const startId = `${layerId}${CLIP_START_SUFFIX}`
  const endId = `${layerId}${CLIP_END_SUFFIX}`
  let rect: ScreenRect | null = null

  const start: CustomLayerInterface = {
    id: startId,
    type: 'custom',
    render: (gl) => enableScissor(gl),
  }
  const end: CustomLayerInterface = {
    id: endId,
    type: 'custom',
    render: (gl) => gl.disable(gl.SCISSOR_TEST),
  }

  function enableScissor(gl: WebGL2RenderingContext): void {
    const width = map.getCanvas().clientWidth
    if (!rect || width === 0 || map.getTerrain()) return
    // Del tamaño CSS a los píxeles del canvas (el pixel ratio, con el tope que aplique MapLibre).
    const ratio = gl.drawingBufferWidth / width
    const bottom = rect.y + rect.height
    gl.enable(gl.SCISSOR_TEST)
    // WebGL cuenta la y desde abajo.
    gl.scissor(
      Math.round(rect.x * ratio),
      Math.round(gl.drawingBufferHeight - bottom * ratio),
      Math.max(0, Math.round(rect.width * ratio)),
      Math.max(0, Math.round(rect.height * ratio)),
    )
  }

  function install(): void {
    if (map.getLayer(startId)) return
    const order = map.getLayersOrder()
    const indexes = styleLayerIds
      .map((id) => order.indexOf(id))
      .filter((index) => index >= 0)
      .sort((a, b) => a - b)
    const first = indexes[0]
    const last = indexes[indexes.length - 1]
    if (first === undefined || last === undefined) return
    // `end` justo encima de la última capa (o arriba del todo); `start` justo debajo de la primera.
    map.addLayer(end, order[last + 1])
    map.addLayer(start, order[first])
  }

  function uninstall(): void {
    if (map.getLayer(startId)) map.removeLayer(startId)
    if (map.getLayer(endId)) map.removeLayer(endId)
  }

  return (next) => {
    rect = next
    if (next) install()
    else uninstall()
    map.triggerRepaint()
  }
}
