import type { UnitSystem } from '@/core/utils/format'
import type { LatLng, MapAdapter } from './map'
import type { MapButtonSize } from './mapButton'
import type { TimeControlsTheme } from './TimelineProps'

/** Herramienta de medida: una línea, un polígono, un rectángulo o un círculo. */
export type MeasureTool = 'line' | 'polygon' | 'rectangle' | 'circle'

/** Esquina del mapa donde se ancla la barra (el panel se abre hacia dentro del mapa). */
export type MeasurePosition = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'

/**
 * Figura de una medida en GeoJSON (`[lng, lat]`), estructuralmente
 * compatible con `LineString` y `Polygon` de `@types/geojson`. Se define aquí
 * para no obligar a los proyectos a instalar ese paquete de tipos.
 */
export type MeasureGeometry =
  | { type: 'LineString'; coordinates: [number, number][] }
  | { type: 'Polygon'; coordinates: [number, number][][] }

/**
 * Una medida: su figura en GeoJSON (EPSG:4326) y sus magnitudes, en metros y
 * metros cuadrados, medidas sobre la esfera. Cada herramienta trae las suyas:
 * la línea, `length`; el polígono y el rectángulo, `perimeter` y `area`; el
 * círculo, además, `radius` y `center`.
 */
export interface MeasureResult {
  tool: MeasureTool
  /** La figura: `LineString` para la línea y `Polygon` (cerrado) para el resto. */
  geometry: MeasureGeometry
  /** Longitud de la línea, en metros. */
  length?: number
  /** Perímetro, en metros. */
  perimeter?: number
  /** Superficie, en metros cuadrados. */
  area?: number
  /** Radio del círculo, en metros. */
  radius?: number
  /** Centro del círculo. */
  center?: LatLng
}

/**
 * Props de `GBMapMeasure`.
 *
 * Barra de medida sobre el mapa: línea, polígono, rectángulo y círculo,
 * con la medida en vivo mientras se dibuja. Habla con el mapa a través del
 * `MapAdapter` que provee `GBMap` (o el de la prop `mapAdapter`), así que
 * funciona igual con Leaflet y con MapLibre.
 *
 * @example
 * ```vue
 * <GBMap>
 *   <GBMapMeasure v-model:tool="tool" multiple @measure-completed="save" />
 * </GBMap>
 * ```
 */
export interface MeasureProps {
  /**
   * Herramientas que se muestran, en este orden.
   * @default ['line', 'polygon', 'rectangle', 'circle']
   */
  tools?: MeasureTool[]
  /**
   * Herramienta activa, o `null` si no se está midiendo. Úsalo con
   * `v-model:tool`; sin `v-model`, la barra lleva su propio estado.
   * @default null
   */
  tool?: MeasureTool | null
  /** Unidades de las medidas: métricas (m, km, ha...) o imperiales (ft, mi, ac...). @default 'metric' */
  units?: UnitSystem
  /**
   * Conservar varias medidas en el mapa. Sin él, empezar una medida nueva
   * borra la anterior.
   * @default false
   */
  multiple?: boolean
  /**
   * `MapAdapter` del mapa. Solo hace falta si la barra está fuera de
   * `GBMap`; dentro, lo toma del mapa.
   */
  mapAdapter?: MapAdapter
  /**
   * Color de las figuras y de la herramienta activa. Tiene que ser un color
   * concreto (no `var()`), porque las figuras las pinta el motor de mapas.
   * @default El color primario del tema (`--gb-color-primary`)
   */
  accentColor?: string
  /**
   * Color de los iconos de la barra: cualquier color CSS, también `var()`.
   * La herramienta activa toma `accentColor`, para que se vea cuál es.
   * @default El color del texto del overlay (`--gb-overlay-text`)
   */
  iconColor?: string
  /** Tamaño de los botones: 32, 40 o 48 px de lado. @default 'md' */
  size?: MapButtonSize
  /** Esquina donde se ancla. @default 'top-right' */
  position?: MeasurePosition
  /**
   * Distancia entre la barra y los bordes del mapa. Un `number` son
   * píxeles; un `string` se usa tal cual. @default 20
   */
  offset?: string | number
  /**
   * Tema visual. Si se omite, hereda el de `provideTheme` y, si no hay
   * ninguno, `'dark'`.
   */
  theme?: TimeControlsTheme
}

/** Eventos de `GBMapMeasure`. */
export interface MeasureEmits {
  /**
   * La medida en curso cambió (un vértice nuevo o el cursor se movió).
   * Con `null`, ya no hay medida en curso (se canceló o se deshizo entera).
   */
  'measure-changed': [result: MeasureResult | null]
  /** Se terminó una medida (doble clic, Intro, «Terminar» o el segundo clic del rectángulo o el círculo). */
  'measure-completed': [result: MeasureResult]
  /** Se borraron todas las medidas. */
  cleared: []
  /** Se eligió otra herramienta o se dejó de medir. Úsalo con `v-model:tool`. */
  'update:tool': [tool: MeasureTool | null]
}
