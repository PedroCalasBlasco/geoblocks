import type { LatLng } from './map'
import type { LegendItem } from './legend'
import type { LayerStyle } from './style'

/**
 * Tipos de capa soportados por el sistema de capas dinámicas de `GBMap`.
 *
 * GeoServer no es un protocolo distinto (siempre sirve WMS o WFS), así que
 * no tiene su propio `LayerType`: usa el helper `geoServerLayer()` (ver
 * `src/map/layers/geoserver.ts`) para construir un `LayerConfig` de tipo
 * `'wms'`/`'wfs'` a partir de `url`/`workspace`/`layer`/`mode`, en vez de
 * concatenar la URL y el nombre `workspace:layer` a mano.
 */
export type LayerType =
  | 'geojson'
  | 'topojson'
  | 'kml'
  | 'wms'
  | 'wfs'
  | 'tiles'
  | 'wmts'
  | 'cog'
  | 'mvt'
  | 'vectorfield'
  | 'frames'

/**
 * Naturaleza de una capa: si el cliente recibe/edita datos vectoriales en
 * bruto (features individuales, clicables), o solo una imagen ya renderizada
 * por el servidor (sin features, no clicable por feature).
 */
export type LayerKind = 'vector' | 'raster'

/** A qué {@link LayerKind} pertenece cada {@link LayerType}. */
export const LAYER_KIND: Record<LayerType, LayerKind> = {
  geojson: 'vector',
  topojson: 'vector',
  kml: 'vector',
  wfs: 'vector',
  wms: 'raster',
  tiles: 'raster',
  wmts: 'raster',
  cog: 'raster',
  mvt: 'vector',
  vectorfield: 'raster',
  frames: 'raster',
}

/**
 * Geometría GeoJSON mínima. Se define localmente (en vez de depender del
 * paquete `@types/geojson`) para que el tipado de capas siga siendo
 * autocontenido: no se exige a los proyectos consumidores instalar ningún
 * paquete de tipos adicional.
 */
export interface GeoJsonGeometry {
  type: string
  coordinates: unknown
}

/** Feature GeoJSON mínimo, estructuralmente compatible con `@types/geojson`. */
export interface GeoJsonFeature<Properties = Record<string, unknown>> {
  type: 'Feature'
  geometry: GeoJsonGeometry | null
  properties: Properties
  id?: string | number
}

/** Colección de features GeoJSON mínima, estructuralmente compatible con `@types/geojson`. */
export interface GeoJsonFeatureCollection<Properties = Record<string, unknown>> {
  type: 'FeatureCollection'
  features: GeoJsonFeature<Properties>[]
}

/**
 * Capacidades de una capa, normalmente detectadas automáticamente a partir
 * de su configuración/metadatos (p. ej. GetCapabilities de WMS/WFS) más que
 * escritas a mano. Determinan qué widgets adicionales tiene sentido mostrar
 * para esa capa (control temporal, edición, filtros, buscador...).
 */
export interface LayerCapabilities {
  /** La capa tiene una dimensión temporal (WMS-T, o un `timeRange` explícito). */
  isTemporal: boolean
  /** La capa admite edición de features (típicamente WFS-T). */
  isEditable: boolean
  /** La capa admite filtrado (p. ej. CQL en WMS/WFS). */
  hasFilters: boolean
  /** La capa admite búsqueda de features. */
  hasSearch: boolean
  /** Rango temporal disponible, si `isTemporal` es `true`. */
  timeRange?: {
    start: Date
    end: Date
    /** Paso entre instantes, en horas. */
    step: number
  }
}

