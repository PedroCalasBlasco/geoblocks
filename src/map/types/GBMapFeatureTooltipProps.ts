import type { LayerConfig } from './layers'

/**
 * Props de `GBMapFeatureTooltip`: el texto que sale junto al puntero al pasar
 * por un elemento de una capa con `LayerStyle.tooltip`. `GBMap` lo pinta solo;
 * no hace falta ponerlo en su slot.
 */
export interface GBMapFeatureTooltipProps {
  /** Capas del mapa: de su `style.tooltip` sale la plantilla de cada una. */
  layers: LayerConfig[]
  /**
   * Tema del tooltip. Sin prop, hereda el de `provideTheme` y, sin él, oscuro.
   */
  theme?: 'dark' | 'light'
}
