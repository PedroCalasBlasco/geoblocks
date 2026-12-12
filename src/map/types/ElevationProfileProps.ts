import type { UnitSystem } from '@/core/utils/format'
import type { MapAdapter } from './map'
import type { MapButtonSize } from './mapButton'
import type { TimeControlsTheme } from './TimelineProps'

/** Esquina del mapa donde va el botón de dibujar. */
export type ElevationProfilePosition = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'

/**
 * Función de alturas que aporta el proyecto: recibe los puntos del perfil
 * (`[lng, lat]`, EPSG:4326) de una vez, para pedirlos en un solo lote a su
 * servicio o a su modelo digital del terreno, y devuelve la altura de cada
 * uno en metros, en el mismo orden (`null` donde no haya dato). Si la línea
 * cambia antes de que responda, `signal` se aborta: pásalo a `fetch`.
 *
 * @example
 * ```ts
 * const elevation: ElevationProvider = async (points, signal) => {
 *   const response = await fetch('/api/alturas', {
 *     method: 'POST',
 *     body: JSON.stringify(points),
 *     signal,
 *   })
 *   return response.json()
 * }
 * ```
 */
export type ElevationProvider = (
  points: [number, number][],
  signal: AbortSignal,
) => Promise<(number | null)[]>

/** Un punto del perfil. */
export interface ElevationProfilePoint {
  /** Distancia desde el inicio de la línea, en metros. */
  distance: number
  /** Altura en metros, o `null` si la función no la dio. */
  elevation: number | null
  /** Dónde está, `[lng, lat]`. */
  coordinates: [number, number]
}

/** Resumen del perfil. Las alturas y desniveles son `null` si no hay ninguna altura. */
export interface ElevationProfileStats {
  /** Longitud de la línea, en metros. */
  length: number
  /** Altura mínima, en metros. */
  min: number | null
  /** Altura máxima, en metros. */
  max: number | null
  /** Desnivel positivo acumulado (lo que se sube), en metros. */
  gain: number | null
  /** Desnivel negativo acumulado (lo que se baja), en metros, en positivo. */
  loss: number | null
}

/** El perfil de elevación de una línea. */
export interface ElevationProfile {
  /** Los puntos, repartidos a la misma distancia a lo largo de la línea. */
  points: ElevationProfilePoint[]
  stats: ElevationProfileStats
}

/**
 * Props de `GBMapElevationProfile`.
 *
 * Perfil de elevación a lo largo de una línea que se dibuja en el mapa (o
 * que da el proyecto), con las alturas de una función que aporta el proyecto.
 *
 * @example
 * ```vue
 * <GBMap>
 *   <GBMapElevationProfile v-model:line="line" :elevation="fetchElevations" />
 * </GBMap>
 * ```
 */
export interface ElevationProfileProps {
  /** De dónde salen las alturas. Ver {@link ElevationProvider}. */
  elevation: ElevationProvider
  /**
   * La línea del perfil, `[lng, lat][]`, o `null` sin perfil. Úsalo con
   * `v-model:line` para saber cuál se dibujó o para dar una (p. ej. el eje de
   * un río); sin `v-model`, el widget lleva su propio estado.
   * @default null
   */
  line?: [number, number][] | null
  /** Cuántos puntos se piden a lo largo de la línea (con los dos extremos). @default 100 */
  samples?: number
  /** Unidades de distancias y alturas: métricas (m, km) o imperiales (ft, mi). @default 'metric' */
  units?: UnitSystem
  /** Alto de la gráfica, en píxeles. @default 120 */
  chartHeight?: number
  /**
   * `MapAdapter` del mapa. Solo hace falta si el widget está fuera de
   * `GBMap`; dentro, lo toma del mapa.
   */
  mapAdapter?: MapAdapter
  /**
   * Color de la línea en el mapa y del perfil. Un color concreto (el motor
   * de mapas no entiende `var()`).
   * @default El color primario del tema
   */
  accentColor?: string
  /**
   * Color del icono del botón en reposo. Cualquier color CSS.
   * @default El color del texto del tema
   */
  iconColor?: string
  /** Tamaño del botón: 32, 40 o 48 px de lado. @default 'md' */
  size?: MapButtonSize
  /** Esquina del botón de dibujar. La franja del perfil va siempre abajo. @default 'top-right' */
  position?: ElevationProfilePosition
  /**
   * Distancia entre el botón (y la franja) y los bordes del mapa. Un
   * `number` son píxeles; un `string` se usa tal cual. @default 20
   */
  offset?: string | number
  /**
   * Tema visual. Si se omite, hereda el de `provideTheme` y, si no hay
   * ninguno, `'dark'`.
   */
  theme?: TimeControlsTheme
}

/** Eventos de `GBMapElevationProfile`. */
export interface ElevationProfileEmits {
  /** Se dibujó otra línea o se cerró el perfil (`null`). Úsalo con `v-model:line`. */
  'update:line': [value: [number, number][] | null]
  /** Llegó el perfil de la línea, o `null` al quitarla. */
  'profile-changed': [profile: ElevationProfile | null]
  /** La función de alturas falló (o devolvió un número de alturas distinto). */
  'profile-error': [error: unknown]
}

/** Lo que recibe el slot `chart`. */
export interface ElevationProfileChartSlotProps {
  profile: ElevationProfile
  /** El punto marcado (bajo el cursor o con el teclado), o `null`. */
  activeIndex: number | null
  /** Marca un punto (se ve en el mapa), o ninguno con `null`. */
  setActiveIndex: (index: number | null) => void
}

/** Slots de `GBMapElevationProfile`. */
export interface ElevationProfileSlots {
  /** Sustituye la gráfica propia, p. ej. por un `GBLineChart` del entry `/charts`. */
  chart?: (props: ElevationProfileChartSlotProps) => unknown
}