/** Opciones de una capa GeoJSON: datos ya resueltos o una URL de la que cargarlos. */
export interface GeoJSONOptions {
  /** Colección de features ya resuelta, o una URL desde la que cargarla. */
  data: GeoJsonFeatureCollection | string
  /**
   * Estilo por feature con las opciones de Leaflet. MapLibre lo ignora.
   *
   * @deprecated Usa `LayerConfig.style`, que se aplica igual en los dos motores.
   */
  style?: (feature: GeoJsonFeature) => Record<string, unknown>
  /**
   * Fábrica de la capa a usar para features de tipo punto (solo Leaflet).
   *
   * @deprecated Usa `LayerConfig.style.point`, que se aplica igual en los dos motores.
   */
  pointToLayer?: (feature: GeoJsonFeature, latlng: LatLng) => unknown
  /** Hook por feature (p. ej. para enlazar popups o listeners). */
  onEachFeature?: (feature: GeoJsonFeature, layer: unknown) => void
}

/**
 * Topología TopoJSON mínima. Se define localmente (mismo motivo que
 * {@link GeoJsonGeometry}): para que el tipado de capas siga siendo
 * autocontenido, sin exigir el paquete `@types/topojson-specification`.
 */
export interface TopoJSONTopology {
  type: 'Topology'
  /** Cada clave es un objeto (feature o colección) convertible a GeoJSON con `topojson-client`. */
  objects: Record<string, unknown>
  arcs: number[][][]
  transform?: { scale: [number, number]; translate: [number, number] }
  bbox?: number[]
}

/**
 * Opciones de una capa TopoJSON: como GeoJSON, pero con la topología
 * (arcos compartidos entre features) codificada de forma más compacta.
 * Requiere la dependencia opcional `topojson-client` para decodificarla.
 */
export interface TopoJSONOptions {
  /** Topología ya resuelta, o una URL desde la que cargarla. */
  data: TopoJSONTopology | string
  /**
   * Qué objeto(s) de `topology.objects` convertir a features (p. ej.
   * `'countries'`). Si se omite, se convierten todos los objetos de la
   * topología.
   */
  object?: string | string[]
  /**
   * Estilo por feature con las opciones de Leaflet. MapLibre lo ignora.
   *
   * @deprecated Usa `LayerConfig.style`, que se aplica igual en los dos motores.
   */
  style?: (feature: GeoJsonFeature) => Record<string, unknown>
  /**
   * Fábrica de la capa a usar para features de tipo punto (solo Leaflet).
   *
   * @deprecated Usa `LayerConfig.style.point`, que se aplica igual en los dos motores.
   */
  pointToLayer?: (feature: GeoJsonFeature, latlng: LatLng) => unknown
  /** Hook por feature (p. ej. para enlazar popups o listeners). */
  onEachFeature?: (feature: GeoJsonFeature, layer: unknown) => void
}

/**
 * Opciones de una capa KML/KMZ (Keyhole Markup Language). Se convierte a
 * GeoJSON internamente con la dependencia opcional `@tmcw/togeojson` (y
 * `fflate` si `data` apunta a un `.kmz`, que es un `.kml` comprimido en zip).
 */
export interface KMLOptions {
  /** URL de un `.kml`/`.kmz`, o contenido KML/XML ya cargado como texto. */
  data: string
  /**
   * Estilo por feature con las opciones de Leaflet. MapLibre lo ignora.
   *
   * @deprecated Usa `LayerConfig.style`, que se aplica igual en los dos motores.
   */
  style?: (feature: GeoJsonFeature) => Record<string, unknown>
  /**
   * Fábrica de la capa a usar para features de tipo punto (solo Leaflet).
   *
   * @deprecated Usa `LayerConfig.style.point`, que se aplica igual en los dos motores.
   */
  pointToLayer?: (feature: GeoJsonFeature, latlng: LatLng) => unknown
  /** Hook por feature (p. ej. para enlazar popups o listeners). */
  onEachFeature?: (feature: GeoJsonFeature, layer: unknown) => void
}

