import type { MapLibraryOption } from '@/map/types/map'

/** Cómo reconocer el CSS de un motor de mapas y qué import lo carga. */
interface EngineCss {
  /** Clase del motor que su CSS posiciona en absoluto: sin ese CSS queda estática. */
  probeClass: string
  /** Lo que tiene que importar el proyecto. */
  importPath: string
}

/** El CSS de cada motor. Lo importa el proyecto, no `GBMap` (ver {@link warnIfEngineCssMissing}). */
export const ENGINE_CSS: Record<MapLibraryOption, EngineCss> = {
  leaflet: { probeClass: 'leaflet-pane', importPath: 'leaflet/dist/leaflet.css' },
  maplibre: { probeClass: 'maplibregl-canvas', importPath: 'maplibre-gl/dist/maplibre-gl.css' },
}

/** Motores de los que ya se avisó: un aviso por motor y página, no uno por mapa. */
const warnedEngines = new Set<MapLibraryOption>()

/**
 * Si la página tiene el CSS del motor: mete en `container` un elemento con una
 * clase del motor y mira si su CSS lo posiciona.
 *
 * @param container - Elemento donde se creará el mapa.
 * @param engine - Motor del mapa.
 * @returns `true` si el CSS del motor está aplicado.
 */
export function hasEngineCss(container: HTMLElement, engine: MapLibraryOption): boolean {
  const probe = document.createElement('div')
  probe.className = ENGINE_CSS[engine].probeClass
  container.appendChild(probe)
  const isStyled = getComputedStyle(probe).position === 'absolute'
  probe.remove()
  return isStyled
}

/**
 * Avisa una vez en consola si falta el CSS del motor. `GBMap` no lo importa
 * por su cuenta: cuando el motor no está instalado, Vite sustituye el import
 * de su `.css` por un marcador que rompe el servidor de desarrollo, así que
 * quien usara un solo motor tendría que instalar los dos. Lo importa el
 * proyecto, y sin él el mapa se pinta descolocado sin ningún error.
 *
 * @param container - Elemento donde se creará el mapa.
 * @param engine - Motor del mapa.
 */
export function warnIfEngineCssMissing(container: HTMLElement, engine: MapLibraryOption): void {
  if (warnedEngines.has(engine) || hasEngineCss(container, engine)) return
  warnedEngines.add(engine)
  console.warn(
    `[GBMap] Falta el CSS de ${engine}: el mapa se verá descolocado. ` +
      `Impórtalo una vez en la entrada de la app (main.ts): '${ENGINE_CSS[engine].importPath}'`,
  )
}
