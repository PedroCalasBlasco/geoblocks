import type { MeasureUnit } from '@/core/utils/format'
import type { FeatureSelectedEvent } from './layers'
import type { MapAdapter } from './map'
import type { TimeControlsTheme } from './TimelineProps'

/** Esquina del mapa donde se ancla la tarjeta. */
export type FeatureInfoPosition = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'

/**
 * Cómo se escribe un atributo:
 * - `'auto'`: números con el formato del idioma, `true`/`false` como Sí/No,
 *   fechas ISO (`2026-10-18`, `2026-10-18T06:00:00Z`) como fecha, URL
 *   (`https://…`) como enlace y el resto como texto.
 * - `'text'`, `'number'`, `'date'`, `'datetime'`, `'link'`: ese tipo, sin adivinar.
 */
export type FeatureInfoFieldType = 'auto' | 'text' | 'number' | 'date' | 'datetime' | 'link'

/** Un atributo que enseñar, y cómo. */
export interface FeatureInfoField {
  /** Atributo, por su clave en `properties`. */
  key: string
  /** Nombre visible. @default La clave */
  label?: string
  /** Cómo se escribe. @default 'auto' */
  type?: FeatureInfoFieldType
  /** Unidad de los números (`'m³/s'`, `'hm³'`, `'%'`...), con su formato. */
  unit?: MeasureUnit | (string & {})
  /** Decimales como máximo en los números. @default Los de `formatNumber` */
  maximumFractionDigits?: number
}

/** Un atributo ya resuelto, como se pinta en la tarjeta (y lo reciben los slots). */
export interface FeatureInfoRow {
  key: string
  label: string
  /** El valor tal cual viene en `properties`. */
  value: unknown
  /** El valor ya escrito en el idioma activo (`'—'` si no hay). */
  text: string
  /** El tipo con que se escribió (`'auto'` ya resuelto). */
  type: Exclude<FeatureInfoFieldType, 'auto'>
}

/**
 * Props de `GBMapFeatureInfo`.
 *
 * Tarjeta con los atributos del elemento clicado en una capa del mapa
 * (`feature-selected` de `GBMap`), con plantilla por slot.
 *
 * @example
 * ```vue
 * <GBMap :layers="layers">
 *   <GBMapFeatureInfo
 *     :fields="{ reservoirs: [{ key: 'volume', label: 'Volumen', unit: 'hm³' }] }"
 *   />
 * </GBMap>
 * ```
 */
export interface FeatureInfoProps {
  /**
   * El elemento que se enseña, o `null` si la tarjeta está cerrada. Úsalo
   * con `v-model:feature`; sin `v-model`, el widget lleva su propio estado y
   * se abre con cada clic en un elemento.
   * @default null
   */
  feature?: FeatureSelectedEvent | null
  /** Ids de las capas que atiende; los clics en otras se ignoran. @default Todas */
  layers?: string[]
  /**
   * Qué atributos enseñar y cómo: una lista para todas las capas, o una por
   * id de capa. Las capas sin lista enseñan todos sus atributos.
   * @default Todos los atributos
   */
  fields?: FeatureInfoField[] | Record<string, FeatureInfoField[]>
  /**
   * Atributo que hace de título. Sin él, el primero que exista de `name`,
   * `nombre`, `title`, `titulo` y `label` y, si no, el nombre de la capa.
   */
  titleKey?: string
  /** Enseñar el nombre de la capa bajo el título. @default true */
  showLayerName?: boolean
  /** Resaltar el elemento en el mapa. @default true */
  highlight?: boolean
  /** Cerrar la tarjeta con un clic en el mapa fuera de cualquier elemento. @default true */
  closeOnMapClick?: boolean
  /** Ancho de la tarjeta. Un `number` son píxeles; un `string` se usa tal cual. @default 300 */
  width?: string | number
  /**
   * `MapAdapter` del mapa. Solo hace falta si la tarjeta está fuera de
   * `GBMap`; dentro, lo toma del mapa.
   */
  mapAdapter?: MapAdapter
  /**
   * Color del resaltado. Tiene que ser un color concreto (no `var()`),
   * porque lo pinta el motor de mapas.
   * @default El color primario del tema (`--gb-color-primary`)
   */
  accentColor?: string
  /**
   * Color del icono de cerrar. Cualquier color CSS (`'#16a34a'`, `'var(--gb-color-primary)'`).
   * @default El color del texto del tema
   */
  iconColor?: string
  /** Esquina donde se ancla. @default 'top-right' */
  position?: FeatureInfoPosition
  /**
   * Distancia entre la tarjeta y los bordes del mapa. Un `number` son
   * píxeles; un `string` se usa tal cual. @default 20
   */
  offset?: string | number
  /**
   * Tema visual. Si se omite, hereda el de `provideTheme` y, si no hay
   * ninguno, `'dark'`.
   */
  theme?: TimeControlsTheme
}

/** Eventos de `GBMapFeatureInfo`. */
export interface FeatureInfoEmits {
  /**
   * Se abrió con otro elemento (clic en una capa) o se cerró (`null`: botón
   * de cerrar, Esc o clic en vacío). Úsalo con `v-model:feature`.
   */
  'update:feature': [value: FeatureSelectedEvent | null]
}

/** Lo que reciben los slots de la tarjeta. */
export interface FeatureInfoSlotProps {
  /** El elemento seleccionado. */
  feature: FeatureSelectedEvent
  /** Los atributos ya resueltos y escritos. */
  rows: FeatureInfoRow[]
  /** El título de la tarjeta. */
  title: string
  /** El nombre de la capa, si `GBMap` lo conoce. */
  layerName?: string
  /** Cierra la tarjeta. */
  close: () => void
}

/** Slots de `GBMapFeatureInfo`. */
export interface FeatureInfoSlots {
  /** Sustituye la lista de atributos (la cabecera con el título y cerrar se queda). */
  default?: (props: FeatureInfoSlotProps) => unknown
  /** Sustituye el valor de cada atributo (p. ej. un enlace o una barra). */
  value?: (props: { row: FeatureInfoRow; feature: FeatureSelectedEvent }) => unknown
  /** Acciones al pie de la tarjeta (p. ej. «Ver ficha»). */
  actions?: (props: FeatureInfoSlotProps) => unknown
}
