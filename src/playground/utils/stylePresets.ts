import { mdiGauge, mdiMapMarker, mdiNavigation, mdiWaves, mdiWeatherPouring } from '@mdi/js'
import { defined } from '@/core/utils/defined'
import type { LayerStyle } from '@/map/types/style'
import { choropleth, proportionalSymbols, styleByCategory } from '@/map/utils/thematic'
import { TESTBED_DATA, type TestbedDataset } from './styleTestbedData'
import type { LocalizedText } from '../types'

/**
 * Catálogo de estilos del banco de pruebas ("Estilos" en el playground). Cada
 * preset enseña una pieza del lenguaje de `LayerStyle` sobre los datos
 * sintéticos de `styleTestbedData.ts`, y sirve de punto de partida para editar
 * el JSON en vivo. Los colores salen de los tokens (`var(--gb-*)`) para que
 * cambien con el tema.
 */
/** Grupo del catálogo, por lo que enseña el preset. */
export type StylePresetGroup =
  | 'basics'
  | 'data'
  | 'lines'
  | 'polygons'
  | 'markers'
  | 'labels'
  | 'states'
  | 'clusters'
  | 'heatmap'
  | 'raster'
  | 'particles'
  | 'crests'
  | 'symbols'
  | 'clouds'
  | 'precipitation'
  | 'time'
  | 'frames'
  | 'animations'
  | 'rules'
  | 'helpers'
  | 'performance'

/** Título de cada grupo, en el orden en que salen en el catálogo. */
export const STYLE_PRESET_GROUPS: Record<StylePresetGroup, LocalizedText> = {
  basics: { es: 'Básicos', en: 'Basics' },
  data: { es: 'Según los datos', en: 'By data' },
  lines: { es: 'Líneas', en: 'Lines' },
  polygons: { es: 'Polígonos', en: 'Polygons' },
  markers: { es: 'Marcadores e iconos', en: 'Markers and icons' },
  labels: { es: 'Etiquetas', en: 'Labels' },
  states: { es: 'Estados', en: 'States' },
  clusters: { es: 'Grupos de puntos', en: 'Point clusters' },
  heatmap: { es: 'Mapa de calor', en: 'Heatmap' },
  raster: { es: 'Ráster', en: 'Raster' },
  particles: { es: 'Campos de vectores', en: 'Vector fields' },
  crests: { es: 'Oleaje', en: 'Swell' },
  symbols: { es: 'Flechas, barbas y líneas de corriente', en: 'Arrows, barbs and streamlines' },
  clouds: { es: 'Nubes y calima', en: 'Clouds and dust haze' },
  precipitation: { es: 'Lluvia y nieve', en: 'Rain and snow' },
  time: { es: 'Campos en el tiempo', en: 'Fields over time' },
  frames: { es: 'Fotogramas', en: 'Frames' },
  animations: { es: 'Animaciones', en: 'Animations' },
  rules: { es: 'Reglas y filtros', en: 'Rules and filters' },
  helpers: { es: 'Ayudantes', en: 'Helpers' },
  performance: { es: 'Rendimiento', en: 'Performance' },
}

export interface StylePreset {
  id: string
  name: LocalizedText
  group: StylePresetGroup
  /** Qué enseña el preset y qué mirar en el mapa. */
  description: LocalizedText
  dataset: TestbedDataset
  style: LayerStyle
  /**
   * Si el estilo sale de un ayudante (`choropleth`, `styleByCategory`...), su
   * nombre y la llamada, para enseñarla en el código mientras no se edite el JSON.
   */
  helper?: { name: string; call: string }
  /**
   * Inclinación 3D con la que se abre el mapa, para los estilos que solo se ven
   * en perspectiva (la extrusión). Solo MapLibre: Leaflet es 2D.
   * @default 0
   */
  pitch?: number
}

/** Icono de cada tipo de estación, en trazados de `@mdi/js`. */
const STATION_ICONS = {
  property: 'kind',
  match: { aforo: mdiGauge, pluviometro: mdiWeatherPouring, embalse: mdiWaves },
  default: mdiMapMarker,
  legend: {
    title: 'Tipo',
    labels: { aforo: 'Aforo', pluviometro: 'Pluviómetro', embalse: 'Embalse' },
  },
}

/** Color de cada tipo de estación, con la paleta categórica. */
const KIND_COLORS = {
  property: 'kind',
  match: {
    aforo: 'var(--gb-data-cat-1)',
    pluviometro: 'var(--gb-data-cat-3)',
    embalse: 'var(--gb-data-cat-5)',
  },
  default: '#888888',
  legend: { title: 'Tipo' },
}