/** Opciones de una capa WMS (Web Map Service). */
export interface WMSOptions {
  /** URL del servidor WMS. */
  url: string
  /** Nombre(s) de capa del servidor, separados por coma. */
  layers: string
  /** @default 'image/png' */
  format?: string
  transparent?: boolean
  /** @default '1.3.0' */
  version?: string
  /** Instante para WMS temporales (p. ej. `'2024-01-01'` o un rango ISO). */
  time?: string
  /** Nombre del estilo SLD a aplicar. */
  style?: string
  /**
   * Un SLD completo (XML) que manda el cliente en vez de un estilo guardado en
   * el servidor (`SLD_BODY`, de la extensión SLD de WMS: GeoServer, MapServer,
   * QGIS Server...). Va en la URL de cada tesela y de la leyenda, así que
   * conviene que sea corto. Con él, `style` (si se da) elige uno de los estilos
   * con nombre del propio SLD.
   *
   * @default Sin SLD
   */
  sldBody?: string
}

/** Opciones de una capa WFS (Web Feature Service). */
export interface WFSOptions {
  /** URL del servidor WFS. */
  url: string
  /** `workspace:featuretype`. */
  typeName: string
  /** @default 'application/json' */
  outputFormat?: string
  maxFeatures?: number
  /** Si es `true`, la capa admite añadir/editar features (WFS-T). */
  editable?: boolean
  /** Filtro CQL opcional. */
  cql_filter?: string
}

/** Opciones de una capa de teselas (cartografía base). */
export interface TilesOptions {
  /** Plantilla de URL, p. ej. `'https://tile.openstreetmap.org/{z}/{x}/{y}.png'`. */
  url: string
  attribution?: string
  maxZoom?: number
  minZoom?: number
}

/**
 * Opciones de una capa WMTS (Web Map Tile Service). A diferencia de WMS
 * (una imagen por petición, cualquier bbox/tamaño), WMTS sirve teselas
 * pre-renderizadas fijas, como `'tiles'` pero describiéndolas con el
 * vocabulario del estándar OGC (`layer`/`style`/`tileMatrixSet`) en vez de
 * una URL ya armada.
 *
 * Admite los dos estilos de despliegue habituales, detectados automáticamente
 * a partir de `url` (ver `buildWmtsTileUrl` en `src/map/layers/wmts.ts`):
 * - **RESTful**: `url` ya es una plantilla de teselas (contiene `{z}`/`{x}`/`{y}`
 *   o los tokens WMTS equivalentes `{TileMatrix}`/`{TileRow}`/`{TileCol}`) — en
 *   este caso el resto de campos no se usan.
 * - **KVP**: `url` es el endpoint base del servicio, y se construye una
 *   petición `GetTile` con `layer`/`style`/`tileMatrixSet`/`format`.
 */
export interface WMTSOptions {
  /** URL base del servicio WMTS, o una plantilla de teselas ya resuelta. */
  url: string
  /** Nombre de la capa en el servidor. No se usa si `url` ya es una plantilla RESTful. */
  layer?: string
  /** @default 'default' */
  style?: string
  /** Identificador del TileMatrixSet, p. ej. `'EPSG:3857'` o `'GoogleMapsCompatible'`. @default 'EPSG:3857' */
  tileMatrixSet?: string
  /** @default 'image/png' */
  format?: string
  /** @default '1.0.0' */
  version?: string
  attribution?: string
  maxZoom?: number
  minZoom?: number
}

/**
 * Rampas de color con nombre para los GeoTIFF de una banda (ver `RASTER_RAMPS`
 * en `src/map/layers/cog.ts`):
 *
 * - `'seq'`: magnitud, los colores de `--gb-data-seq-*`.
 * - `'div'`: polaridad alrededor de un valor central, los de `--gb-data-div-*`.
 * - `'precipitacion'`: de casi blanco a azul y morado.
 * - `'temperatura'`: de azul (frío) a rojo (calor).
 * - `'elevacion'`: tintas hipsométricas, de verde a marrón y blanco.
 */
export type RasterRampName = 'seq' | 'div' | 'precipitacion' | 'temperatura' | 'elevacion'

