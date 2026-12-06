import type {
  LatLng,
  MapAdapterEvent,
  MapBounds,
  MapGraphicGeometry,
  MapGraphicStyle,
  MapImage,
  MinimapHandle,
  MinimapOptions,
  MapPointerEventType,
  MapTarget,
  ScreenPoint,
} from '@/map/types/map'

/** Un gráfico listo para pintar: con id único entre todos los widgets y el estilo completo. */
export interface ResolvedGraphic {
  /** `<ownerId>:<id>`, único en el mapa. */
  id: string
  geometry: MapGraphicGeometry
  style: Required<MapGraphicStyle>
}

/** Opciones del minimapa con el estilo del recuadro ya completo. */
export interface ResolvedMinimapOptions extends Omit<MinimapOptions, 'footprint'> {
  footprint: Required<MapGraphicStyle>
}

/**
 * Lo que tiene que saber hacer cada motor (Leaflet, MapLibre) para dar
 * servicio al `MapAdapter` que `GBMap` provee a sus widgets. Es interno: el
 * hub (`hub.ts`) pone encima lo común (gráficos por widget, modos de
 * interacción apilados, listeners que sobreviven a recrear el mapa).
 */
export interface MapEngine {
  getZoom(): number
  setZoom(zoom: number): void
  getCenter(): LatLng
  setCenter(center: LatLng): void
  getBounds(): MapBounds
  getMinZoom(): number
  getMaxZoom(): number
  flyTo(target: MapTarget, options: { animate: boolean; duration?: number }): void
  /** Sustituye todos los gráficos pintados por estos. */
  renderGraphics(graphics: ResolvedGraphic[]): void
  /** Vuelve a subir los gráficos por encima de todo (tras cargar una capa nueva). */
  raiseGraphics(): void
  /** Cursor sobre el mapa; `null` devuelve el del motor. */
  setCursor(cursor: string | null): void
  setDoubleClickZoom(enabled: boolean): void
  /** Escucha un evento de vista. Devuelve la función que deja de escucharlo. */
  on(event: MapAdapterEvent, handler: () => void): () => void
  /** Escucha un evento de puntero. Devuelve la función que deja de escucharlo. */
  onPointer(type: MapPointerEventType, handler: (latlng: LatLng) => void): () => void
  /** Píxeles de una coordenada desde la esquina superior izquierda del contenedor. */
  project(latlng: LatLng): ScreenPoint
  /** Rumbo en grados (0 si el motor no gira). */
  getBearing(): number
  /** Gira la vista a un rumbo. */
  setBearing(bearing: number, options: { animate: boolean; duration?: number }): void
  /** Si el motor puede girar la vista. */
  canRotate(): boolean
  /** La vista actual como imagen, con capas y gráficos (`MapAdapter.captureImage`). */
  captureImage(): Promise<MapImage>
  /** Un minimapa del mismo motor en `container` (`MapAdapter.createMinimap`). */
  createMinimap(container: HTMLElement, options: ResolvedMinimapOptions): MinimapHandle
  /** Quita los gráficos y los listeners propios. El mapa lo destruye `GBMap`. */
  destroy(): void
}
