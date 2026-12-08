import type * as L from 'leaflet'
import type { GeoJsonFeature } from '@/map/types/layers'
import type { AnimationClock, AnimationFrame } from '@/map/utils/animationClock'
import { flowDashOffset, flowPhaseStep } from '@/map/utils/lineFlow'
import { lineParts } from './leafletLines'
import type { LeafletLineFlow } from './style/leaflet'
import type { ResolvedLayerAnimation } from './style/resolve'

/**
 * El flujo animado de las líneas de una capa en Leaflet (`LineStyle.flow`):
 * un trazado discontinuo encima de cada línea, cuyo patrón avanza con el
 * reloj del mapa cambiando solo su `stroke-dashoffset`.
 *
 * Los trazados van en un grupo del `overlayPane`, el mismo de las líneas: un
 * pane propio crearía otro renderer, que Leaflet no limpia bien al quitar el
 * mapa (ver `setLayerAttached`). Para quedar encima, la capa lo sube tras
 * añadir sus trazados y tras subir el seleccionado o el señalado (`raise`).
 */

/** Grupo del flujo de cada capa `L.GeoJSON`, para recortarlo con ella. */
const flowGroups = new WeakMap<object, L.FeatureGroup>()

/**
 * El grupo del flujo de una capa `L.GeoJSON`, si lo tiene.
 *
 * @param instance - La capa de Leaflet (`event.instance`).
 */
export function lineFlowGroupOf(instance: unknown): L.FeatureGroup | undefined {
  return typeof instance === 'object' && instance !== null ? flowGroups.get(instance) : undefined
}

/** Opciones de {@link createLeafletLineFlows}. */
export interface LeafletLineFlowsOptions {
  /** La capa `L.GeoJSON` de las líneas, con la que se recorta el grupo. */
  owner: object
  /** Elementos de la capa: solo cuentan las líneas con flujo. */
  features: GeoJsonFeature[]
  /** El flujo de un elemento con el zoom y el estado de ahora. */
  flow: (feature: GeoJsonFeature, zoom: number) => LeafletLineFlow | null
  /** El reloj del mapa; sin él, el flujo se queda quieto. */
  clock?: AnimationClock
  /** El control de animación de la capa, que cambia al repintarla. */
  animation: () => ResolvedLayerAnimation
}

/** El flujo de las líneas de una capa ya creado. */
export interface LeafletLineFlows {
  /** Si alguna línea tiene flujo. */
  isEmpty: boolean
  /** Lo muestra u oculta. Se muestra después que los trazados de la capa, para quedar encima. */
  setVisible: (visible: boolean) => void
  /** Vuelve a pintar el de un elemento (cambio de estado) o, sin él, todos (zoom, tema). */
  update: (feature?: GeoJsonFeature) => void
  /** Lo sube encima de los trazados de la capa (después de subir uno de ellos). */
  raise: () => void
  /** Lo quita y deja de moverlo. */
  remove: () => void
}

/** El trazado del flujo de un elemento. */
interface FlowLine {
  feature: GeoJsonFeature
  path: L.Polyline
  flow: LeafletLineFlow
  /** Desplazamiento pintado ahora, en píxeles. */
  offset: number
}

/**
 * Crea el flujo de las líneas de una capa, oculto hasta `setVisible(true)`.
 *
 * @param Leaflet - El espacio de nombres de Leaflet.
 * @param map - El mapa.
 * @param options - Elementos, el flujo de cada uno, el reloj y el control de animación.
 * @returns Cómo mostrarlo, repintarlo, subirlo y quitarlo.
 */
export function createLeafletLineFlows(
  Leaflet: typeof L,
  map: L.Map,
  options: LeafletLineFlowsOptions,
): LeafletLineFlows {
  const group = Leaflet.featureGroup()
  const lines = createLines()
  if (lines.length > 0) flowGroups.set(options.owner, group)
  let frame: AnimationFrame = { time: 0, isStill: true }
  const unsubscribe =
    lines.length > 0 && options.clock ? options.clock.subscribe({ frame: handleFrame }) : () => {}

  function createLines(): FlowLine[] {
    const zoom = map.getZoom()
    return options.features.flatMap((feature) => {
      const flow = options.flow(feature, zoom)
      if (!flow) return []
      const path = Leaflet.polyline(lineParts(Leaflet, feature), {
        ...flow.style,
        interactive: false,
      })
      group.addLayer(path)
      return [{ feature, path, flow, offset: 0 }]
    })
  }
  /** El desplazamiento de una línea en el fotograma de ahora (cero, quieto o en pausa). */
  function offsetOf(flow: LeafletLineFlow): number {
    const animation = options.animation()
    if (frame.isStill || animation.isPaused) return 0
    const step = flowPhaseStep(frame.time, flow.speed * animation.speed, flow.reverse)
    return flowDashOffset(flow.period, step)
  }
  function handleFrame(next: AnimationFrame): void {
    frame = next
    for (const line of lines) paintOffset(line)
  }
  /** Solo si cambia: un atributo por línea, sin pasar por `setStyle`. */
  function paintOffset(line: FlowLine): void {
    const offset = offsetOf(line.flow)
    if (offset === line.offset) return
    line.offset = offset
    // En las opciones, para que Leaflet lo conserve al repintar o al volver a añadir el trazado.
    line.path.options.dashOffset = String(offset)
    line.path.getElement()?.setAttribute('stroke-dashoffset', String(offset))
  }
  function updateLine(line: FlowLine): void {
    const flow = options.flow(line.feature, map.getZoom())
    if (!flow) return
    line.flow = flow
    line.offset = offsetOf(flow)
    line.path.setStyle({ ...flow.style, dashOffset: String(line.offset) })
  }
  function find(feature: GeoJsonFeature): FlowLine[] {
    const own = lines.filter((line) => line.feature === feature)
    if (own.length > 0 || feature.id === undefined) return own
    return lines.filter((line) => line.feature.id === feature.id)
  }

  return {
    isEmpty: lines.length === 0,
    setVisible: (visible) => {
      const isAttached = map.hasLayer(group)
      if (visible && !isAttached) group.addTo(map)
      else if (!visible && isAttached) map.removeLayer(group)
    },
    update: (feature) => {
      for (const line of feature ? find(feature) : lines) updateLine(line)
    },
    raise: () => {
      if (map.hasLayer(group)) group.bringToFront()
    },
    remove: () => {
      unsubscribe()
      group.remove()
      flowGroups.delete(options.owner)
    },
  }
}