/**
 * Colores de un GeoTIFF de una sola banda (elevación, interpolaciones,
 * índices...): una rampa continua entre `min` y `max`, o clases de color fijo
 * con `breaks`. Compartida entre motores (ver `createColorScale` en
 * `src/map/layers/cog.ts`) para que Leaflet, MapLibre y la leyenda pinten el
 * mismo GeoTIFF con los mismos colores.
 *
 * @example
 * ```ts
 * colorScale: { min: 0, max: 3000, colors: 'elevacion' } // rampa continua
 * colorScale: { min: 0, max: 100, colors: 'precipitacion', breaks: [5, 20, 50] } // 4 clases
 * ```
 */
export interface COGColorScale {
  min: number
  max: number
  /**
   * Colores de la rampa (mínimo 2, en `#rrggbb`) o el nombre de una rampa. Con
   * `breaks`, una lista de exactamente un color por clase se usa tal cual; una
   * rampa con nombre se reparte entre las clases.
   *
   * @default ['#000000', '#ffffff']
   */
  colors?: string[] | RasterRampName
  /**
   * Umbrales de clases discretas, de menor a mayor: con N umbrales hay N + 1
   * clases, y cada umbral es el primer valor de su clase. Sin ellos, rampa
   * continua.
   *
   * @default Rampa continua
   */
  breaks?: number[]
}

/**
 * Opciones de una capa COG (Cloud Optimized GeoTIFF): un GeoTIFF con sus
 * datos organizados en teselas internas + overviews, para que el cliente
 * solo pida por HTTP Range los bytes que necesita en cada zoom, sin un
 * servidor de teselas intermedio.
 *
 * Bajo el capó usa las dependencias opcionales `georaster` +
 * `georaster-layer-for-leaflet` en Leaflet, y `@geomatico/maplibre-cog-protocol`
 * en MapLibre — esta última **exige que el COG esté en EPSG:3857** (no
 * reproyecta; lanza si detecta otra proyección).
 */
export interface COGOptions {
  /** URL del GeoTIFF (idealmente Cloud Optimized, en EPSG:3857). */
  url: string
  /** Para GeoTIFFs de una sola banda: rampa de color a aplicar en vez de la escala de grises por defecto. */
  colorScale?: COGColorScale
}

/**
 * Opciones de una capa MVT (Mapbox Vector Tiles): teselas vectoriales
 * (protobuf), a diferencia de WMTS/Tiles/COG (ráster). El cliente recibe
 * geometría real por feature — clicable, como GeoJSON/WFS — pero pedida por
 * teselas según el viewport/zoom en vez de todo de golpe.
 *
 * Un esquema MVT normalmente empaqueta varias sub-capas nombradas dentro de
 * cada tesela (p. ej. `'water'`, `'roads'`, `'buildings'`...); `sourceLayer`
 * indica cuál renderizar — el mismo concepto que el `source-layer` de un
 * estilo de MapLibre.
 */
export interface MVTOptions {
  /** Plantilla de URL de teselas, p. ej. `'https://.../{z}/{x}/{y}.pbf'`. */
  url: string
  /** Nombre de la sub-capa dentro de la tesela vectorial a renderizar. */
  sourceLayer: string
  attribution?: string
  minZoom?: number
  maxZoom?: number
  /**
   * Estilo por feature con las opciones de Leaflet (`leaflet.vectorgrid`, que
   * pasa las propiedades del feature y el zoom). MapLibre lo ignora.
   *
   * @deprecated Usa `LayerConfig.style`, que se aplica igual en los dos motores.
   */
  style?: (properties: Record<string, unknown>, zoom: number) => Record<string, unknown>
}

/**
 * Rejilla regular de un campo de vectores (viento, corrientes, oleaje): la
 * componente hacia el este (`u`) y hacia el norte (`v`) de cada celda, en las
 * unidades de los datos (normalmente m/s), y otros valores con nombre
 * (`values`). Sin `u` ni `v`, la dirección sale de una banda de `values`
 * (`VectorFieldOptions.direction`).
 *
 * @example
 * ```ts
 * { bbox: [-10, 35, 5, 44], width: 3, height: 2, u: [1, 2, 3, 4, 5, 6], v: [0, 0, 1, 1, 2, 2] }
 * // Oleaje: dirección de procedencia (grados) y altura significativa (m)
 * { bbox, width, height, values: { dir: [270, 280, ...], hs: [1.2, 1.4, ...] } }
 * ```
 */
