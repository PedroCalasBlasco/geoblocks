import type * as L from 'leaflet'
import type { GeoJsonFeature } from '@/map/types/layers'
import type { AnimationClock, AnimationFrame } from '@/map/utils/animationClock'
import { cycleFramePhase } from '@/map/utils/animationPhase'
import { offsetPolyline, waveRings } from '@/map/utils/lineWaves'
import { lineParts } from './leafletLines'
import type { LeafletLineWaves } from './style/leaflet'
import type { ResolvedLayerAnimation } from './style/resolve'

/**
 * El oleaje de las líneas de una capa en Leaflet (`LineStyle.waves`). Leaflet
 * no tiene `line-offset`: cada onda es la línea desplazada en píxeles del zoom
 * actual (`offsetPolyline`), que se guarda por distancia y se vuelve a
 * calcular al cambiar de zoom. En cada fase, cada onda toma la geometría de
 * su distancia y su opacidad.
 *
 * Las ondas van en un grupo del `overlayPane` que la capa añade antes que sus
 * trazados, para quedar debajo sin otro renderer (ver `setLayerAttached`).
 */

/** Grupo del oleaje de cada capa `L.GeoJSON`, para recortarlo con ella. */
const waveGroups = new WeakMap<object, L.FeatureGroup>()
/** Decimales de píxel con que se guardan las geometrías desplazadas. */
const OFFSET_PRECISION = 100

/**
 * El grupo del oleaje de una capa `L.GeoJSON`, si lo tiene.
 *
 * @param instance - La capa de Leaflet (`event.instance`).
 */
export function lineWavesGroupOf(instance: unknown): L.FeatureGroup | undefined {
  return typeof instance === 'object' && instance !== null ? waveGroups.get(instance) : undefined
}

/** Opciones de {@link createLeafletLineWaves}. */
export interface LeafletLineWavesOptions {
  /** La capa `L.GeoJSON` de las líneas, con la que se recorta el grupo. */
  owner: object
  /** Elementos de la capa: solo cuentan las líneas con oleaje. */
  features: GeoJsonFeature[]
  /** El oleaje de un elemento con el zoom y el estado de ahora. */
  waves: (feature: GeoJsonFeature, zoom: number) => LeafletLineWaves | null
  /** El reloj del mapa; sin él, las ondas se quedan en su versión quieta. */
  clock?: AnimationClock
  /** El control de animación de la capa, que cambia al repintarla. */
  animation: () => ResolvedLayerAnimation
}

/** El oleaje de las líneas de una capa ya creado. */
export interface LeafletLineWavesHandle {
  /** Si alguna línea tiene oleaje. */
  isEmpty: boolean
  /** Lo muestra u oculta. Se muestra antes que los trazados de la capa, para quedar debajo. */
  setVisible: (visible: boolean) => void
  /** Vuelve a pintar el de un elemento (cambio de estado) o, sin él, todos (tema). */
  update: (feature?: GeoJsonFeature) => void
  /** Lo quita, deja de moverlo y suelta los listeners del mapa. */
  remove: () => void
}

/** Las ondas de una línea. */
interface WavingLine {
  feature: GeoJsonFeature
  parts: L.LatLng[][]
  waves: LeafletLineWaves
  paths: L.Polyline[]
  /** Geometría desplazada de cada distancia (en centésimas de píxel), en el zoom actual. */
  shifted: Map<number, L.LatLng[][]>
  /** Fase pintada ahora, o `null` si hay que pintarla. */
  phase: number | null
}

/**
 * Crea el oleaje de las líneas de una capa, oculto hasta `setVisible(true)`.
 *
 * @param Leaflet - El espacio de nombres de Leaflet.
 * @param map - El mapa.
 * @param options - Elementos, el oleaje de cada uno, el reloj y el control de animación.
 * @returns Cómo mostrarlo, repintarlo y quitarlo.
 */
export function createLeafletLineWaves(
  Leaflet: typeof L,
  map: L.Map,
  options: LeafletLineWavesOptions,
): LeafletLineWavesHandle {
  const group = Leaflet.featureGroup()
  let frame: AnimationFrame = { time: 0, isStill: true }
  const lines = createLines()
  if (lines.length > 0) waveGroups.set(options.owner, group)
  for (const line of lines) paint(line)
  const unsubscribe =
    lines.length > 0 && options.clock ? options.clock.subscribe({ frame: handleFrame }) : () => {}

  function createLines(): WavingLine[] {
    const zoom = map.getZoom()
    return options.features.flatMap((feature) => {
      const waves = options.waves(feature, zoom)
      if (!waves) return []
      const parts = lineParts(Leaflet, feature)
      const paths = Array.from({ length: waves.count }, () => {
        const path = Leaflet.polyline(parts, {
          ...waveStyle(waves),
          interactive: false,
        })
        group.addLayer(path)
        return path
      })
      return [{ feature, parts, waves, paths, shifted: new Map(), phase: null }]
    })
  }
  function handleFrame(next: AnimationFrame): void {
    frame = next
    for (const line of lines) paint(line)
  }
  /** Solo si cambia la fase: mueve cada onda a la geometría de su distancia. */
  function paint(line: WavingLine): void {
    const animation = options.animation()
    const speed = animation.isPaused ? 0 : animation.speed
    const phase = cycleFramePhase(frame, line.waves.period, speed)
    if (phase === line.phase) return
    line.phase = phase
    const { waves } = line
    waveRings(phase, waves.count, waves.spacing).forEach((ring, index) => {
      const path = line.paths[index]
      if (!path) return
      path.setLatLngs(shiftedParts(line, waves.side * (waves.edge + ring.distance)))
      path.setStyle({ ...waveStyle(waves), opacity: waves.opacity * ring.fade })
    })
  }
  /** La línea desplazada `offset` píxeles en el zoom actual, calculada una vez por zoom. */
  function shiftedParts(line: WavingLine, offset: number): L.LatLng[][] {
    const key = Math.round(offset * OFFSET_PRECISION)
    const cached = line.shifted.get(key)
    if (cached) return cached
    const zoom = map.getZoom()
    const shifted = line.parts.map((part) =>
      offsetPolyline(
        part.map((latlng) => map.project(latlng, zoom)),
        key / OFFSET_PRECISION,
      ).map((point) => map.unproject(Leaflet.point(point.x, point.y), zoom)),
    )
    line.shifted.set(key, shifted)
    return shifted
  }
  function updateLine(line: WavingLine): void {
    const waves = options.waves(line.feature, map.getZoom())
    if (waves) line.waves = waves
    line.shifted.clear()
    line.phase = null
    paint(line)
  }
  function handleZoom(): void {
    for (const line of lines) updateLine(line)
  }
  function find(feature: GeoJsonFeature): WavingLine[] {
    const own = lines.filter((line) => line.feature === feature)
    if (own.length > 0 || feature.id === undefined) return own
    return lines.filter((line) => line.feature.id === feature.id)
  }

  if (lines.length > 0) map.on('zoomend', handleZoom)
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
    remove: () => {
      unsubscribe()
      map.off('zoomend', handleZoom)
      group.remove()
      waveGroups.delete(options.owner)
    },
  }
}

/** El trazado de una onda, sin su opacidad (que cambia con la fase). */
function waveStyle(waves: LeafletLineWaves): L.PolylineOptions {
  return {
    color: waves.color,
    weight: waves.width,
    fill: false,
    lineCap: 'round',
    lineJoin: 'round',
  }
}
