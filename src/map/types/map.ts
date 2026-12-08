/**
 * Tipos agnósticos para describir el estado y la API de un mapa.
 *
 * La librería nunca importa Leaflet, Mapbox GL, OpenLayers, etc. En su lugar,
 * los widgets que necesitan interactuar con un mapa reciben (o inyectan) un
 * {@link MapAdapter}: un objeto pequeño que el proyecto consumidor implementa
 * para "traducir" estas operaciones genéricas a la librería de mapas real.
 */

import type { FeatureSelectedEvent } from './layers'

/** Coordenada geográfica genérica. */
export interface LatLng {
  lat: number
  lng: number
}

/** Límites rectangulares de un mapa, en coordenadas geográficas. */
export interface MapBounds {
  north: number
  south: number
  east: number
  west: number
}

/** Snapshot serializable del estado de la vista de un mapa. */
export interface MapViewState {
  center: LatLng
  zoom: number
  bounds?: MapBounds
}

/** Nombres de eventos de mapa soportados por {@link MapAdapter}. */
export type MapAdapterEvent = 'move' | 'zoom' | 'zoomstart' | 'zoomend' | 'rotate' | 'click'

export type MapAdapterEventHandler = (state: MapViewState) => void

/**
 * Adónde llevar la vista: a un punto (con un zoom, o el actual si se omite)
 * o a encuadrar una extensión entera (una ciudad, un resultado de búsqueda).
 */
export type MapTarget =
  | { center: LatLng; zoom?: number }
  | {
      bounds: MapBounds
      /** Margen en píxeles alrededor de la extensión. @default 0 */
      padding?: number
      /** Zoom máximo al encuadrar (para que un edificio no quede a zoom 22). */
      maxZoom?: number
    }

/** Cómo moverse hasta un {@link MapTarget}. */
export interface FlyToOptions {
  /**
   * Con animación (vuelo). Si se omite, se anima salvo que el sistema pida
   * reducir el movimiento (`prefers-reduced-motion`).
   */
  animate?: boolean
  /** Duración del vuelo en milisegundos. @default La del motor de mapas */
  duration?: number
}

/**
 * Cómo lleva un widget el mapa a un sitio: `'flyTo'` vuela con animación
 * (salvo que el sistema pida reducir el movimiento) y `'goTo'` salta sin
 * animar.
 */
export type MapNavigation = 'flyTo' | 'goTo'

/**
 * Eventos de puntero sobre el mapa, con la coordenada bajo el cursor.
 * `pointerleave` llega cuando el cursor sale del mapa (con la última coordenada).
 */
export type MapPointerEventType =
  'click' | 'dblclick' | 'pointermove' | 'pointerleave' | 'contextmenu'

/** Un punto de la pantalla, en píxeles desde la esquina superior izquierda del mapa. */
export interface ScreenPoint {
  x: number
  y: number
}

/**
 * Un rectángulo de la pantalla, en píxeles desde la esquina superior
 * izquierda del mapa (p. ej. la parte del mapa donde se ve una capa recortada).
 */
export interface ScreenRect {
  x: number
  y: number
  width: number
  height: number
}

/**
 * La vista del mapa como imagen (`MapAdapter.captureImage`): lo que se ve,
 * con sus capas y gráficos, sin los widgets que hay encima.
 */
export interface MapImage {
  /** La imagen, de `width × pixelRatio` por `height × pixelRatio` píxeles. */
  canvas: HTMLCanvasElement
  /** Ancho de la vista en px CSS. */
  width: number
  /** Alto de la vista en px CSS. */
  height: number
  /** Píxeles de la imagen por px CSS (el `devicePixelRatio` con el que pinta el motor). */
  pixelRatio: number
  /** Atribución de las capas visibles (lo que muestra el control de atribución), o `''`. */
  attribution: string
}

/** Capa base de un mapa: teselas ráster o, en MapLibre, un estilo. */
export interface MapBaseLayer {
  /** URL de teselas (plantilla `{z}/{x}/{y}`). */
  tileLayer?: string
  /** Estilo de MapLibre GL JS; en ese motor, tiene prioridad sobre `tileLayer`. */
  style?: string | Record<string, unknown>
  /** Atribución de la capa. */
  attribution?: string
}

/** Cómo es el minimapa que crea {@link MapAdapter.createMinimap}. */
export interface MinimapOptions {
  /** Niveles de zoom por debajo del mapa principal. */
  zoomOffset: number
  /** Zoom mínimo del minimapa. */
  minZoom: number
  /** Zoom máximo del minimapa. */
  maxZoom: number
  /** Capa base propia. Sin ella, la del mapa principal. */
  baseLayer?: MapBaseLayer
  /** Aspecto del recuadro de la vista. El color, por defecto, es el primario del tema. */
  footprint?: MapGraphicStyle
}