export interface VectorFieldGrid {
  /** Extensión de los centros de las celdas: `[oeste, sur, este, norte]`, en grados. */
  bbox: [number, number, number, number]
  /** Columnas, de oeste a este. */
  width: number
  /** Filas, de norte a sur. */
  height: number
  /**
   * Componente hacia el este de cada celda, fila a fila desde el norte. `null`
   * o `NaN`: sin dato. Obligatoria salvo con `VectorFieldOptions.direction`.
   */
  u?: (number | null)[]
  /** Componente hacia el norte de cada celda, en el mismo orden que `u`. */
  v?: (number | null)[]
  /**
   * Otros valores de cada celda, por nombre (bandas), en el mismo orden que
   * `u`: altura de ola, periodo, calado, cobertura nubosa... De ellos pueden
   * depender el color de las partículas, la dirección y la máscara. `speed`
   * está reservado: es la velocidad que se calcula de `u` y `v`.
   *
   * @example
   * ```ts
   * values: { hs: [1.2, 1.5, null, 2.1], tp: [8, 9, null, 10] }
   * ```
   */
  values?: Record<string, (number | null)[]>
}

/**
 * Un registro del JSON de grib2json (el formato de leaflet-velocity y otras
 * librerías de viento): dos registros, uno con `u` (`parameterNumber` 2) y
 * otro con `v` (3), con la rejilla en `header`.
 */
export interface VectorFieldRecord {
  header: {
    /** 2: componente hacia el este (u); 3: hacia el norte (v). */
    parameterNumber: number
    /** Columnas y filas. */
    nx: number
    ny: number
    /** Longitud y latitud de la primera celda (la del noroeste). */
    lo1: number
    la1: number
    /** Paso entre columnas y entre filas, en grados. */
    dx: number
    dy: number
  }
  data: (number | null)[]
}

/**
 * Un campo de vectores codificado en un PNG: el canal rojo es `u` y el verde
 * `v`, de 0 a 255 entre sus valores mínimo y máximo. Un píxel transparente no
 * tiene dato.
 */
export interface VectorFieldImage {
  /** URL del PNG (con CORS, para poder leer sus píxeles). */
  image: string
  /** Extensión de los centros de los píxeles: `[oeste, sur, este, norte]`, en grados. */
  bbox: [number, number, number, number]
  /** Valores de `u` que corresponden a 0 y a 255. */
  u: [number, number]
  /** Valores de `v` que corresponden a 0 y a 255. */
  v: [number, number]
  /**
   * Una banda más en el canal azul: su nombre y los valores que corresponden
   * a 0 y a 255.
   *
   * @example
   * ```ts
   * blue: { band: 'hs', range: [0, 8] }
   * ```
   */
  blue?: { band: string; range: [number, number] }
}

/**
 * La dirección de un campo dada por una banda de grados, en vez de por `u` y
 * `v`: lo habitual en oleaje y en viento.
 */
export interface VectorFieldDirection {
  /** Banda (`VectorFieldGrid.values`) con los grados, desde el norte y en el sentido de las agujas del reloj. */
  band: string
  /**
   * Si los grados dicen de dónde viene (`'from'`: viento y oleaje, la
   * convención meteorológica) o hacia dónde va (`'to'`: corrientes, la
   * convención oceanográfica). Confundirlas gira el campo 180°.
   */
  convention: 'from' | 'to'
  /**
   * Banda con el módulo (la velocidad, la altura de ola...). Sin ella, todos
   * los vectores miden 1.
   *
   * @default Módulo 1
   */
  magnitude?: string
}

/**
 * El campo como gradiente de una banda escalar, en vez de `u` y `v`: p. ej.
 * el flujo subterráneo a partir del nivel piezométrico, que va de lo alto a
 * lo bajo. El módulo es la pendiente por metro de terreno (m/m si la banda
 * va en metros), multiplicada por `scale`.
 *
 * @example
 * ```ts
 * gradient: { band: 'head' }                  // el agua baja: hacia el nivel más bajo
 * gradient: { band: 'head', scale: 1000 }     // pendiente en m/km
 * ```
 */
