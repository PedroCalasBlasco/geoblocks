import type { GeoJsonFeature, LayerConfig } from './layers'

/**
 * Cuándo se abre el popup de una capa:
 * - `'click'`: al hacer clic en un elemento. Se queda abierto (se puede usar
 *   lo que haya dentro: botones, enlaces, gráficas) hasta cerrarlo con su
 *   botón, con Escape o con un clic fuera de cualquier elemento.
 * - `'hover'`: al pasar el puntero por encima, y se cierra al salir. Solo
 *   informa: no recibe el puntero.
 */
export type MapPopupTrigger = 'click' | 'hover'

/**
 * Lo que recibe el slot `#popup` de `GBMap` para pintar el popup del
 * elemento abierto.
 *
 * @example
 * ```vue
 * <GBMap :layers="layers" :center="[41.65, -0.88]" :zoom="8">
 *   <template #popup="{ layer, properties, close }">
 *     <StationCard v-if="layer.id === 'stations'" :station="properties" @done="close" />
 *   </template>
 * </GBMap>
 * ```
 */
export interface MapPopupSlotProps {
  /** El elemento (GeoJSON) sobre el que se abre. */
  feature: GeoJsonFeature
  /** Sus atributos (`feature.properties`, nunca `null`). */
  properties: Record<string, unknown>
  /** La capa a la que pertenece, tal como está en `layers`. */
  layer: LayerConfig
  /** El punto al que apunta, en `[lng, lat]`: el propio punto o, en líneas y polígonos, el sitio del clic. */
  coordinates: [number, number]
  /** Cierra el popup (y desmarca el elemento). */
  close: () => void
}

/**
 * Props de `GBMapFeaturePopup`, el popup de las capas que `GBMap` pinta con
 * su slot `#popup`. No hace falta ponerlo en el slot del mapa.
 */
export interface GBMapFeaturePopupProps {
  /** Capas del mapa: el popup solo se abre sobre las visibles. */
  layers: LayerConfig[]
  /** Cuándo se abre. @default 'click' */
  trigger?: MapPopupTrigger
  /**
   * Tema del marco del popup. Sin prop, hereda el de `provideTheme` y, sin
   * él, oscuro.
   */
  theme?: 'dark' | 'light'
}
