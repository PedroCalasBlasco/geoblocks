import type { UnitSystem } from '@/core/utils/format'
import type { LayerConfig } from './layers'
import type { MapAdapter } from './map'
import type { MapButtonSize } from './mapButton'
import type { TimeControlsTheme } from './TimelineProps'

/** Esquina del mapa donde se ancla el botón. */
export type ExportPosition = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'

/**
 * Props de `GBMapExport`.
 *
 * Botón que descarga la vista del mapa como PNG, con su leyenda, su escala y
 * la atribución de las capas.
 *
 * @example
 * ```vue
 * <GBMap :layers="layers">
 *   <GBMapExport :layers="layers" title="Crecida del Ebro" />
 * </GBMap>
 * ```
 */
export interface ExportProps {
  /**
   * Capas de las que poner leyenda en la imagen: el mismo array que la prop
   * `layers` de `GBMap`. Solo salen las visibles con leyenda generable,
   * como en `GBMapLegend`.
   * @default []
   */
  layers?: LayerConfig[]
  /** Título que encabeza la imagen. Sin él, la imagen empieza en el mapa. */
  title?: string
  /** Nombre del archivo, sin la extensión `.png`. @default 'mapa' (según el idioma) */
  fileName?: string
  /** Si la imagen lleva la leyenda de `layers`. @default true */
  showLegend?: boolean
  /** Si la imagen lleva la escala gráfica. @default true */
  showScale?: boolean
  /** Si la imagen lleva al pie la atribución de las capas. @default true */
  showAttribution?: boolean
  /** Unidades de la escala. @default 'metric' */
  units?: UnitSystem
  /**
   * `MapAdapter` del mapa. Solo hace falta si el botón está fuera de
   * `GBMap`; dentro, lo toma del mapa.
   */
  mapAdapter?: MapAdapter
  /**
   * Color del icono. Cualquier color CSS (`'#16a34a'`, `'var(--gb-color-primary)'`).
   * @default El color del texto del tema
   */
  iconColor?: string
  /** Tamaño del botón: 32, 40 o 48 px de lado. @default 'md' */
  size?: MapButtonSize
  /** Esquina donde se ancla. @default 'top-right' */
  position?: ExportPosition
  /**
   * Distancia entre el botón y los bordes del mapa. Un `number` son
   * píxeles; un `string` se usa tal cual. @default 20
   */
  offset?: string | number
  /**
   * Tema visual del botón y de los paneles de la imagen (leyenda, escala).
   * Si se omite, hereda el de `provideTheme` y, si no hay ninguno, `'dark'`.
   */
  theme?: TimeControlsTheme
}

/** Eventos de `GBMapExport`. */
export interface ExportEmits {
  /** La imagen se generó y se descargó. Llega el PNG, p. ej. para subirlo a un informe. */
  exported: [image: Blob]
  /**
   * No se pudo generar la imagen: sin mapa todavía, o una capa de otro
   * origen sin CORS que el navegador no deja leer.
   */
  'export-error': [error: unknown]
}