export interface VectorFieldGradient {
  /** Banda (`VectorFieldGrid.values`) de la que se calcula el gradiente. */
  band: string
  /**
   * Hacia dónde apuntan los vectores: hacia los valores más bajos (`'lower'`,
   * como el agua que baja) o hacia los más altos (`'higher'`).
   *
   * @default 'lower'
   */
  toward?: 'lower' | 'higher'
  /** Factor del módulo, para leerlo en otras unidades (1000: por kilómetro). @default 1 */
  scale?: number
}

/**
 * GeoJSON de una máscara: una geometría, un feature o una colección, en
 * EPSG:4326.
 */
export type VectorFieldMaskGeometry = GeoJsonGeometry | GeoJsonFeature | GeoJsonFeatureCollection

/** Umbral de una banda: el campo solo vale en las celdas cuyo valor está entre `min` y `max`. */
export interface VectorFieldThreshold {
  /** Banda (`VectorFieldGrid.values`) que se compara. */
  band: string
  /** Valor mínimo (incluido). @default Sin mínimo */
  min?: number
  /** Valor máximo (incluido). @default Sin máximo */
  max?: number
}

/**
 * Dónde vale el campo, además de donde tiene dato. Las condiciones que se
 * den se cumplen todas a la vez. Las partículas ni nacen ni entran en lo que
 * queda fuera.
 *
 * @example
 * ```ts
 * mask: { outside: tierra }                          // corrientes solo en el mar
 * mask: { coast: costa, width: 3000 }                // los 3 km junto a la costa
 * mask: { threshold: { band: 'depth', min: 0.05 } }  // solo donde hay agua
 * ```
 */
export interface VectorFieldMask {
  /** Solo dentro de estos polígonos (p. ej. el cauce de un río). */
  inside?: VectorFieldMaskGeometry
  /** Solo fuera de estos polígonos (p. ej. la tierra, para dejar el mar). */
  outside?: VectorFieldMaskGeometry
  /**
   * Solo a menos de `width` metros de esta costa. Con líneas, la franja va a
   * los dos lados; con polígonos de tierra, solo por fuera (del lado del mar).
   */
  coast?: VectorFieldMaskGeometry
  /** Ancho de la franja de `coast`, en metros. @default 2000 */
  width?: number
  /** Solo en las celdas con el valor de una banda dentro de un rango (p. ej. calado > 5 cm). */
  threshold?: VectorFieldThreshold
}

/**
 * Los datos de un campo de vectores: un objeto {@link VectorFieldGrid}, los
 * dos registros de grib2json, un PNG codificado o la URL de un JSON con
 * cualquiera de los dos primeros.
 */
export type VectorFieldData = string | VectorFieldGrid | VectorFieldRecord[] | VectorFieldImage

/**
 * Un instante de un campo que cambia en el tiempo (p. ej. una pasada de un
 * modelo cada 3 horas). Todos los instantes de una capa tienen la misma
 * rejilla y las mismas bandas.
 */
export interface VectorFieldTime {
  /** Instante (ISO 8601). */
  time: string
  /** Los datos de ese instante, en cualquiera de los formatos de `data`. */
  data: VectorFieldData
}

/**
 * Opciones de una capa `'vectorfield'`: un campo de vectores (viento,
 * corrientes, oleaje...). Solo llevan los datos: el aspecto va en
 * `LayerConfig.style` (`particles`, `crests`, `clouds`, `precipitation`, `arrows`, `barbs` o `streamlines`).
 *
 * Un campo quieto va en `data`; uno que cambia en el tiempo, en `times`, con
 * `current` diciendo qué instante se ve. Como la capa `'frames'`, es
 * controlada: la reproducción la lleva `GBMapTimeControls`, enlazado a
 * `current`, y cambiarlo no recarga la capa (el campo pasa al instante nuevo
 * en `style.time.transition` ms).
 *
 * @example
 * ```ts
 * // Quieto
 * { data: '/datos/viento.json' }
 * // En el tiempo, enlazado con GBMapTimeControls
 * { times: [{ time: '2026-12-10T00:00Z', data: h00 }, { time: '2026-12-10T03:00Z', data: h03 }], current: indice }
 * ```
 */