export const STYLE_PRESETS: StylePreset[] = [
  {
    id: 'defaults',
    group: 'basics',
    name: { es: 'Valores por defecto', en: 'Default values' },
    description: {
      es: 'Un estilo vacío: color primario del tema, puntos de 5 px, líneas de 2 px y relleno al 35 %. Cambia el tema para ver que el color lo sigue.',
      en: "An empty style: the theme's primary color, 5 px points, 2 px lines and a 35% fill. Switch the theme to see the color follow it.",
    },
    dataset: 'mixed',
    style: {},
  },
  {
    id: 'fixed',
    group: 'basics',
    name: { es: 'Valores fijos', en: 'Fixed values' },
    description: {
      es: 'Un color común a todas las geometrías y ajustes propios de cada una: radio y borde de los puntos, grosor de las líneas, relleno de los polígonos.',
      en: 'One color shared by every geometry, plus settings of its own for each: point radius and outline, line width, polygon fill.',
    },
    dataset: 'mixed',
    style: {
      color: 'var(--gb-data-cat-2)',
      point: { radius: 7, stroke: { color: '#ffffff', width: 1.5 } },
      line: { width: 3 },
      polygon: { fillOpacity: 0.2, stroke: { width: 1, dash: [4, 2] } },
    },
  },
  {
    id: 'categories',
    group: 'data',
    name: { es: 'Categorías (match)', en: 'Categories (match)' },
    description: {
      es: 'El color de cada estación según su tipo (`kind`), con la paleta categórica del tema; lo que no casa con ninguna categoría usa `default`.',
      en: "Each station colored by its type (`kind`), with the theme's categorical palette; anything that matches no category uses `default`.",
    },
    dataset: 'stations',
    style: {
      point: {
        radius: 7,
        color: {
          property: 'kind',
          match: {
            aforo: 'var(--gb-data-cat-1)',
            pluviometro: 'var(--gb-data-cat-3)',
            embalse: 'var(--gb-data-cat-5)',
          },
          default: '#888888',
          legend: {
            title: 'Tipo',
            labels: { aforo: 'Aforo', pluviometro: 'Pluviómetro', embalse: 'Embalse' },
          },
        },
        stroke: { color: '#ffffff', width: 1 },
      },
    },
  },
  {
    id: 'alert-rules',
    group: 'rules',
    name: { es: 'Niveles de aviso (reglas)', en: 'Alert levels (rules)' },
    description: {
      es: 'Una regla por nivel de aviso, con su etiqueta y los colores `--gb-alert-*`. Cada elemento usa la primera regla que cumple; el resto cae al estilo base.',
      en: 'One rule per alert level, with its label and the `--gb-alert-*` colors. Each feature uses the first rule it matches; the rest fall back to the base style.',
    },
    dataset: 'stations',
    style: {
      point: { radius: 6, color: 'var(--gb-alert-normal)', stroke: { color: '#ffffff', width: 1 } },
      rules: [
        {
          label: 'Rojo',
          filter: ['==', 'alert', 'rojo'],
          style: { point: { radius: 10, color: 'var(--gb-alert-rojo)' } },
        },
        {
          label: 'Naranja',
          filter: ['==', 'alert', 'naranja'],
          style: { point: { radius: 8, color: 'var(--gb-alert-naranja)' } },
        },
        {
          label: 'Amarillo',
          filter: ['==', 'alert', 'amarillo'],
          style: { point: { radius: 7, color: 'var(--gb-alert-amarillo)' } },
        },
      ],
    },
  },
  {
    id: 'graduated',
    group: 'data',
    name: { es: 'Símbolos graduados (interpolate)', en: 'Graduated symbols (interpolate)' },
    description: {
      es: 'El radio crece con el caudal (`flow`) de forma continua. Los pluviómetros no tienen caudal: usan el primer tramo y un color aparte por regla `!has`.',
      en: 'The radius grows continuously with the discharge (`flow`). Rain gauges have no discharge: they use the first step and a separate color through a `!has` rule.',
    },
    dataset: 'stations',
    style: {
      point: {
        color: 'var(--gb-data-seq-500)',
        opacity: 0.85,
        radius: {
          property: 'flow',
          interpolate: [
            [0, 4],
            [100, 8],
            [1000, 18],
          ],
          legend: { title: 'Caudal', unit: 'm³/s' },
        },
        stroke: { color: '#ffffff', width: 1 },
      },
      rules: [
        {
          label: 'Sin caudal',
          filter: ['!has', 'flow'],
          style: { point: { color: '#9ca3af', radius: 4 } },
        },
      ],
    },
  },
  {
    id: 'rivers',
    group: 'data',
    name: { es: 'Red fluvial (steps + interpolate)', en: 'River network (steps + interpolate)' },
    description: {
      es: 'El grosor sale del orden de Strahler por tramos (`steps`) y el color se interpola con el caudal: el eje principal, ancho y oscuro.',
      en: 'The width comes from the Strahler order in steps (`steps`) and the color is interpolated with the discharge: the main channel is wide and dark.',
    },
    dataset: 'rivers',
    style: {
      line: {
        width: {
          property: 'order',
          steps: [
            [2, 2],
            [3, 3.5],
            [4, 6],
          ],
          default: 1,
          legend: { title: 'Orden de Strahler' },
        },
        color: {
          property: 'flow',
          interpolate: [
            [0, 'var(--gb-data-seq-200)'],
            [50, 'var(--gb-data-seq-400)'],
            [600, 'var(--gb-data-seq-700)'],
          ],
          legend: { title: 'Caudal', unit: 'm³/s' },
        },
      },
    },
  },
  {
    id: 'choropleth',
    group: 'data',
    name: { es: 'Coropletas (steps)', en: 'Choropleth (steps)' },
    description: {
      es: 'Precipitación acumulada por subcuenca en cinco clases de la rampa secuencial. Los tokens `seq` se invierten en oscuro: más lluvia, más contraste con el fondo.',
      en: 'Accumulated precipitation per sub-basin in five classes of the sequential ramp. The `seq` tokens flip in dark mode: more rain, more contrast with the background.',
    },
    dataset: 'basins',
    style: {
      polygon: {
        fill: {
          property: 'precipitation',
          steps: [
            [10, 'var(--gb-data-seq-250)'],
            [30, 'var(--gb-data-seq-400)'],
            [60, 'var(--gb-data-seq-550)'],
            [100, 'var(--gb-data-seq-700)'],
          ],
          default: 'var(--gb-data-seq-100)',
          legend: { title: 'Precipitación', unit: 'mm' },
        },
        fillOpacity: 0.7,
        stroke: { color: 'var(--gb-color-surface, #ffffff)', width: 1 },
      },
    },
  },
  {
    id: 'zoom',
    group: 'basics',
    name: { es: 'Según el zoom', en: 'By zoom' },
    description: {
      es: 'Radio de los puntos y grosor de las líneas que crecen con el zoom. Acerca y aleja el mapa para verlo; los dos motores interpolan igual.',
      en: 'Point radius and line width that grow with the zoom. Zoom the map in and out to see it; both engines interpolate the same way.',
    },
    dataset: 'mixed',
    style: {
      color: 'var(--gb-data-cat-1)',
      point: {
        radius: {
          zoom: [
            [6, 2],
            [9, 6],
            [12, 12],
          ],
        },
      },
      line: {
        width: {
          zoom: [
            [6, 1],
            [9, 3],
            [12, 8],
          ],
        },
      },
      polygon: {
        fillOpacity: {
          zoom: [
            [6, 0.5],
            [10, 0.1],
          ],
        },
      },
    },
  },
  {
    id: 'filters',
    group: 'rules',
    name: { es: 'Filtros compuestos', en: 'Compound filters' },
    description: {
      es: 'Reglas con `all`, `in` y comparaciones: aforos con caudal alto en rojo discontinuo, embalses o pluviómetros en aviso en naranja.',
      en: 'Rules with `all`, `in` and comparisons: gauging stations with high discharge in dashed red, reservoirs or rain gauges on alert in orange.',
    },
    dataset: 'mixed',
    style: {
      color: '#9ca3af',
      polygon: { fillOpacity: 0.08 },
      rules: [
        {
          label: 'Aforo con caudal > 300',
          filter: ['all', ['==', 'kind', 'aforo'], ['>', 'flow', 300]],
          style: { point: { radius: 9, color: 'var(--gb-alert-rojo-strong)' } },
        },
        {
          label: 'Otras estaciones en aviso',
          filter: [
            'all',
            ['in', 'kind', ['embalse', 'pluviometro']],
            ['in', 'alert', ['amarillo', 'rojo']],
          ],
          style: { point: { radius: 7, color: 'var(--gb-alert-naranja-strong)' } },
        },
        {
          label: 'Ríos principales',
          filter: ['>=', 'order', 3],
          style: { line: { width: 4, color: 'var(--gb-data-cat-1)', dash: [3, 1.5] } },
        },
      ],
    },
  },
  {
    id: 'helper-jenks',
    group: 'helpers',
    name: { es: 'Ayudante: choropleth (Jenks)', en: 'Helper: choropleth (Jenks)' },
    description: {
      es: '`choropleth` calcula las clases a partir de los datos (cuantiles, intervalos iguales o cortes naturales de Jenks) y les da la rampa secuencial del tema. La leyenda sale del mismo estilo.',
      en: "`choropleth` computes the classes from the data (quantiles, equal intervals or Jenks natural breaks) and gives them the theme's sequential ramp. The legend comes from the same style.",
    },
    dataset: 'basins',
    style: choropleth('precipitation', {
      data: TESTBED_DATA.basins,
      classes: 4,
      method: 'jenks',
      legend: { title: 'Precipitación', unit: 'mm' },
    }),
    helper: {
      name: 'choropleth',
      call: [
        "choropleth('precipitation', {",
        '    data: basins,',
        '    classes: 4,',
        "    method: 'jenks',",
        "    legend: { title: 'Precipitación', unit: 'mm' },",
        '  })',
      ].join('\n'),
    },
  },
  {
    id: 'helper-category',
    group: 'helpers',
    name: { es: 'Ayudante: styleByCategory', en: 'Helper: styleByCategory' },
    description: {
      es: '`styleByCategory` da a cada categoría el siguiente color de la paleta categórica, en orden y sin ciclar: a partir de la 9.ª van a «Otros».',
      en: '`styleByCategory` gives each category the next color of the categorical palette, in order and without cycling: from the 9th on they go to “Otros”.',
    },
    dataset: 'stations',
    style: styleByCategory('kind', ['aforo', 'pluviometro', 'embalse'], {
      legend: { title: 'Tipo', labels: { pluviometro: 'Pluviómetro' } },
    }),
    helper: {
      name: 'styleByCategory',
      call: [
        "styleByCategory('kind', ['aforo', 'pluviometro', 'embalse'], {",
        "    legend: { title: 'Tipo', labels: { pluviometro: 'Pluviómetro' } },",
        '  })',
      ].join('\n'),
    },
  },
  {
    id: 'helper-proportional',
    group: 'helpers',
    name: { es: 'Ayudante: proportionalSymbols', en: 'Helper: proportionalSymbols' },
    description: {
      es: '`proportionalSymbols` hace el área del círculo (no su radio) proporcional al caudal, que es como se comparan bien las cantidades. La leyenda enseña tres tamaños con valores redondos.',
      en: "`proportionalSymbols` makes the circle's area (not its radius) proportional to the discharge, which is how quantities compare well. The legend shows three sizes with round values.",
    },
    dataset: 'stations',
    style: proportionalSymbols('flow', {
      data: TESTBED_DATA.stations,
      maxRadius: 22,
      color: 'var(--gb-data-cat-1)',
      legend: { title: 'Caudal', unit: 'm³/s' },
    }),
    helper: {
      name: 'proportionalSymbols',
      call: [
        "proportionalSymbols('flow', {",
        '    data: stations,',
        '    maxRadius: 22,',
        "    color: 'var(--gb-data-cat-1)',",
        "    legend: { title: 'Caudal', unit: 'm³/s' },",
        '  })',
      ].join('\n'),
    },
  },
  {
    id: 'markers-alert',
    group: 'markers',
    name: { es: 'Pins por aviso e icono por tipo', en: 'Pins by alert and icon by type' },
    description: {
      es: 'El color del pin dice el nivel de aviso y el icono, el tipo de estación (trazados de @mdi/js). Los colores de aviso van siempre con icono o texto, y el icono usa el token `-text` de cada nivel para contrastar con su relleno. La leyenda explica los dos canales por separado. Haz clic en un pin para verlo seleccionado.',
      en: "The pin's color gives the alert level and the icon gives the station type (paths from @mdi/js). Alert colors always come with an icon or text, and the icon uses each level's `-text` token to contrast with its fill. The legend explains the two channels separately. Click a pin to see it selected.",
    },
    dataset: 'stations',
    style: {
      point: {
        type: 'marker',
        shape: 'pin',
        size: 30,
        color: {
          property: 'alert',
          match: {
            normal: 'var(--gb-alert-normal)',
            amarillo: 'var(--gb-alert-amarillo)',
            naranja: 'var(--gb-alert-naranja)',
            rojo: 'var(--gb-alert-rojo)',
          },
          default: 'var(--gb-data-cat-1)',
          legend: {
            title: 'Nivel de aviso',
            labels: { normal: 'Normal', amarillo: 'Amarillo', naranja: 'Naranja', rojo: 'Rojo' },
          },
        },
        iconColor: {
          property: 'alert',
          match: {
            normal: 'var(--gb-alert-normal-text)',
            amarillo: 'var(--gb-alert-amarillo-text)',
            naranja: 'var(--gb-alert-naranja-text)',
            rojo: 'var(--gb-alert-rojo-text)',
          },
          default: '#ffffff',
        },
        icon: STATION_ICONS,
      },
    },
  },
  {
    id: 'markers-shapes',
    group: 'markers',
    name: { es: 'Formas por regla', en: 'Shapes by rule' },
    description: {
      es: 'Una forma por tipo de estación con reglas: círculo para los aforos, cuadrado para los pluviómetros y rombo para los embalses, cada una con su color y su icono. Cada regla es una fila de la leyenda.',
      en: 'One shape per station type through rules: a circle for gauging stations, a square for rain gauges and a diamond for reservoirs, each with its own color and icon. Each rule is a row of the legend.',
    },
    dataset: 'stations',
    style: {
      point: { type: 'marker', shape: 'circle', size: 26, icon: mdiGauge },
      color: 'var(--gb-data-cat-1)',
      rules: [
        {
          label: 'Pluviómetros',
          filter: ['==', 'kind', 'pluviometro'],
          style: {
            color: 'var(--gb-data-cat-3)',
            point: { shape: 'square', icon: mdiWeatherPouring },
          },
        },
        {
          label: 'Embalses',
          filter: ['==', 'kind', 'embalse'],
          style: { color: 'var(--gb-data-cat-5)', point: { shape: 'diamond', icon: mdiWaves } },
        },
      ],
    },
  },
  {
    id: 'icons-wind',
    group: 'markers',
    name: { es: 'Iconos girados (viento)', en: 'Rotated icons (wind)' },
    description: {
      es: 'Solo el icono, sin forma de fondo, girado según la dirección del viento de cada estación (`wind`, en grados desde el norte). El borde blanco hace de contorno para que se lea sobre cualquier mapa base. El tamaño crece con el zoom.',
      en: "Just the icon, with no background shape, rotated by each station's wind direction (`wind`, in degrees from north). The white outline acts as a halo so it reads on any basemap. The size grows with the zoom.",
    },
    dataset: 'stations',
    style: {
      point: {
        type: 'icon',
        icon: mdiNavigation,
        color: 'var(--gb-data-cat-2)',
        stroke: { color: '#ffffff', width: 1.5 },
        rotation: {
          property: 'wind',
          interpolate: [
            [0, 0],
            [360, 360],
          ],
        },
        size: {
          zoom: [
            [6, 16],
            [12, 34],
          ],
        },
      },
    },
  },
  {
    id: 'icon-names',
    group: 'markers',
    name: { es: 'Iconos por nombre', en: 'Icons by name' },
    description: {
      es: 'Los mismos iconos por tipo, pero con nombres (`mdi:gauge`...) en vez de trazados: los traduce el resolvedor que el proyecto registra con `provideIcons`. Así el estilo es un JSON corto que puede venir de un backend. Un nombre que no dé un trazado se queda sin icono y avisa en consola.',
      en: 'The same icons by type, but with names (`mdi:gauge`...) instead of paths: the resolver the project registers with `provideIcons` translates them. That way the style is a short JSON that can come from a backend. A name that yields no path is left without an icon and warns in the console.',
    },
    dataset: 'stations',
    style: {
      point: {
        type: 'marker',
        shape: 'circle',
        size: 26,
        color: KIND_COLORS,
        icon: {
          property: 'kind',
          match: { aforo: 'mdi:gauge', pluviometro: 'mdi:weather-pouring', embalse: 'mdi:waves' },
          default: 'mdi:map-marker',
        },
      },
    },
  },
  {
    id: 'labels-stations',
    group: 'labels',
    name: { es: 'Nombres de estaciones', en: 'Station names' },
    description: {
      es: 'Cada estación con su nombre debajo, separado lo que mide el círculo. Las que chocan se ocultan: acerca el zoom para ver más. Las de aviso rojo, en negrita y con el color del aviso.',
      en: 'Each station with its name below, as far away as the circle is wide. Labels that collide are hidden: zoom in to see more. Those on red alert are bold and in the alert color.',
    },
    dataset: 'stations',
    style: {
      point: { radius: 6, stroke: { color: '#ffffff', width: 1.5 } },
      label: { text: '{name}' },
      rules: [
        {
          label: 'Aviso rojo',
          filter: ['==', 'alert', 'rojo'],
          style: {
            color: 'var(--gb-alert-rojo)',
            label: { bold: true, color: 'var(--gb-alert-rojo-strong)' },
          },
        },
      ],
    },
  },
  {
    id: 'labels-values',
    group: 'labels',
    name: { es: 'Valores con unidad', en: 'Values with units' },
    description: {
      es: 'Pines con el caudal a la derecha, con los números en el formato del idioma activo. Solo desde el zoom 8. Los pluviómetros no tienen caudal: su texto queda vacío y no llevan etiqueta. La regla que añade la unidad solo cambia la etiqueta, así que no sale en la leyenda.',
      en: "Pins with the discharge on the right, with numbers in the active language's format. Only from zoom 8. Rain gauges have no discharge: their text is empty and they get no label. The rule that adds the unit only changes the label, so it does not appear in the legend.",
    },
    dataset: 'stations',
    style: {
      point: { type: 'marker', color: KIND_COLORS, icon: STATION_ICONS },
      label: { text: '{flow}', position: 'right', size: 13, bold: true, decimals: 1, minZoom: 8 },
      rules: [
        {
          label: 'Con caudal',
          filter: ['has', 'flow'],
          style: { label: { text: '{flow} m³/s' } },
        },
      ],
    },
  },
  {
    id: 'labels-rivers',
    group: 'labels',
    name: { es: 'Ríos', en: 'Rivers' },
    description: {
      es: 'El nombre de cada río en el centro de su cauce, girado con él y siempre legible (nunca boca abajo). El tamaño crece con el zoom.',
      en: "Each river's name at the middle of its course, rotated with it and always readable (never upside down). The size grows with the zoom.",
    },
    dataset: 'rivers',
    style: {
      line: { color: 'var(--gb-data-seq-500)', width: 3 },
      label: {
        text: '{name}',
        color: 'var(--gb-data-seq-700)',
        size: {
          zoom: [
            [7, 11],
            [11, 16],
          ],
        },
      },
    },
  },
  {
    id: 'labels-basins',
    group: 'labels',
    name: { es: 'Subcuencas', en: 'Sub-basins' },
    description: {
      es: 'Coropletas con el nombre y la precipitación en el polo de inaccesibilidad de cada polígono (el punto interior más alejado del borde). Contorno blanco o del color de superficie del tema.',
      en: "A choropleth with the name and the precipitation at each polygon's pole of inaccessibility (the interior point farthest from the edge). White halo, or the theme's surface color.",
    },
    dataset: 'basins',
    style: {
      polygon: {
        fill: {
          property: 'precipitation',
          steps: [
            [30, 'var(--gb-data-seq-300)'],
            [60, 'var(--gb-data-seq-500)'],
          ],
          default: 'var(--gb-data-seq-100)',
          legend: { title: 'Precipitación', unit: 'mm' },
        },
        fillOpacity: 0.6,
      },
      label: { text: '{name} · {precipitation} mm', size: 12, halo: { width: 2 } },
    },
  },
  {
    id: 'states-default',
    group: 'states',
    name: { es: 'Señalado y seleccionado', en: 'Hovered and selected' },
    description: {
      es: 'Sin `states`, el elemento bajo el puntero crece un poco y se perfila en blanco, y el seleccionado crece más y brilla con su color. Pasa el puntero por los ríos y haz clic en uno. El texto junto al puntero es el `tooltip` del estilo.',
      en: "Without `states`, the feature under the pointer grows a little and gets a white outline, and the selected one grows more and glows in its own color. Hover over the rivers and click one. The text next to the pointer is the style's `tooltip`.",
    },
    dataset: 'rivers',
    style: {
      line: { color: 'var(--gb-data-seq-500)', width: 3 },
      tooltip: '{name}',
    },
  },
  {
    id: 'states-custom',
    group: 'states',
    name: { es: 'Estados a medida', en: 'Custom states' },
    description: {
      es: 'El señalado se tiñe del color primario del tema y brilla; el seleccionado, con un borde más grueso. Cada campo de un estado se mezcla sobre los valores por defecto.',
      en: "The hovered feature takes the theme's primary color and glows; the selected one gets a thicker outline. Each field of a state is merged over the default values.",
    },
    dataset: 'stations',
    style: {
      point: { color: KIND_COLORS, radius: 6 },
      states: {
        hover: { color: 'var(--gb-color-primary)', glow: true, grow: 2 },
        selected: { strokeWidth: 3, grow: 3 },
      },
      tooltip: '{name} ({kind})',
    },
  },
  {
    id: 'states-dimmed',
    group: 'states',
    name: { es: 'Atenuar el resto', en: 'Dim the rest' },
    description: {
      es: 'Con `dimmed: true`, al seleccionar una subcuenca las demás (y sus etiquetas) se atenúan para que destaque. Haz clic fuera para quitar la selección.',
      en: 'With `dimmed: true`, selecting a sub-basin dims the others (and their labels) so it stands out. Click outside to clear the selection.',
    },
    dataset: 'basins',
    style: {
      polygon: {
        fill: {
          property: 'precipitation',
          steps: [
            [30, 'var(--gb-data-seq-300)'],
            [60, 'var(--gb-data-seq-500)'],
          ],
          default: 'var(--gb-data-seq-100)',
          legend: { title: 'Precipitación', unit: 'mm' },
        },
        fillOpacity: 0.6,
      },
      label: { text: '{name}', size: 12 },
      states: { dimmed: true },
      tooltip: '{name} · {precipitation} mm',
    },
  },
  {
    id: 'states-markers',
    group: 'states',
    name: { es: 'Marcadores', en: 'Markers' },
    description: {
      es: 'Los marcadores también tienen sus estados: crecen al pasar el puntero y al seleccionarlos, y los demás se atenúan. En MapLibre cada estado es una imagen propia.',
      en: 'Markers have their states too: they grow on hover and when selected, and the others are dimmed. In MapLibre each state is an image of its own.',
    },
    dataset: 'stations',
    style: {
      point: { type: 'marker', shape: 'pin', size: 28, color: KIND_COLORS, icon: STATION_ICONS },
      states: { dimmed: { opacity: 0.25 } },
      tooltip: '{name}',
    },
  },
  {
    id: 'cluster-basic',
    group: 'clusters',
    name: { es: 'Agrupar puntos', en: 'Cluster points' },
    description: {
      es: 'Con `cluster: true`, los puntos cercanos se juntan en un círculo con su número, que crece con los puntos que tiene. Un clic en un grupo acerca el mapa hasta que se separa; desde el zoom 14 ya no se agrupan.',
      en: 'With `cluster: true`, nearby points merge into a circle with their count, which grows with the number of points it holds. Clicking a cluster zooms the map in until it splits; from zoom 14 they are no longer clustered.',
    },
    dataset: 'stress',
    style: {
      point: { radius: 4, color: KIND_COLORS },
      cluster: true,
    },
  },
  {
    id: 'cluster-worst-alert',
    group: 'clusters',
    name: { es: 'Color por el peor aviso', en: 'Color by the worst alert' },
    description: {
      es: 'Cada grupo calcula con `aggregate` el máximo de `alertLevel` de sus estaciones y se pinta con el color de ese aviso: de un vistazo se ve dónde hay alguna en rojo. El número del centro sigue siendo el de estaciones.',
      en: "Each cluster computes with `aggregate` the maximum `alertLevel` of its stations and is drawn in that alert's color: at a glance you see where any is red. The number in the middle is still the station count.",
    },
    dataset: 'stations',
    style: {
      point: {
        radius: 4,
        color: {
          property: 'alert',
          match: {
            amarillo: 'var(--gb-alert-amarillo)',
            naranja: 'var(--gb-alert-naranja)',
            rojo: 'var(--gb-alert-rojo)',
          },
          default: 'var(--gb-alert-normal)',
          legend: { title: 'Aviso' },
        },
      },
      cluster: {
        radius: 80,
        aggregate: { worstAlert: ['max', 'alertLevel'] },
        color: {
          property: 'worstAlert',
          steps: [
            [1, 'var(--gb-alert-amarillo-strong)'],
            [2, 'var(--gb-alert-naranja-strong)'],
            [3, 'var(--gb-alert-rojo-strong)'],
          ],
          default: 'var(--gb-alert-normal-strong)',
          legend: { title: 'Peor aviso del grupo' },
        },
      },
    },
  },
  {
    id: 'cluster-donut',
    group: 'clusters',
    name: { es: 'Anillo por tipo', en: 'Ring by type' },
    description: {
      es: 'Con `donut`, cada grupo lleva un anillo con cuántas estaciones hay de cada tipo, como una tarta. Como usa los mismos colores que los puntos, la leyenda no repite las categorías. En MapLibre cada anillo distinto es una imagen que se dibuja la primera vez que hace falta.',
      en: 'With `donut`, each cluster gets a ring showing how many stations of each type it holds, like a pie chart. Since it uses the same colors as the points, the legend does not repeat the categories. In MapLibre each distinct ring is an image drawn the first time it is needed.',
    },
    dataset: 'stations',
    style: {
      point: { radius: 6, color: KIND_COLORS },
      cluster: {
        radius: 60,
        color: 'var(--gb-color-surface)',
        count: { color: 'var(--gb-color-text)' },
        donut: {
          property: 'kind',
          colors: KIND_COLORS.match,
          width: 6,
        },
      },
    },
  },
  {
    id: 'cluster-flow',
    group: 'clusters',
    name: { es: 'Tamaño por caudal total', en: 'Size by total flow' },
    description: {
      es: 'El tamaño del grupo sale de la suma del caudal de sus puntos (`aggregate` con `sum`), no del número de puntos. Los puntos sin caudal no suman.',
      en: "The cluster's size comes from the sum of its points' discharge (`aggregate` with `sum`), not from the number of points. Points without discharge add nothing.",
    },
    dataset: 'stress',
    style: {
      point: { radius: 3, color: 'var(--gb-data-seq-500)' },
      cluster: {
        aggregate: { totalFlow: ['sum', 'flow'] },
        size: {
          property: 'totalFlow',
          interpolate: [
            [10_000, 12],
            [300_000, 30],
          ],
        },
        color: 'var(--gb-data-seq-600)',
        count: false,
      },
    },
  },
  {
    id: 'lines-casing',
    group: 'lines',
    name: { es: 'Borde', en: 'Casing' },
    description: {
      es: 'Con `casing`, cada río lleva debajo otra línea más ancha del color de la superficie: se lee sobre cualquier fondo, también donde se cruza con otro. El borde crece con la línea al señalarla o seleccionarla.',
      en: 'With `casing`, each river has a wider line in the surface color underneath: it reads on any background, also where it crosses another. The casing grows with the line when it is hovered or selected.',
    },
    dataset: 'rivers',
    style: {
      line: {
        color: 'var(--gb-data-cat-1)',
        width: {
          property: 'order',
          steps: [
            [2, 3],
            [4, 6],
          ],
          default: 2,
          legend: { title: 'Orden de Strahler' },
        },
        casing: { color: 'var(--gb-color-surface)', width: 2 },
      },
    },
  },
  {
    id: 'lines-arrows',
    group: 'lines',
    name: { es: 'Sentido de la corriente', en: 'Flow direction' },
    description: {
      es: 'Con `arrows`, flechas cada 70 px en el sentido en que está dibujada cada línea (del primer vértice al último), más grandes cuanto más caudal. Al acercar el mapa siguen a la misma distancia en pantalla.',
      en: 'With `arrows`, an arrow every 70 px in the direction each line is drawn (from the first vertex to the last), larger the more discharge. Zooming the map in keeps them at the same distance on screen.',
    },
    dataset: 'rivers',
    style: {
      line: {
        color: 'var(--gb-data-seq-500)',
        width: 2,
        arrows: {
          spacing: 70,
          size: {
            property: 'flow',
            interpolate: [
              [0, 10],
              [200, 18],
            ],
          },
        },
      },
    },
  },
  {
    id: 'lines-gradient',
    group: 'lines',
    name: { es: 'Degradado a lo largo', en: 'Gradient along the line' },
    description: {
      es: 'Con `gradient`, el color cambia a lo largo de cada línea, del principio (`0`) al final (`1`). En MapLibre lo pinta `line-gradient`; en Leaflet, trozos de cada color. En capas MVT no se puede: la línea usa su `color`.',
      en: 'With `gradient`, the color changes along each line, from the start (`0`) to the end (`1`). MapLibre draws it with `line-gradient`; Leaflet, with pieces of each color. It is not possible in MVT layers: the line uses its `color`.',
    },
    dataset: 'rivers',
    style: {
      line: {
        width: 5,
        gradient: [
          [0, 'var(--gb-data-seq-200)'],
          [1, 'var(--gb-data-seq-700)'],
        ],
      },
    },
  },
  {
    id: 'lines-combined',
    group: 'lines',
    name: { es: 'Borde, degradado y flechas', en: 'Casing, gradient and arrows' },
    description: {
      es: 'Las tres piezas juntas: el degradado divergente del tema, un borde del color del texto debajo y flechas del color de la superficie encima, que marcan el sentido sin tapar el color. Cambia de tema: todo se invierte.',
      en: "The three pieces together: the theme's diverging gradient, a casing in the text color underneath and arrows in the surface color on top, which show the direction without hiding the color. Switch the theme: everything flips.",
    },
    dataset: 'rivers',
    style: {
      line: {
        width: 6,
        gradient: [
          [0, 'var(--gb-data-div-cool-3)'],
          [0.5, 'var(--gb-data-div-mid)'],
          [1, 'var(--gb-data-div-warm-3)'],
        ],
        casing: { color: 'var(--gb-color-text)', width: 1.5 },
        arrows: { color: 'var(--gb-color-surface)', size: 10, spacing: 50 },
      },
    },
  },
  {
    id: 'polygons-pattern',
    group: 'polygons',
    name: { es: 'Trama fija', en: 'Fixed pattern' },
    description: {
      es: 'Con `pattern`, cada subcuenca lleva encima una trama de rayas diagonales del color del texto sobre su relleno: la zona se distingue sin depender solo del color, también al imprimir en blanco y negro. Al señalarla o seleccionarla cambia el fondo, no la trama.',
      en: 'With `pattern`, each sub-basin gets diagonal stripes in the text color over its fill: the area stands out without relying on color alone, also when printed in black and white. Hovering or selecting it changes the background, not the pattern.',
    },
    dataset: 'basins',
    style: {
      polygon: {
        fill: 'var(--gb-data-cat-1)',
        fillOpacity: 0.35,
        stroke: { color: 'var(--gb-data-cat-1)', width: 1.5 },
        pattern: { kind: 'diagonal', color: 'var(--gb-color-text)' },
      },
    },
  },
  {
    id: 'polygons-pattern-steps',
    group: 'polygons',
    name: { es: 'Trama según los datos', en: 'Pattern by data' },
    description: {
      es: 'La trama sale de `precipitation` por tramos: nada por debajo de 30 mm, puntos hasta 60 y cuadrícula a partir de ahí. Combinada con el relleno secuencial, la magnitud se lee por dos vías. La leyenda solo muestra la trama cuando es fija.',
      en: 'The pattern comes from `precipitation` in steps: nothing below 30 mm, dots up to 60 and a grid from there on. Combined with the sequential fill, the magnitude reads in two ways. The legend only shows the pattern when it is fixed.',
    },
    dataset: 'basins',
    style: {
      polygon: {
        fill: {
          property: 'precipitation',
          steps: [
            [30, 'var(--gb-data-seq-300)'],
            [60, 'var(--gb-data-seq-500)'],
          ],
          default: 'var(--gb-data-seq-100)',
        },
        fillOpacity: 0.6,
        stroke: { color: 'var(--gb-color-text)', width: 1 },
        pattern: {
          kind: {
            property: 'precipitation',
            steps: [
              [30, 'dots'],
              [60, 'grid'],
            ],
            default: 'none',
          },
          color: 'var(--gb-color-text)',
        },
      },
    },
  },
  {
    id: 'polygons-extrusion',
    group: 'polygons',
    name: { es: 'Extrusión 3D', en: '3D extrusion' },
    description: {
      es: 'Con `extrusion`, cada subcuenca se levanta en MapLibre con una altura proporcional a su precipitación (`height` en metros, aquí 100 m por mm) y el mapa se abre inclinado. En Leaflet, que es 2D, se queda plana con su relleno. Se puede señalar y seleccionar igual que el relleno.',
      en: 'With `extrusion`, each sub-basin rises in MapLibre to a height proportional to its precipitation (`height` in meters, here 100 m per mm) and the map opens tilted. In Leaflet, which is 2D, it stays flat with its fill. It can be hovered and selected just like the fill.',
    },
    dataset: 'basins',
    pitch: 50,
    style: {
      polygon: {
        fill: {
          property: 'precipitation',
          interpolate: [
            [0, 'var(--gb-data-seq-200)'],
            [120, 'var(--gb-data-seq-700)'],
          ],
        },
        fillOpacity: 0.8,
        stroke: { color: 'var(--gb-color-surface)', width: 1 },
        extrusion: {
          height: {
            property: 'precipitation',
            interpolate: [
              [0, 0],
              [120, 12000],
            ],
          },
        },
      },
    },
  },
  {
    id: 'heatmap-basic',
    group: 'heatmap',
    name: { es: 'Densidad de puntos', en: 'Point density' },
    description: {
      es: 'Con `heatmap`, cada estación es una mancha que se colorea según cuántas hay cerca, con la rampa secuencial del tema; donde se juntan, se suman. La leyenda muestra la densidad de baja a alta.',
      en: "With `heatmap`, each station is a blob colored by how many there are nearby, with the theme's sequential ramp; where they overlap, they add up. The legend shows the density from low to high.",
    },
    dataset: 'stations',
    style: { heatmap: { radius: 40 } },
  },
  {
    id: 'heatmap-weight',
    group: 'heatmap',
    name: { es: 'Peso por caudal', en: 'Weight by flow' },
    description: {
      es: 'Diez mil puntos, cada uno con un peso según su caudal (`weight`) y un radio que crece al acercarse (`radius` por zoom): destaca dónde hay más caudal, no dónde hay más estaciones. Con tantos puntos, pesos pequeños: si no, todo llega a la densidad máxima.',
      en: 'Ten thousand points, each weighted by its discharge (`weight`) and with a radius that grows as you zoom in (`radius` by zoom): it highlights where there is more discharge, not where there are more stations. With so many points, keep the weights small: otherwise everything reaches the maximum density.',
    },
    dataset: 'stress',
    style: {
      heatmap: {
        weight: {
          property: 'flow',
          interpolate: [
            [0, 0],
            [1000, 0.1],
          ],
        },
        radius: {
          zoom: [
            [6, 8],
            [12, 30],
          ],
        },
      },
    },
  },
  {
    id: 'heatmap-max-zoom',
    group: 'heatmap',
    name: { es: 'De calor a puntos', en: 'From heat to points' },
    description: {
      es: 'Con `maxZoom: 11`, hasta ese zoom se ve el mapa de calor y desde él, los puntos con el resto del estilo (y sus clics). Acerca el mapa para ver el cambio.',
      en: 'With `maxZoom: 11`, the heatmap shows up to that zoom and, from there on, the points with the rest of the style (and their clicks). Zoom in to see the switch.',
    },
    dataset: 'stress',
    style: {
      point: { radius: 4, color: KIND_COLORS },
      heatmap: {
        maxZoom: 11,
        weight: 0.03,
        radius: {
          zoom: [
            [6, 8],
            [11, 25],
          ],
        },
      },
    },
  },
  {
    id: 'heatmap-colors',
    group: 'heatmap',
    name: { es: 'Rampa propia', en: 'Custom ramp' },
    description: {
      es: 'Los colores de la densidad se eligen con `colors`, como pares `[densidad, color]` de 0 a 1. Aquí, de transparente a amarillo, naranja y rojo oscuro, con menos opacidad.',
      en: 'The density colors are chosen with `colors`, as `[density, color]` pairs from 0 to 1. Here, from transparent to yellow, orange and dark red, with less opacity.',
    },
    dataset: 'stress',
    style: {
      heatmap: {
        colors: [
          [0, 'rgba(255, 237, 160, 0)'],
          [0.2, '#ffeda0'],
          [0.5, '#feb24c'],
          [0.8, '#f03b20'],
          [1, '#800026'],
        ],
        weight: 0.03,
        opacity: 0.6,
        legend: { title: 'Concentración de estaciones' },
      },
    },
  },
  {
    id: 'stress',
    group: 'performance',
    name: { es: '10 000 puntos', en: '10,000 points' },
    description: {
      es: 'Diez mil estaciones con color por tipo y radio por caudal, para comparar cuánto tarda cada motor (el tiempo sale bajo el mapa). Leaflet las pinta en SVG, una a una; MapLibre, en WebGL.',
      en: 'Ten thousand stations colored by type and sized by discharge, to compare how long each engine takes (the time shows below the map). Leaflet draws them in SVG, one by one; MapLibre, in WebGL.',
    },
    dataset: 'stress',
    style: {
      point: {
        color: {
          property: 'kind',
          match: {
            aforo: 'var(--gb-data-cat-1)',
            pluviometro: 'var(--gb-data-cat-3)',
            embalse: 'var(--gb-data-cat-5)',
          },
          default: '#888888',
          legend: { title: 'Tipo' },
        },
        radius: {
          property: 'flow',
          steps: [
            [100, 4],
            [500, 6],
          ],
          default: 2,
          legend: { title: 'Caudal', unit: 'm³/s' },
        },
        opacity: 0.8,
      },
    },
  },
  {
    id: 'stress-markers',
    group: 'performance',
    name: { es: '10 000 marcadores', en: '10,000 markers' },
    description: {
      es: 'Los mismos diez mil puntos como marcadores con icono. Aquí se ve la diferencia: Leaflet crea un elemento HTML por marcador y tarda varios segundos (con tantos, mejor círculos o grupos de puntos); MapLibre dibuja una imagen por combinación de color e icono y la reutiliza.',
      en: 'The same ten thousand points as markers with icons. Here the difference shows: Leaflet creates one HTML element per marker and takes several seconds (with this many, circles or clusters are better); MapLibre draws one image per combination of color and icon and reuses it.',
    },
    dataset: 'stress',
    style: {
      point: { type: 'marker', shape: 'circle', size: 16, color: KIND_COLORS, icon: STATION_ICONS },
    },
  },
  {
    id: 'stress-labels',
    group: 'performance',
    name: { es: '10 000 etiquetas', en: '10,000 labels' },
    description: {
      es: 'Los diez mil puntos con su nombre. Solo se pintan las que caben sin chocar: en Leaflet, cada movimiento vuelve a decidir cuáles (en HTML); MapLibre las coloca en WebGL.',
      en: 'The ten thousand points with their names. Only the labels that fit without colliding are drawn: in Leaflet, each move decides again which ones (in HTML); MapLibre places them in WebGL.',
    },
    dataset: 'stress',
    style: {
      point: { radius: 3, color: KIND_COLORS },
      label: { text: '{name}', size: 11 },
    },
  },
  {
    id: 'animation-flow',
    group: 'animations',
    name: { es: 'Flujo a lo largo', en: 'Flow along the line' },
    description: {
      es: 'Con `flow`, trazos claros avanzan sobre cada río en el sentido en que está dibujado. Lo mueve el reloj del mapa: se para con la pestaña oculta, el mapa fuera de la vista, movimiento reducido o `animations="off"` en GBMap.',
      en: 'With `flow`, light dashes move along each river in the direction it is drawn. The map\'s clock drives it: it stops when the tab is hidden, the map is out of view, motion is reduced or GBMap has `animations="off"`.',
    },
    dataset: 'rivers',
    style: {
      line: { color: 'var(--gb-data-seq-500)', width: 5, flow: true },
    },
  },
  {
    id: 'animation-flow-speed',
    group: 'animations',
    name: { es: 'Flujo según el caudal', en: 'Flow by discharge' },
    description: {
      es: 'La velocidad del flujo sale de los datos: los ríos con más caudal corren más. Una rampa se reparte en 8 niveles, los mismos en MapLibre y en Leaflet.',
      en: 'The flow speed comes from the data: rivers with more discharge run faster. A ramp is split into 8 levels, the same in MapLibre and in Leaflet.',
    },
    dataset: 'rivers',
    style: {
      line: {
        color: 'var(--gb-data-seq-600)',
        width: {
          property: 'order',
          steps: [
            [3, 5],
            [4, 7],
          ],
          default: 3,
        },
        flow: {
          speed: {
            property: 'flow',
            interpolate: [
              [0, 0.3],
              [700, 2],
            ],
          },
          dash: [1, 2],
        },
      },
    },
  },
  {
    id: 'animation-pulse',
    group: 'animations',
    name: { es: 'Pulso en los avisos', en: 'Pulse on alerts' },
    description: {
      es: 'Con `pulse` en una regla, solo las estaciones en aviso rojo laten: un disco sale del punto, crece y se desvanece. Quieto (movimiento reducido, pausa o al exportar) queda un halo a medio crecer.',
      en: 'With `pulse` in a rule, only stations on red alert pulse: a disc comes out of the point, grows and fades. When static (reduced motion, paused or exporting) a half-grown halo remains.',
    },
    dataset: 'stations',
    style: {
      point: { radius: 6, color: 'var(--gb-color-text-muted)' },
      rules: [
        {
          label: 'Aviso rojo',
          filter: ['==', 'alert', 'rojo'],
          style: { point: { radius: 8, color: 'var(--gb-alert-rojo-strong)', pulse: true } },
        },
      ],
    },
  },
  {
    id: 'animation-waves',
    group: 'animations',
    name: { es: 'Oleaje', en: 'Swell' },
    description: {
      es: 'Con `waves`, ondas paralelas salen del borde de cada río hacia un lado (`side`, según el sentido en que está dibujado), se alejan y se desvanecen. Pensado para costas y avisos costeros; en Leaflet cada onda es la línea desplazada en píxeles.',
      en: "With `waves`, parallel ripples leave each river's edge towards one side (`side`, relative to the direction it is drawn), move away and fade. Meant for coastlines and coastal alerts; in Leaflet each ripple is the line offset in pixels.",
    },
    dataset: 'rivers',
    style: {
      line: {
        color: 'var(--gb-data-seq-600)',
        width: 3,
        waves: { count: 4, spacing: 5, side: 'left' },
      },
    },
  },
  {
    id: 'animation-waves-rule',
    group: 'animations',
    name: { es: 'Oleaje solo en el eje', en: 'Swell on the main channel only' },
    description: {
      es: 'Como cualquier efecto del simbolizador, una regla limita el oleaje: aquí solo el eje principal (orden 4) lleva ondas; el resto de ríos va sin animar.',
      en: 'Like any symbolizer effect, a rule limits the swell: here only the main channel (order 4) gets ripples; the other rivers are not animated.',
    },
    dataset: 'rivers',
    style: {
      line: { color: 'var(--gb-data-seq-300)', width: 2 },
      rules: [
        {
          label: 'Eje principal',
          filter: ['>=', 'order', 4],
          style: {
            line: {
              color: 'var(--gb-data-cat-2)',
              width: 4,
              waves: { color: 'var(--gb-data-cat-2)', period: 1.5 },
            },
          },
        },
      ],
    },
  },
  {
    id: 'animation-control',
    group: 'animations',
    name: { es: 'Control de la capa', en: 'Layer control' },
    description: {
      es: 'Con `animation`, la capa ajusta todos sus efectos a la vez: `speed` multiplica la velocidad y `paused: true` los deja en su versión quieta. Edita el JSON para probarlo.',
      en: 'With `animation`, the layer adjusts all its effects at once: `speed` multiplies the speed and `paused: true` leaves them in their static version. Edit the JSON to try it.',
    },
    dataset: 'stations',
    style: {
      point: { radius: 6, color: 'var(--gb-data-cat-1)', pulse: { radius: 18, period: 2 } },
      animation: { speed: 0.5, paused: false },
    },
  },
  {
    id: 'raster-greyscale',
    group: 'raster',
    name: { es: 'Imagen en grises', en: 'Grayscale image' },
    description: {
      es: '`raster.saturation: -1` quita el color a una capa de teselas, para que los datos de encima destaquen. Leaflet lo pinta con un filtro SVG cuya matriz reproduce el shader de MapLibre: compara los dos motores.',
      en: "`raster.saturation: -1` removes the color from a tile layer, so the data on top stands out. Leaflet draws it with an SVG filter whose matrix reproduces MapLibre's shader: compare the two engines.",
    },
    dataset: 'raster',
    style: { raster: { saturation: -1 } },
  },
  {
    id: 'raster-faded',
    group: 'raster',
    name: { es: 'Fondo apagado', en: 'Muted background' },
    description: {
      es: 'Más brillo, menos contraste y menos saturación: una imagen de fondo que acompaña sin competir con las capas temáticas. El brillo positivo sube el negro (`raster-brightness-min`); el negativo bajaría el blanco.',
      en: 'More brightness, less contrast and less saturation: a background image that accompanies without competing with the thematic layers. Positive brightness raises the black (`raster-brightness-min`); negative brightness would lower the white.',
    },
    dataset: 'raster',
    style: { raster: { brightness: 0.35, contrast: -0.3, saturation: -0.5 } },
  },
  {
    id: 'raster-vivid',
    group: 'raster',
    name: { es: 'Más contraste y color', en: 'More contrast and color' },
    description: {
      es: 'Contraste y saturación positivos para una imagen lavada (una ortofoto de un día con bruma, un WMS pálido). Los dos van de -1 a 1.',
      en: 'Positive contrast and saturation for a washed-out image (an orthophoto from a hazy day, a pale WMS). Both range from -1 to 1.',
    },
    dataset: 'raster',
    style: { raster: { contrast: 0.35, saturation: 0.4 } },
  },
  {
    id: 'raster-hue',
    group: 'raster',
    name: { es: 'Giro del tono', en: 'Hue rotation' },
    description: {
      es: '`raster.hueRotate` gira el tono, en grados: con 180, cada color pasa a su opuesto (el agua, a naranja; la vegetación, a morado). Útil para distinguir dos capas del mismo servicio.',
      en: '`raster.hueRotate` rotates the hue, in degrees: with 180, each color turns into its opposite (water to orange, vegetation to purple). Useful to tell apart two layers from the same service.',
    },
    dataset: 'raster',
    style: { raster: { hueRotate: 180 } },
  },
  {
    id: 'raster-nearest',
    group: 'raster',
    name: { es: 'Píxeles sin suavizar', en: 'Unsmoothed pixels' },
    description: {
      es: "`raster.resampling: 'nearest'` amplía cada píxel sin suavizarlo, como hace falta con los datos por categorías (usos del suelo, clases de un índice), donde mezclar dos colores inventaría una clase. Se nota con zoom fraccionario o por encima del zoom máximo de las teselas.",
      en: "`raster.resampling: 'nearest'` enlarges each pixel without smoothing it, as categorical data needs (land use, classes of an index), where blending two colors would invent a class. It shows at fractional zoom or above the tiles' maximum zoom.",
    },
    dataset: 'raster',
    style: { raster: { resampling: 'nearest', saturation: -0.3 } },
  },
  {
    id: 'particles-wind',
    group: 'particles',
    name: { es: 'Partículas de viento', en: 'Wind particles' },
    description: {
      es: 'Una capa `vectorfield` pinta partículas que siguen el viento y dejan estela. Sin `particles`, van del color del texto del tema; quietas (movimiento reducido, pausa o al exportar) quedan unas estelas cortas que enseñan hacia dónde sopla.',
      en: "A `vectorfield` layer draws particles that follow the wind and leave a trail. Without `particles`, they take the theme's text color; when static (reduced motion, paused or exporting) short trails remain that show where it blows.",
    },
    dataset: 'wind',
    style: { particles: {} },
  },
  {
    id: 'particles-speed',
    group: 'particles',
    name: { es: 'Color según la velocidad', en: 'Color by speed' },
    description: {
      es: "El color puede depender de la velocidad de cada partícula con `property: 'speed'` (m/s en los datos). Se reparte en 16 tramos de 0 a la velocidad máxima del campo, y la leyenda sale de la misma rampa.",
      en: "The color can depend on each particle's speed with `property: 'speed'` (m/s in the data). It is split into 16 steps from 0 to the field's maximum speed, and the legend comes from the same ramp.",
    },
    dataset: 'wind',
    style: {
      particles: {
        color: {
          property: 'speed',
          interpolate: [
            [0, 'var(--gb-data-seq-200)'],
            [8, 'var(--gb-data-seq-400)'],
            [15, 'var(--gb-data-seq-700)'],
          ],
        },
        width: 2,
      },
    },
  },
  {
    id: 'particles-long-trails',
    group: 'particles',
    name: { es: 'Estelas largas y finas', en: 'Long, thin trails' },
    description: {
      es: '`trail` es lo que queda de la estela en cada fotograma: cerca de 1, las estelas se alargan; `density` son partículas por cada 100 × 100 px y `speed` multiplica su avance. Más partículas finas y lentas dan un dibujo de líneas de corriente.',
      en: '`trail` is how much of the trail remains each frame: close to 1, the trails get longer; `density` is particles per 100 × 100 px and `speed` multiplies their advance. More thin, slow particles give a streamline drawing.',
    },
    dataset: 'wind',
    style: {
      particles: {
        color: 'var(--gb-data-cat-1)',
        width: 1,
        density: 60,
        trail: 0.96,
        speed: 0.6,
      },
    },
  },
  {
    id: 'particles-currents',
    group: 'particles',
    name: { es: 'Corrientes solo en el mar', en: 'Currents at sea only' },
    description: {
      es: 'La rejilla de corrientes trae valores también en tierra; `mask: { outside: land }` (en `options`) deja las partículas en el mar: ni nacen ni entran en la tierra. Las corrientes van a menos de 1 m/s, así que `speed` las acelera para que se vean avanzar, y una estela larga dibuja la Corriente del Norte, el remolino frente al delta y la pluma del Ebro.',
      en: 'The currents grid has values on land too; `mask: { outside: land }` (in `options`) keeps the particles at sea: they are neither born on land nor enter it. The currents run below 1 m/s, so `speed` speeds them up so you can see them move, and a long trail draws the Northern Current, the eddy off the delta and the Ebro plume.',
    },
    dataset: 'currents',
    style: {
      particles: {
        color: {
          property: 'speed',
          interpolate: [
            [0, 'var(--gb-data-seq-200)'],
            [0.3, 'var(--gb-data-seq-400)'],
            [0.6, 'var(--gb-data-seq-700)'],
          ],
        },
        width: 1.5,
        density: 45,
        trail: 0.96,
        speed: 12,
      },
    },
  },
  {
    id: 'particles-coast-waves',
    group: 'particles',
    name: {
      es: 'Dirección por grados en la franja de costa',
      en: 'Direction in degrees along the coastal strip',
    },
    description: {
      es: "Sin `u` ni `v`: `direction: { band: 'dir', convention: 'from', magnitude: 'hs' }` saca la dirección de una banda de grados (de dónde viene, como en los avisos de oleaje) y el módulo de la altura significativa. `mask: { coast: land, width: 8000 }` lo deja en los 8 km junto a la costa, solo del lado del mar porque la costa es el polígono de tierra. El color sale de la banda `hs`. Las partículas enseñan hacia dónde va el campo; las olas que llegan y rompen son `style.crests`.",
      en: "No `u` or `v`: `direction: { band: 'dir', convention: 'from', magnitude: 'hs' }` takes the direction from a band in degrees (where it comes from, as in swell alerts) and the magnitude from the significant height. `mask: { coast: land, width: 8000 }` keeps it within 8 km of the coast, only on the sea side because the coast is the land polygon. The color comes from the `hs` band. The particles show where the field goes; waves that arrive and break are `style.crests`.",
    },
    dataset: 'coastWaves',
    style: {
      particles: {
        color: {
          property: 'hs',
          interpolate: [
            [1, 'var(--gb-data-seq-300)'],
            [2.5, 'var(--gb-data-seq-500)'],
            [4, 'var(--gb-data-seq-700)'],
          ],
        },
        width: 2,
        density: 60,
        trail: 0.9,
        speed: 3,
      },
    },
  },
  {
    id: 'crests-both',
    group: 'crests',
    name: {
      es: 'Olas que llegan y rompen en la costa',
      en: 'Waves that arrive and break on the coast',
    },
    description: {
      es: "`style.crests` cambia las partículas por crestas de oleaje: mar adentro van rectas según la dirección media; en la franja somera (los 15 km de `mask.coast`) frenan, giran hasta llegar casi de frente a la orilla, se juntan y rompen en espuma. Fíjate en cómo rodean la punta del delta del Ebro. `height: 'hs'` da la fuerza y `period: 'tp'` la separación y el ritmo.",
      en: "`style.crests` swaps the particles for wave crests: offshore they run straight along the mean direction; in the shallow strip (the 15 km of `mask.coast`) they slow down, turn until they reach the shore almost head-on, bunch up and break into foam. Notice how they wrap around the tip of the Ebro delta. `height: 'hs'` gives the strength and `period: 'tp'` the spacing and pace.",
    },
    dataset: 'surf',
    style: {
      crests: { height: 'hs', period: 'tp' },
    },
  },
  {
    id: 'crests-texture',
    group: 'crests',
    name: {
      es: 'Crestas como textura, coloreadas por altura',
      en: 'Crests as texture, colored by height',
    },
    description: {
      es: "`mode: 'texture'` pinta solo la textura difuminada de las crestas y la espuma, sin líneas: más suave a poco zoom. El color sigue la banda `hs` (altura significativa), como un mapa de oleaje.",
      en: "`mode: 'texture'` draws only the blurred texture of the crests and the foam, without lines: smoother at low zoom. The color follows the `hs` band (significant height), like a swell map.",
    },
    dataset: 'surf',
    style: {
      crests: {
        mode: 'texture',
        height: 'hs',
        period: 'tp',
        color: {
          property: 'hs',
          interpolate: [
            [1, 'var(--gb-data-seq-300)'],
            [2.5, 'var(--gb-data-seq-500)'],
            [4, 'var(--gb-data-seq-700)'],
          ],
        },
      },
    },
  },
  {
    id: 'crests-lines',
    group: 'crests',
    name: { es: 'Solo líneas de cresta, sin espuma', en: 'Crest lines only, no foam' },
    description: {
      es: "`mode: 'lines'` y `foam: false`: las crestas como isolíneas finas, más gruesas y opacas al acercarse a la orilla. Es la versión más esquemática, buena sobre un mapa base cargado. `spacing` separa más las crestas y `speed` las hace ir más despacio.",
      en: "`mode: 'lines'` and `foam: false`: the crests as thin isolines, thicker and more opaque as they near the shore. It is the most schematic version, good over a busy basemap. `spacing` spreads the crests further apart and `speed` makes them slower.",
    },
    dataset: 'surf',
    style: {
      crests: {
        mode: 'lines',
        foam: false,
        height: 'hs',
        period: 'tp',
        spacing: 8,
        speed: 0.6,
        width: 1.2,
        color: 'var(--gb-color-text)',
      },
    },
  },
  {
    id: 'barbs-wind',
    group: 'symbols',
    name: { es: 'Barbas de viento del cierzo', en: 'Wind barbs of the cierzo' },
    description: {
      es: "`style.barbs` pinta la versión quieta del viento, como en un mapa del tiempo: el asta apunta hacia de dónde viene y cada barba son 10 nudos (media, 5; banderín, 50). `units: 'm/s'` dice en qué vienen los datos. Van ancladas al mapa: al arrastrarlo no se mueven sobre el terreno. Se pintan una vez por vista, así que sirven para exportar e imprimir.",
      en: "`style.barbs` draws the static version of the wind, as on a weather map: the staff points to where it comes from and each barb is 10 knots (half, 5; pennant, 50). `units: 'm/s'` says what the data comes in. They are anchored to the map: dragging it does not move them over the ground. They are drawn once per view, so they work for exporting and printing.",
    },
    dataset: 'wind',
    style: { barbs: { spacing: 44, units: 'm/s' } },
  },
  {
    id: 'arrows-currents',
    group: 'symbols',
    name: { es: 'Flechas de las corrientes', en: 'Current arrows' },
    description: {
      es: "`style.arrows` con el largo según la velocidad (`length: 'speed'`, por defecto) y el color por la misma rampa: las corrientes rápidas saltan a la vista y las muy flojas no se pintan. La máscara del campo (`outside: land`) las deja en el mar.",
      en: "`style.arrows` with the length by speed (`length: 'speed'`, the default) and the color by the same ramp: fast currents stand out and very weak ones are not drawn. The field's mask (`outside: land`) keeps them at sea.",
    },
    dataset: 'currents',
    style: {
      arrows: {
        spacing: 28,
        width: 1.6,
        color: {
          property: 'speed',
          interpolate: [
            [0.05, 'var(--gb-data-seq-300)'],
            [0.3, 'var(--gb-data-seq-500)'],
            [0.6, 'var(--gb-data-seq-700)'],
          ],
        },
      },
    },
  },
  {
    id: 'streamlines-aquifer',
    group: 'symbols',
    name: {
      es: 'Flujo subterráneo desde la piezometría',
      en: 'Groundwater flow from the water table',
    },
    description: {
      es: "Sin `u` ni `v`: `options.gradient: { band: 'head', scale: 1000 }` saca el campo del gradiente del nivel piezométrico, hacia lo bajo y en metros por kilómetro. `style.streamlines` lo dibuja con líneas repartidas a la misma distancia: bajan desde las dos márgenes hacia el Ebro y se cuelan en los conos de los dos pozos. El color va por la pendiente.",
      en: "No `u` or `v`: `options.gradient: { band: 'head', scale: 1000 }` derives the field from the gradient of the hydraulic head, downhill and in meters per kilometer. `style.streamlines` draws it with evenly spaced lines: they run down from both banks towards the Ebro and slip into the cones of the two wells. The color follows the slope.",
    },
    dataset: 'aquifer',
    style: {
      streamlines: {
        spacing: 20,
        color: {
          property: 'speed',
          interpolate: [
            [1, 'var(--gb-data-seq-300)'],
            [4, 'var(--gb-data-seq-500)'],
            [10, 'var(--gb-data-seq-700)'],
          ],
        },
      },
    },
  },
  {
    id: 'streamlines-wind',
    group: 'symbols',
    name: { es: 'Líneas de corriente del viento', en: 'Wind streamlines' },
    description: {
      es: '`style.streamlines` con un color fijo y `flow: true`: las líneas siguen el cierzo por el valle y rodean el remolino del sur, y por ellas viajan ráfagas, más deprisa donde sopla más. Con movimiento reducido, en pausa o al exportar, se quedan quietas con sus puntas de flecha. Más juntas con `spacing` menor.',
      en: '`style.streamlines` with a fixed color and `flow: true`: the lines follow the cierzo down the valley and wrap around the southern eddy, and gusts travel along them, faster where it blows harder. With reduced motion, paused or exporting, they stay still with their arrowheads. Closer together with a smaller `spacing`.',
    },
    dataset: 'wind',
    style: {
      streamlines: { spacing: 26, width: 1.3, color: 'var(--gb-color-text)', flow: true },
    },
  },
  {
    id: 'clouds-front',
    group: 'clouds',
    name: { es: 'Frente nuboso', en: 'Cloud front' },
    description: {
      es: "`style.clouds` con la cobertura nubosa (`band: 'cover'`, `range: [0, 100]`): cubierto en la banda del frente, nubes sueltas por detrás y casi despejado por delante. La cobertura es una foto; lo que se mueve es la textura de dentro, con el viento de la borrasca de cada punto. La sombra ayuda a leerlas sobre un mapa claro.",
      en: "`style.clouds` with the cloud cover (`band: 'cover'`, `range: [0, 100]`): overcast along the front, scattered clouds behind it and almost clear ahead. The cover is a snapshot; what moves is the texture inside, with the storm's wind at each point. The shadow helps read them on a light map.",
    },
    dataset: 'cloudFront',
    style: { clouds: { band: 'cover', range: [0, 100] } },
  },
  {
    id: 'clouds-haze',
    group: 'clouds',
    name: { es: 'Calima desde el norte de África', en: 'Dust haze from North Africa' },
    description: {
      es: "`look: 'haze'`: un velo ocre sin bordes, estirado en el sentido del viento del sur, con la opacidad según la concentración de polvo (`band: 'dust'`, de 20 a 300 µg/m³). La textura solo le da vida para que se vea avanzar.",
      en: "`look: 'haze'`: an ochre veil without edges, stretched along the southerly wind, with the opacity by dust concentration (`band: 'dust'`, from 20 to 300 µg/m³). The texture only brings it to life so you can see it advance.",
    },
    dataset: 'dust',
    style: { clouds: { look: 'haze', band: 'dust', range: [20, 300] } },
  },
  {
    id: 'clouds-ash',
    group: 'clouds',
    name: { es: 'Ceniza volcánica', en: 'Volcanic ash' },
    description: {
      es: "El mismo velo con otro color: `look: 'haze'` y `color` gris para una nube de ceniza, más opaca y con grumos más anchos (`scale`). Los datos son los de la calima.",
      en: "The same veil in another color: `look: 'haze'` and a gray `color` for an ash cloud, more opaque and with wider clumps (`scale`). The data is the dust haze's.",
    },
    dataset: 'dust',
    style: {
      clouds: {
        look: 'haze',
        band: 'dust',
        range: [20, 300],
        color: '#5b6170',
        opacity: 0.8,
        scale: 50,
      },
    },
  },
  {
    id: 'precipitation-rain',
    group: 'precipitation',
    name: { es: 'Línea de tormentas', en: 'Squall line' },
    description: {
      es: "`style.precipitation` con la intensidad (`band: 'rate'`, de 0,5 a 40 mm/h): llueve solo en la línea, y en los núcleos caen más gotas, más largas y más marcadas. Las gotas caen inclinadas por el viento del suroeste. Fuera de la banda no hay nada que pintar.",
      en: "`style.precipitation` with the intensity (`band: 'rate'`, from 0.5 to 40 mm/h): it rains only along the line, and in the cores more drops fall, longer and sharper. The drops fall slanted by the southwesterly wind. Outside the band there is nothing to draw.",
    },
    dataset: 'rainStorm',
    style: { precipitation: { band: 'rate', range: [0.5, 40] } },
  },
  {
    id: 'precipitation-snow',
    group: 'precipitation',
    name: { es: 'Nevada', en: 'Snowfall' },
    description: {
      es: "`look: 'snow'`: copos blancos con un borde fino que caen despacio, se mecen y el viento arrastra. Los mismos datos que la tormenta, como si toda fuera nieve; con `density` hay más o menos copos.",
      en: "`look: 'snow'`: white flakes with a thin outline that fall slowly, sway and drift with the wind. The same data as the storm, as if it were all snow; `density` gives more or fewer flakes.",
    },
    dataset: 'rainStorm',
    style: { precipitation: { look: 'snow', band: 'rate', range: [0.5, 40] } },
  },
  {
    id: 'precipitation-snow-line',
    group: 'precipitation',
    name: { es: 'Lluvia y nieve según la cota', en: 'Rain and snow by elevation' },
    description: {
      es: "`snow: { band: 't2m', below: 1 }`: nieva donde la temperatura a 2 m baja de 1 °C (el Pirineo) y llueve en el resto. La leyenda explica las dos. Sube `below` para que la nieve baje hacia el valle.",
      en: "`snow: { band: 't2m', below: 1 }`: it snows where the 2 m temperature drops below 1 °C (the Pyrenees) and rains elsewhere. The legend explains both. Raise `below` to bring the snow down towards the valley.",
    },
    dataset: 'rainStorm',
    style: {
      precipitation: { band: 'rate', range: [0.5, 40], snow: { band: 't2m', below: 1 } },
    },
  },
  {
    id: 'time-particles',
    group: 'time',
    name: { es: 'Pasada de modelo: el viento', en: 'Model run: the wind' },
    description: {
      es: '`options.times` trae 9 instantes de un modelo, uno cada 3 horas, y `options.current` el que se ve; `GBMapTimeControls` (abajo) lo mueve. Al cambiar de instante, el campo pasa al nuevo en `time.transition` ms y las partículas siguen vivas: con la transición parecida al paso de los controles (2 s), la borrasca parece avanzar. Los colores salen de la velocidad de todos los instantes, así que no cambian de significado. Con movimiento reducido o en pausa, salta.',
      en: "`options.times` holds 9 instants of a model, one every 3 hours, and `options.current` the one on display; `GBMapTimeControls` (below) moves it. When the instant changes, the field moves to the new one over `time.transition` ms and the particles stay alive: with a transition close to the controls' step (2 s), the storm seems to advance. The colors come from the speed of every instant, so their meaning does not change. With reduced motion or paused, it jumps.",
    },
    dataset: 'frontRun',
    style: {
      particles: {
        color: {
          property: 'speed',
          interpolate: [
            [4, '#60a5fa'],
            [12, '#34d399'],
            [20, '#f59e0b'],
          ],
        },
      },
      time: { transition: 1800 },
    },
  },
  {
    id: 'time-clouds',
    group: 'time',
    name: { es: 'Pasada de modelo: el frente nuboso', en: 'Model run: the cloud front' },
    description: {
      es: "Los mismos instantes con `style.clouds`: la nubosidad (`band: 'cover'`) de cada instante se interpola celda a celda, así que el frente entra desde el Atlántico y cruza la Península. Con `transition: 0` cambia de golpe.",
      en: "The same instants with `style.clouds`: each instant's cloud cover (`band: 'cover'`) is interpolated cell by cell, so the front comes in from the Atlantic and crosses the Peninsula. With `transition: 0` it changes at once.",
    },
    dataset: 'frontRun',
    style: { clouds: { band: 'cover', range: [0, 100] }, time: { transition: 1800 } },
  },
  {
    id: 'time-rain',
    group: 'time',
    name: { es: 'Pasada de modelo: la lluvia del frente', en: "Model run: the front's rain" },
    description: {
      es: "Y con `style.precipitation` (`band: 'rate'`): llueve en el eje del frente, que avanza con cada instante. Las gotas que ya caen siguen; las nuevas nacen donde llueve en el instante de ahora.",
      en: "And with `style.precipitation` (`band: 'rate'`): it rains along the front's axis, which advances with each instant. Drops already falling carry on; new ones are born where it rains at the current instant.",
    },
    dataset: 'frontRun',
    style: {
      precipitation: { band: 'rate', range: [0.5, 24] },
      time: { transition: 1800 },
    },
  },
  {
    id: 'particles-flood',
    group: 'particles',
    name: { es: 'Velocidad del agua en una inundación', en: 'Water velocity in a flood' },
    description: {
      es: "Como la salida de un modelo hidráulico 2D: velocidad (`u`, `v`) y calado (banda `depth`) por celda. `mask: { threshold: { band: 'depth', min: 0.05 } }` deja solo las celdas con más de 5 cm de agua; fuera, el modelo da una deriva que no es agua. El color va por clases de velocidad, como los mapas de peligrosidad.",
      en: "Like the output of a 2D hydraulic model: velocity (`u`, `v`) and depth (`depth` band) per cell. `mask: { threshold: { band: 'depth', min: 0.05 } }` keeps only the cells with more than 5 cm of water; outside them, the model gives a drift that is not water. The color goes by speed classes, like hazard maps.",
    },
    dataset: 'flood',
    style: {
      particles: {
        color: {
          property: 'speed',
          steps: [
            [0.5, 'var(--gb-data-seq-400)'],
            [1, 'var(--gb-data-seq-600)'],
            [2, 'var(--gb-data-seq-700)'],
          ],
          default: 'var(--gb-data-seq-200)',
        },
        width: 1.5,
        density: 50,
        trail: 0.93,
        speed: 6,
      },
    },
  },
  {
    id: 'frames-radar',
    group: 'frames',
    name: { es: 'Radar por fotogramas', en: 'Radar by frames' },
    description: {
      es: 'Una capa `frames` enseña uno de sus fotogramas (`options.current`) y funde con el siguiente en `frames.fade` ms. `frames.preload` es cuántos tiene cargados a cada lado, y `raster` ajusta el color de todos. Aquí se ve uno quieto; para verla avanzar, «Capa de fotogramas» en la galería la enlaza con `GBMapTimeControls`.',
      en: 'A `frames` layer shows one of its frames (`options.current`) and fades into the next over `frames.fade` ms. `frames.preload` is how many it keeps loaded on each side, and `raster` adjusts the color of them all. Here one is shown still; to see it advance, “Frames layer” in the gallery links it to `GBMapTimeControls`.',
    },
    dataset: 'storm',
    style: {
      frames: { fade: 300, preload: 2 },
      raster: { saturation: -0.2, contrast: 0.1 },
    },
  },
]

/** Presets agrupados en el orden de {@link STYLE_PRESET_GROUPS}, sin grupos vacíos. */
export const STYLE_PRESETS_BY_GROUP = (
  Object.entries(STYLE_PRESET_GROUPS) as [StylePresetGroup, LocalizedText][]
)
  .map(([group, label]) => ({
    group,
    label,
    presets: STYLE_PRESETS.filter((preset) => preset.group === group),
  }))
  .filter(({ presets }) => presets.length > 0)

/** Preset por id; si no existe, el primero. */
export function getStylePreset(id: string): StylePreset {
  return (
    STYLE_PRESETS.find((preset) => preset.id === id) ?? defined(STYLE_PRESETS[0], 'primer preset')
  )
}