/** Un minimapa ya creado. */
export interface MinimapHandle {
  /** Reajusta el minimapa a su contenedor, si ha cambiado de tamaño. */
  resize(): void
  /** Quita el minimapa y sus listeners. */
  destroy(): void
}

/** Un evento de puntero sobre el mapa. */
export interface MapPointerEvent {
  type: MapPointerEventType
  /** Coordenada bajo el puntero. */
  latlng: LatLng
}

export type MapPointerHandler = (event: MapPointerEvent) => void

/**
 * Geometría de un {@link MapGraphic}: el subconjunto de GeoJSON que pintan
 * los widgets (coordenadas `[lng, lat]`, como en GeoJSON).
 */
export type MapGraphicGeometry =
  | { type: 'Point'; coordinates: [number, number] }
  | { type: 'LineString'; coordinates: [number, number][] }
  | { type: 'Polygon'; coordinates: [number, number][][] }

/** Estilo de un {@link MapGraphic}. Los colores son colores CSS concretos (no `var()`). */
export interface MapGraphicStyle {
  /** Color de la línea o del borde. @default El color primario del tema */
  color?: string
  /** Color del relleno de polígonos y puntos. @default `color` */
  fillColor?: string
  /** Opacidad del relleno. @default 0.2 en polígonos, 1 en puntos */
  fillOpacity?: number
  /** Grosor de la línea o del borde, en píxeles. @default 2 */
  weight?: number
  /** Radio de los puntos, en píxeles. @default 6 */
  radius?: number
  /** Línea discontinua (p. ej. el tramo que sigue al cursor al dibujar). @default false */
  dashed?: boolean
}

/** Un elemento que un widget pinta sobre el mapa: un marcador, una línea, un polígono... */
export interface MapGraphic {
  /** Identificador dentro del widget que lo pinta. */
  id: string
  geometry: MapGraphicGeometry
  style?: MapGraphicStyle
}

/**
 * Modo de interacción que pide un widget mientras lo necesita (p. ej. al
 * medir): cursor, zoom con doble clic y quién recibe los clics.
 */
export interface MapInteraction {
  /** Cursor sobre el mapa. @default El del motor de mapas */
  cursor?: 'crosshair' | 'pointer' | 'default'
  /** Si el doble clic hace zoom. Al dibujar se desactiva: el doble clic termina la figura. @default true */
  doubleClickZoom?: boolean
  /**
   * Si los clics son solo para el widget: mientras dure, `GBMap` no emite
   * `map-click` ni `feature-selected`. @default false
   */
  captureClicks?: boolean
}

/**
 * Contrato mínimo que debe cumplir un adaptador de mapa para que los widgets
 * de esta librería puedan leer/controlar su estado sin conocer la librería
 * de mapas concreta (Leaflet, Mapbox GL, OpenLayers, ArcGIS...).
 *
 * @example
 * ```ts
 * // Ejemplo de adaptador para Leaflet, implementado en el proyecto consumidor:
 * const adapter: MapAdapter = {
 *   getZoom: () => leafletMap.getZoom(),
 *   setZoom: (z) => leafletMap.setZoom(z),
 *   getCenter: () => leafletMap.getCenter(),
 *   getMinZoom: () => leafletMap.getMinZoom(),
 *   getMaxZoom: () => leafletMap.getMaxZoom(),
 *   on: (evt, handler) => leafletMap.on(evt, () => handler(currentState())),
 *   off: (evt, handler) => leafletMap.off(evt, handler),
 * }
 * ```
 */
