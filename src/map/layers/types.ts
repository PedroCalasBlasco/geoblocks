import type { ScreenRect } from '@/map/types/map'
import type { AnimationClock } from '@/map/utils/animationClock'
import type {
  FeatureSelectedEvent,
  GeoJsonFeature,
  LayerCapabilities,
  LayerConfig,
  LayerLoadedEvent,
} from '@/map/types/layers'

/**
 * Ganchos que un {@link LayerRenderer} puede invocar mientras la capa está
 * activa. Sustituyen al bus global (`window.dispatchEvent`) por callbacks
 * tipados: quien orquesta el renderizado (típicamente un composable como
 * `useLayerManager`) decide qué hacer con cada evento, p. ej. reemitirlo
 * como un evento de componente Vue normal.
 */
export interface LayerRenderHooks {
  /** Se invoca cuando el usuario selecciona (click) un feature de la capa. */
  onFeatureSelected?: (event: FeatureSelectedEvent) => void
  /**
   * Se invoca cuando el puntero entra en otro elemento de la capa, y con
   * `null` cuando sale de todos. Solo cuando cambia, no en cada movimiento.
   */
  onFeatureHovered?: (event: FeatureSelectedEvent | null) => void
  /**
   * Convierte un color CSS del estilo (también `var(--gb-*)` o `light-dark()`)
   * en uno que entienda el motor, con el tema del mapa. Sin él, los colores
   * pasan tal cual.
   */
  resolveColor?: (color: string) => string
  /**
   * Convierte el icono de un marcador (trazado SVG o nombre de `provideIcons`)
   * en un trazado SVG, o `''` si no puede. Sin él, solo valen los trazados.
   */
  resolveIcon?: (icon: string) => string
  /**
   * Idioma de `Intl` (`'es-ES'`...) con que se escriben los números de las
   * etiquetas, leído cada vez que se pinta la capa (también en `restyle`).
   * Sin él, español.
   */
  locale?: () => string
  /**
   * Reloj común de las animaciones del mapa (`line.flow`, `point.pulse`). Sin
   * él, las animaciones se pintan en su versión quieta.
   */
  clock?: AnimationClock
}

/** Resultado de renderizar una capa: el evento de carga y cómo controlarla después. */
export interface RenderedLayer {
  event: LayerLoadedEvent
  /** Quita la capa del mapa y libera sus recursos (listeners, fuentes, paneles...). */
  remove: () => void
  /** Muestra u oculta la capa ya renderizada, sin volver a pedirla/reconstruirla. */
  setVisible: (visible: boolean) => void
  /**
   * Marca un elemento de la capa como seleccionado (y desmarca el anterior),
   * o ninguno con `null`. Solo las capas vectoriales lo tienen; el elemento
   * es el que llegó en `onFeatureSelected`.
   */
  setSelected?: (feature: GeoJsonFeature | null) => void
  /**
   * Pinta un elemento de la capa con el estado `hover` (el que está bajo el
   * puntero, o uno señalado desde fuera), o ninguno con `null`. La capa no se
   * lo pone sola al pasar el puntero: avisa con `onFeatureHovered` y quien la
   * gestiona decide, para que solo haya un elemento señalado en todo el mapa.
   */
  setHovered?: (feature: GeoJsonFeature | null) => void
  /**
   * Recorta la capa a un rectángulo de la pantalla (píxeles del contenedor
   * del mapa), o quita el recorte con `null`. Fuera del rectángulo la capa
   * no se ve ni recibe clics.
   */
  setClip?: (rect: ScreenRect | null) => void
  /**
   * Vuelve a pintar la capa con su estilo, resolviendo de nuevo los colores
   * (p. ej. al cambiar el tema), sin volver a pedir sus datos. Solo las capas
   * con `LayerStyle` lo tienen.
   */
  restyle?: () => void
  /**
   * Aplica una configuración nueva de la capa sin recargarla, si el cambio lo
   * permite (p. ej. otro fotograma de una capa `'frames'`, que ya tiene
   * precargados). Las capas que no lo tienen se recargan con cualquier cambio.
   *
   * @returns `false` si el cambio necesita recargar la capa.
   */
  update?: (layer: LayerConfig) => boolean
}

/**
 * Sabe renderizar y limpiar un tipo de capa sobre un motor de mapas concreto
 * (`TMap` es `L.Map` en el registro de Leaflet, o `MapLibreMap` en el de
 * MapLibre). `detectCapabilities` no depende del mapa: solo inspecciona la
 * configuración de la capa, por lo que es la misma función para ambos motores.
 */
export interface LayerRenderer<TMap> {
  render: (map: TMap, layer: LayerConfig, hooks: LayerRenderHooks) => Promise<RenderedLayer>
  detectCapabilities: (layer: LayerConfig) => LayerCapabilities
}

/** Convierte cualquier valor capturado en un `catch` a una instancia real de `Error`. */
export function toErrorInstance(value: unknown): Error {
  return value instanceof Error ? value : new Error(String(value))
}