export interface VectorFieldOptions {
  /** El campo, si no cambia en el tiempo. Una capa lleva `data` o `times`, no los dos. */
  data?: VectorFieldData
  /** Los instantes de un campo que cambia en el tiempo, en orden cronológico. */
  times?: VectorFieldTime[]
  /**
   * Índice (dentro de `times`) del instante que se ve.
   *
   * @default 0
   */
  current?: number
  attribution?: string
  /**
   * La dirección sale de una banda de grados en vez de `u` y `v`.
   *
   * @default De `u` y `v`
   * @example
   * ```ts
   * direction: { band: 'dir', convention: 'from', magnitude: 'hs' }
   * ```
   */
  direction?: VectorFieldDirection
  /**
   * El campo es el gradiente de una banda escalar (p. ej. el nivel
   * piezométrico), en vez de `u` y `v`. No se combina con `direction`.
   *
   * @default De `u` y `v`
   * @example
   * ```ts
   * gradient: { band: 'head' }
   * ```
   */
  gradient?: VectorFieldGradient
  /**
   * Dónde vale el campo: dentro o fuera de unos polígonos, en una franja de
   * costa o según el valor de una banda.
   *
   * @default En todo lo que tiene dato
   */
  mask?: VectorFieldMask
}

/** Un fotograma de teselas XYZ (`{z}/{x}/{y}`), p. ej. el radar de un instante. */
export interface TileFrame {
  /** Instante del fotograma (ISO 8601). */
  time: string
  /** Plantilla de las teselas del fotograma. */
  url: string
}

/** Un fotograma de una sola imagen georreferenciada, p. ej. una imagen de satélite. */
export interface ImageFrame {
  /** Instante del fotograma (ISO 8601). */
  time: string
  /** URL de la imagen. */
  image: string
  /** Extensión de la imagen: `[oeste, sur, este, norte]` en grados (EPSG:4326). */
  bbox: [number, number, number, number]
}

/** Un fotograma de un WMS temporal: el servicio de `FramesOptions.wms` con `TIME` = `time`. */
export interface WmsFrame {
  /** Instante del fotograma (ISO 8601), el valor de `TIME`. */
  time: string
}

/** Un fotograma de una capa `'frames'`. Todos los de una capa son del mismo tipo. */
export type LayerFrame = TileFrame | ImageFrame | WmsFrame

/**
 * Opciones de una capa `'frames'`: una secuencia de fotogramas ráster (radar,
 * satélite) de la que se ve uno, con un fundido al pasar al siguiente. La capa
 * es controlada: enseña `current`, y quien la usa lo cambia (normalmente con
 * `GBMapTimeControls`). Cambiar `current` no recarga la capa: los fotogramas
 * cercanos ya están cargados. El fundido y la precarga van en
 * `LayerConfig.style.frames`.
 *
 * @example
 * ```ts
 * options: {
 *   frames: times.map((time) => ({ time, url: `https://radar.example.com/${time}/{z}/{x}/{y}.png` })),
 *   current: times.length - 1,
 * }
 * ```
 */
export interface FramesOptions {
  /** Los fotogramas, en orden cronológico. */
  frames: LayerFrame[]
  /** Índice (dentro de `frames`) del fotograma que se ve. */
  current: number
  /** El servicio WMS de los fotogramas {@link WmsFrame} (todo menos `time`). */
  wms?: Omit<WMSOptions, 'time'>
  /**
   * Leyenda declarada de los fotogramas. Los de teselas o imágenes no traen
   * qué significa cada color, así que sin ella no tienen leyenda. Si está,
   * manda también sobre la del WMS. Los colores `#rrggbb` se ajustan con
   * `style.raster`, como los fotogramas.
   *
   * @example
   * legend: [
   *   { id: 'debil', label: '0,5–8 mm/h', type: 'symbol', color: '#28a046' },
   *   { id: 'fuerte', label: '≥ 8 mm/h', type: 'symbol', color: '#f5821e' },
   * ]
   */
  legend?: LegendItem[]
  attribution?: string
  /** @default 0 */
  minZoom?: number
  /** @default 19 */
  maxZoom?: number
}