export interface MapAdapter {
  getZoom(): number
  setZoom(zoom: number): void
  getCenter(): LatLng
  setCenter?(center: LatLng): void
  getBounds?(): MapBounds
  getMinZoom?(): number
  getMaxZoom?(): number
  on(event: MapAdapterEvent, handler: MapAdapterEventHandler): void
  off(event: MapAdapterEvent, handler: MapAdapterEventHandler): void
  /** Lleva la vista a un punto o a una extensión. */
  flyTo?(target: MapTarget, options?: FlyToOptions): void
  /**
   * Sustituye los gráficos que pinta `ownerId` (un widget) por `graphics`;
   * con una lista vacía, los quita. Cada widget usa su propio `ownerId` y no
   * toca los de los demás.
   */
  setGraphics?(ownerId: string, graphics: MapGraphic[]): void
  /**
   * Pide (o con `null` suelta) un modo de interacción. Si varios widgets lo
   * piden a la vez, manda el último; al soltarlo, vuelve el anterior.
   */
  setInteraction?(ownerId: string, interaction: MapInteraction | null): void
  /** Escucha un evento de puntero. Devuelve la función que deja de escucharlo. */
  onPointer?(type: MapPointerEventType, handler: MapPointerHandler): () => void
  /**
   * Dónde cae una coordenada en la pantalla, en píxeles desde la esquina
   * superior izquierda del mapa (para colocar un popup encima de un punto o
   * saber si el cursor está sobre él). `null` si todavía no hay mapa.
   */
  project?(latlng: LatLng): ScreenPoint | null
  /** Rumbo de la vista, en grados desde el norte en sentido horario (0 si el mapa no gira). */
  getBearing?(): number
  /** Gira la vista a un rumbo (p. ej. 0 para volver al norte). Sin efecto si el mapa no gira. */
  setBearing?(bearing: number, options?: FlyToOptions): void
  /** Si el mapa puede girar (MapLibre sí; Leaflet no). */
  canRotate?(): boolean
  /**
   * Si algún widget se ha quedado los clics (`captureClicks` en
   * `setInteraction`), p. ej. porque se está midiendo. Los widgets que
   * reaccionan a un clic en el mapa sin pedirlo para sí lo consultan para no
   * actuar a la vez.
   */
  isCapturingClicks?(): boolean
  /**
   * Escucha la selección con un clic: el elemento de una capa que se clicó
   * (lo mismo que el evento `feature-selected` de `GBMap`), o `null` si el
   * clic cayó en un sitio sin elementos. No llega mientras otro widget se
   * queda los clics. Devuelve la función que deja de escuchar.
   */
  onFeatureSelected?(handler: MapSelectionHandler): () => void
  /** Nombre visible de una capa del mapa (su `LayerConfig.name`), si existe. */
  getLayerName?(layerId: string): string | undefined
  /**
   * Marca en su capa el elemento seleccionado (el de `onFeatureSelected`),
   * con el aspecto de seleccionado de la capa; `null` lo desmarca. Solo hay
   * uno a la vez en el mapa.
   */
  setSelectedFeature?(selection: FeatureSelectedEvent | null): void
  /**
   * Escucha el elemento bajo el puntero: el de una capa en que acaba de
   * entrar (lo mismo que el evento `feature-hovered` de `GBMap`), o `null` al
   * salir de todos. Solo cuando cambia. Devuelve la función que deja de escuchar.
   */
  onFeatureHovered?(handler: MapHoverHandler): () => void
  /**
   * Señala en su capa un elemento con el aspecto de `hover` de la capa, como
   * si el puntero estuviera encima (p. ej. al pasar por su fila en una
   * tabla); `null` lo quita. Solo hay uno a la vez en el mapa.
   */
  setHoveredFeature?(selection: FeatureSelectedEvent | null): void
  /**
   * Recorta una capa del mapa a un rectángulo de la pantalla: fuera de él no
   * se ve ni recibe clics. `null` quita el recorte. El recorte se guarda por
   * id: si la capa aún no ha cargado (o se recarga), se aplica al cargar.
   * Lo usa `GBMapSwipe`.
   */
  setLayerClip?(layerId: string, rect: ScreenRect | null): void
  /**
   * Dibuja la vista actual en una imagen, con sus capas y los gráficos de los
   * widgets, pero sin los widgets. Las imágenes de otro origen sin CORS no
   * se pueden leer desde un canvas, así que no salen. Lo usa `GBMapExport`.
   * Falla si todavía no hay mapa.
   */
  captureImage?(): Promise<MapImage>
  /**
   * Crea en `container` un minimapa: una segunda instancia del mismo motor,
   * con un zoom menor, que sigue la vista y la enseña como un recuadro. Un
   * clic en él centra ahí el mapa; arrastrar el recuadro lo mueve. Si el
   * mapa se recrea (otro motor u otro basemap), el minimapa también. Lo usa
   * `GBMapMinimap`.
   */
  createMinimap?(container: HTMLElement, options: MinimapOptions): MinimapHandle
}

/** Recibe la selección de {@link MapAdapter.onFeatureSelected}: un elemento, o `null` (clic en vacío). */
export type MapSelectionHandler = (event: FeatureSelectedEvent | null) => void

/** Recibe el elemento de {@link MapAdapter.onFeatureHovered}: uno, o `null` al salir de todos. */
export type MapHoverHandler = (event: FeatureSelectedEvent | null) => void

/** Motor de mapas que instancia `GBMap`. */
export type MapLibraryOption = 'leaflet' | 'maplibre'

/**
 * Si se mueven las animaciones de las capas (`line.flow`, `point.pulse`):
 * `'auto'` las mueve salvo con `prefers-reduced-motion`; `'off'` las deja
 * todas en su versión quieta (p. ej. en equipos lentos o en una vista impresa).
 */
export type MapAnimations = 'auto' | 'off'