/**
 * Parámetros del helper `geoServerLayer()` (ver `src/map/layers/geoserver.ts`):
 * no es la forma de `options` de ningún `LayerConfig` real (por eso no forma
 * parte de {@link LayerTypeOptions}) — es la entrada con la que se *construye*
 * uno, de tipo `'wms'`/`'wfs'` según `mode`, con la URL y el nombre
 * `workspace:layer` ya resueltos.
 */
export interface GeoServerOptions {
  /** URL base de GeoServer (sin `/wms` ni `/wfs`). */
  url: string
  workspace: string
  layer: string
  /** Protocolo a usar contra ese workspace/layer. */
  mode: 'wms' | 'wfs'
  /** Nombre del estilo SLD a aplicar (solo `mode: 'wms'`). */
  style?: string
  /** Filtro CQL opcional. */
  filter?: string
  /** Si es `true` y `mode: 'wfs'`, la capa admite añadir/editar features (WFS-T). Se ignora con `mode: 'wms'`. */
  editable?: boolean
}

/** Unión de las opciones específicas de cada {@link LayerType}. */
export type LayerTypeOptions =
  | GeoJSONOptions
  | TopoJSONOptions
  | KMLOptions
  | WMSOptions
  | WFSOptions
  | TilesOptions
  | WMTSOptions
  | COGOptions
  | MVTOptions
  | VectorFieldOptions
  | FramesOptions

/**
 * Configuración de una capa dinámica de `GBMap`. `options` no está acoplado
 * a `type` a nivel de tipos (es la unión completa `LayerTypeOptions`); quien
 * consuma `LayerConfig` debe usar `type` para discriminar qué forma de
 * `options` corresponde.
 */
export interface LayerConfig {
  /** Identificador único y estable de la capa. */
  id: string
  /** Nombre visible (p. ej. en un `GBMapDayIntervalControls`-like selector de capas). */
  name: string
  type: LayerType
  /** @default true */
  visible: boolean
  /** Opacidad, de 0 a 1. */
  opacity?: number
  /** Orden de renderizado (mayor = más arriba). */
  zIndex?: number
  options: LayerTypeOptions
  /**
   * Estilo de la capa, igual en Leaflet y en MapLibre. Las capas vectoriales
   * (`geojson`, `topojson`, `kml`, `wfs` y `mvt`) usan todo menos `raster`, y
   * las ráster (`wms`, `tiles`, `wmts` y `cog`), solo `raster`.
   *
   * Sin él, la capa se pinta con el color primario del tema. Si no lo tiene
   * pero sí un `options.style` o un `options.pointToLayer` (obsoletos), Leaflet
   * sigue usándolos.
   *
   * @example
   * ```ts
   * style: { color: 'var(--gb-data-cat-2)', point: { radius: 6 } }
   * ```
   */
  style?: LayerStyle
  /** Detectadas automáticamente; no se espera que se escriban a mano. */
  capabilities?: LayerCapabilities
}

/** Se emite cuando una capa termina de cargar (con éxito o con error). */
export interface LayerLoadedEvent {
  layerId: string
  type: LayerType
  capabilities: LayerCapabilities
  /** Instancia real de la capa en el motor de mapas subyacente (opaca: su forma depende de Leaflet/MapLibre). */
  instance?: unknown
  error?: Error
}

/** Se emite cuando el usuario selecciona (p. ej. con click) un feature de una capa. */
export interface FeatureSelectedEvent {
  layerId: string
  feature: GeoJsonFeature
  properties: Record<string, unknown>
  coordinates: [number, number]
}
