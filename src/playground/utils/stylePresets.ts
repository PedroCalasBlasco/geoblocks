import { mdiGauge, mdiMapMarker, mdiNavigation, mdiWaves, mdiWeatherPouring } from '@mdi/js'
import { defined } from '@/core/utils/defined'
import type { LayerStyle } from '@/map/types/style'
import { choropleth, proportionalSymbols, styleByCategory } from '@/map/utils/thematic'
import { TESTBED_DATA, type TestbedDataset } from './styleTestbedData'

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
export const STYLE_PRESET_GROUPS: Record<StylePresetGroup, string> = {
  basics: 'Básicos',
  data: 'Según los datos',
  lines: 'Líneas',
  polygons: 'Polígonos',
  markers: 'Marcadores e iconos',
  labels: 'Etiquetas',
  states: 'Estados',
  clusters: 'Grupos de puntos',
  heatmap: 'Mapa de calor',
  raster: 'Ráster',
  particles: 'Campos de vectores',
  crests: 'Oleaje',
  symbols: 'Flechas, barbas y líneas de corriente',
  clouds: 'Nubes y calima',
  precipitation: 'Lluvia y nieve',
  time: 'Campos en el tiempo',
  frames: 'Fotogramas',
  animations: 'Animaciones',
  rules: 'Reglas y filtros',
  helpers: 'Ayudantes',
  performance: 'Rendimiento',
}

export interface StylePreset {
  id: string
  name: string
  group: StylePresetGroup
  /** Qué enseña el preset y qué mirar en el mapa. */
  description: string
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
    name: 'Valores por defecto',
    description:
      'Un estilo vacío: color primario del tema, puntos de 5 px, líneas de 2 px y relleno al 35 %. Cambia el tema para ver que el color lo sigue.',
    dataset: 'mixed',
    style: {},
  },
  {
    id: 'fixed',
    group: 'basics',
    name: 'Valores fijos',
    description:
      'Un color común a todas las geometrías y ajustes propios de cada una: radio y borde de los puntos, grosor de las líneas, relleno de los polígonos.',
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
    name: 'Categorías (match)',
    description:
      'El color de cada estación según su tipo (`kind`), con la paleta categórica del tema; lo que no casa con ninguna categoría usa `default`.',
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
    name: 'Niveles de aviso (reglas)',
    description:
      'Una regla por nivel de aviso, con su etiqueta y los colores `--gb-alert-*`. Cada elemento usa la primera regla que cumple; el resto cae al estilo base.',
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
    name: 'Símbolos graduados (interpolate)',
    description:
      'El radio crece con el caudal (`flow`) de forma continua. Los pluviómetros no tienen caudal: usan el primer tramo y un color aparte por regla `!has`.',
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
    name: 'Red fluvial (steps + interpolate)',
    description:
      'El grosor sale del orden de Strahler por tramos (`steps`) y el color se interpola con el caudal: el eje principal, ancho y oscuro.',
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
    name: 'Coropletas (steps)',
    description:
      'Precipitación acumulada por subcuenca en cinco clases de la rampa secuencial. Los tokens `seq` se invierten en oscuro: más lluvia, más contraste con el fondo.',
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
    name: 'Según el zoom',
    description:
      'Radio de los puntos y grosor de las líneas que crecen con el zoom. Acerca y aleja el mapa para verlo; los dos motores interpolan igual.',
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
    name: 'Filtros compuestos',
    description:
      'Reglas con `all`, `in` y comparaciones: aforos con caudal alto en rojo discontinuo, embalses o pluviómetros en aviso en naranja.',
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
    name: 'Ayudante: choropleth (Jenks)',
    description:
      '`choropleth` calcula las clases a partir de los datos (cuantiles, intervalos iguales o cortes naturales de Jenks) y les da la rampa secuencial del tema. La leyenda sale del mismo estilo.',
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
    name: 'Ayudante: styleByCategory',
    description:
      '`styleByCategory` da a cada categoría el siguiente color de la paleta categórica, en orden y sin ciclar: a partir de la 9.ª van a «Otros».',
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
    name: 'Ayudante: proportionalSymbols',
    description:
      '`proportionalSymbols` hace el área del círculo (no su radio) proporcional al caudal, que es como se comparan bien las cantidades. La leyenda enseña tres tamaños con valores redondos.',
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
    name: 'Pins por aviso e icono por tipo',
    description:
      'El color del pin dice el nivel de aviso y el icono, el tipo de estación (trazados de @mdi/js). Los colores de aviso van siempre con icono o texto, y el icono usa el token `-text` de cada nivel para contrastar con su relleno. La leyenda explica los dos canales por separado. Haz clic en un pin para verlo seleccionado.',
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
    name: 'Formas por regla',
    description:
      'Una forma por tipo de estación con reglas: círculo para los aforos, cuadrado para los pluviómetros y rombo para los embalses, cada una con su color y su icono. Cada regla es una fila de la leyenda.',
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
    name: 'Iconos girados (viento)',
    description:
      'Solo el icono, sin forma de fondo, girado según la dirección del viento de cada estación (`wind`, en grados desde el norte). El borde blanco hace de contorno para que se lea sobre cualquier mapa base. El tamaño crece con el zoom.',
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
    name: 'Iconos por nombre',
    description:
      'Los mismos iconos por tipo, pero con nombres (`mdi:gauge`...) en vez de trazados: los traduce el resolvedor que el proyecto registra con `provideIcons`. Así el estilo es un JSON corto que puede venir de un backend. Un nombre que no dé un trazado se queda sin icono y avisa en consola.',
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
    name: 'Nombres de estaciones',
    description:
      'Cada estación con su nombre debajo, separado lo que mide el círculo. Las que chocan se ocultan: acerca el zoom para ver más. Las de aviso rojo, en negrita y con el color del aviso.',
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
    name: 'Valores con unidad',
    description:
      'Pines con el caudal a la derecha, con los números en el formato del idioma activo. Solo desde el zoom 8. Los pluviómetros no tienen caudal: su texto queda vacío y no llevan etiqueta. La regla que añade la unidad solo cambia la etiqueta, así que no sale en la leyenda.',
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
    name: 'Ríos',
    description:
      'El nombre de cada río en el centro de su cauce, girado con él y siempre legible (nunca boca abajo). El tamaño crece con el zoom.',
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
    name: 'Subcuencas',
    description:
      'Coropletas con el nombre y la precipitación en el polo de inaccesibilidad de cada polígono (el punto interior más alejado del borde). Contorno blanco o del color de superficie del tema.',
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
    name: 'Señalado y seleccionado',
    description:
      'Sin `states`, el elemento bajo el puntero crece un poco y se perfila en blanco, y el seleccionado crece más y brilla con su color. Pasa el puntero por los ríos y haz clic en uno. El texto junto al puntero es el `tooltip` del estilo.',
    dataset: 'rivers',
    style: {
      line: { color: 'var(--gb-data-seq-500)', width: 3 },
      tooltip: '{name}',
    },
  },
  {
    id: 'states-custom',
    group: 'states',
    name: 'Estados a medida',
    description:
      'El señalado se tiñe del color primario del tema y brilla; el seleccionado, con un borde más grueso. Cada campo de un estado se mezcla sobre los valores por defecto.',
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
    name: 'Atenuar el resto',
    description:
      'Con `dimmed: true`, al seleccionar una subcuenca las demás (y sus etiquetas) se atenúan para que destaque. Haz clic fuera para quitar la selección.',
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
    name: 'Marcadores',
    description:
      'Los marcadores también tienen sus estados: crecen al pasar el puntero y al seleccionarlos, y los demás se atenúan. En MapLibre cada estado es una imagen propia.',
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
    name: 'Agrupar puntos',
    description:
      'Con `cluster: true`, los puntos cercanos se juntan en un círculo con su número, que crece con los puntos que tiene. Un clic en un grupo acerca el mapa hasta que se separa; desde el zoom 14 ya no se agrupan.',
    dataset: 'stress',
    style: {
      point: { radius: 4, color: KIND_COLORS },
      cluster: true,
    },
  },
  {
    id: 'cluster-worst-alert',
    group: 'clusters',
    name: 'Color por el peor aviso',
    description:
      'Cada grupo calcula con `aggregate` el máximo de `alertLevel` de sus estaciones y se pinta con el color de ese aviso: de un vistazo se ve dónde hay alguna en rojo. El número del centro sigue siendo el de estaciones.',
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
    name: 'Anillo por tipo',
    description:
      'Con `donut`, cada grupo lleva un anillo con cuántas estaciones hay de cada tipo, como una tarta. Como usa los mismos colores que los puntos, la leyenda no repite las categorías. En MapLibre cada anillo distinto es una imagen que se dibuja la primera vez que hace falta.',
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
    name: 'Tamaño por caudal total',
    description:
      'El tamaño del grupo sale de la suma del caudal de sus puntos (`aggregate` con `sum`), no del número de puntos. Los puntos sin caudal no suman.',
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
    name: 'Borde',
    description:
      'Con `casing`, cada río lleva debajo otra línea más ancha del color de la superficie: se lee sobre cualquier fondo, también donde se cruza con otro. El borde crece con la línea al señalarla o seleccionarla.',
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
    name: 'Sentido de la corriente',
    description:
      'Con `arrows`, flechas cada 70 px en el sentido en que está dibujada cada línea (del primer vértice al último), más grandes cuanto más caudal. Al acercar el mapa siguen a la misma distancia en pantalla.',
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
    name: 'Degradado a lo largo',
    description:
      'Con `gradient`, el color cambia a lo largo de cada línea, del principio (`0`) al final (`1`). En MapLibre lo pinta `line-gradient`; en Leaflet, trozos de cada color. En capas MVT no se puede: la línea usa su `color`.',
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
    name: 'Borde, degradado y flechas',
    description:
      'Las tres piezas juntas: el degradado divergente del tema, un borde del color del texto debajo y flechas del color de la superficie encima, que marcan el sentido sin tapar el color. Cambia de tema: todo se invierte.',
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
    name: 'Trama fija',
    description:
      'Con `pattern`, cada subcuenca lleva encima una trama de rayas diagonales del color del texto sobre su relleno: la zona se distingue sin depender solo del color, también al imprimir en blanco y negro. Al señalarla o seleccionarla cambia el fondo, no la trama.',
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
    name: 'Trama según los datos',
    description:
      'La trama sale de `precipitation` por tramos: nada por debajo de 30 mm, puntos hasta 60 y cuadrícula a partir de ahí. Combinada con el relleno secuencial, la magnitud se lee por dos vías. La leyenda solo muestra la trama cuando es fija.',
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
    name: 'Extrusión 3D',
    description:
      'Con `extrusion`, cada subcuenca se levanta en MapLibre con una altura proporcional a su precipitación (`height` en metros, aquí 100 m por mm) y el mapa se abre inclinado. En Leaflet, que es 2D, se queda plana con su relleno. Se puede señalar y seleccionar igual que el relleno.',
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
    name: 'Densidad de puntos',
    description:
      'Con `heatmap`, cada estación es una mancha que se colorea según cuántas hay cerca, con la rampa secuencial del tema; donde se juntan, se suman. La leyenda muestra la densidad de baja a alta.',
    dataset: 'stations',
    style: { heatmap: { radius: 40 } },
  },
  {
    id: 'heatmap-weight',
    group: 'heatmap',
    name: 'Peso por caudal',
    description:
      'Diez mil puntos, cada uno con un peso según su caudal (`weight`) y un radio que crece al acercarse (`radius` por zoom): destaca dónde hay más caudal, no dónde hay más estaciones. Con tantos puntos, pesos pequeños: si no, todo llega a la densidad máxima.',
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
    name: 'De calor a puntos',
    description:
      'Con `maxZoom: 11`, hasta ese zoom se ve el mapa de calor y desde él, los puntos con el resto del estilo (y sus clics). Acerca el mapa para ver el cambio.',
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
    name: 'Rampa propia',
    description:
      'Los colores de la densidad se eligen con `colors`, como pares `[densidad, color]` de 0 a 1. Aquí, de transparente a amarillo, naranja y rojo oscuro, con menos opacidad.',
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
    name: '10 000 puntos',
    description:
      'Diez mil estaciones con color por tipo y radio por caudal, para comparar cuánto tarda cada motor (el tiempo sale bajo el mapa). Leaflet las pinta en SVG, una a una; MapLibre, en WebGL.',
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
    name: '10 000 marcadores',
    description:
      'Los mismos diez mil puntos como marcadores con icono. Aquí se ve la diferencia: Leaflet crea un elemento HTML por marcador y tarda varios segundos (con tantos, mejor círculos o grupos de puntos); MapLibre dibuja una imagen por combinación de color e icono y la reutiliza.',
    dataset: 'stress',
    style: {
      point: { type: 'marker', shape: 'circle', size: 16, color: KIND_COLORS, icon: STATION_ICONS },
    },
  },
  {
    id: 'stress-labels',
    group: 'performance',
    name: '10 000 etiquetas',
    description:
      'Los diez mil puntos con su nombre. Solo se pintan las que caben sin chocar: en Leaflet, cada movimiento vuelve a decidir cuáles (en HTML); MapLibre las coloca en WebGL.',
    dataset: 'stress',
    style: {
      point: { radius: 3, color: KIND_COLORS },
      label: { text: '{name}', size: 11 },
    },
  },
  {
    id: 'animation-flow',
    group: 'animations',
    name: 'Flujo a lo largo',
    description:
      'Con `flow`, trazos claros avanzan sobre cada río en el sentido en que está dibujado. Lo mueve el reloj del mapa: se para con la pestaña oculta, el mapa fuera de la vista, movimiento reducido o `animations="off"` en GBMap.',
    dataset: 'rivers',
    style: {
      line: { color: 'var(--gb-data-seq-500)', width: 5, flow: true },
    },
  },
  {
    id: 'animation-flow-speed',
    group: 'animations',
    name: 'Flujo según el caudal',
    description:
      'La velocidad del flujo sale de los datos: los ríos con más caudal corren más. Una rampa se reparte en 8 niveles, los mismos en MapLibre y en Leaflet.',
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
    name: 'Pulso en los avisos',
    description:
      'Con `pulse` en una regla, solo las estaciones en aviso rojo laten: un disco sale del punto, crece y se desvanece. Quieto (movimiento reducido, pausa o al exportar) queda un halo a medio crecer.',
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
    name: 'Oleaje',
    description:
      'Con `waves`, ondas paralelas salen del borde de cada río hacia un lado (`side`, según el sentido en que está dibujado), se alejan y se desvanecen. Pensado para costas y avisos costeros; en Leaflet cada onda es la línea desplazada en píxeles.',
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
    name: 'Oleaje solo en el eje',
    description:
      'Como cualquier efecto del simbolizador, una regla limita el oleaje: aquí solo el eje principal (orden 4) lleva ondas; el resto de ríos va sin animar.',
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
    name: 'Control de la capa',
    description:
      'Con `animation`, la capa ajusta todos sus efectos a la vez: `speed` multiplica la velocidad y `paused: true` los deja en su versión quieta. Edita el JSON para probarlo.',
    dataset: 'stations',
    style: {
      point: { radius: 6, color: 'var(--gb-data-cat-1)', pulse: { radius: 18, period: 2 } },
      animation: { speed: 0.5, paused: false },
    },
  },
  {
    id: 'raster-greyscale',
    group: 'raster',
    name: 'Imagen en grises',
    description:
      '`raster.saturation: -1` quita el color a una capa de teselas, para que los datos de encima destaquen. Leaflet lo pinta con un filtro SVG cuya matriz reproduce el shader de MapLibre: compara los dos motores.',
    dataset: 'raster',
    style: { raster: { saturation: -1 } },
  },
  {
    id: 'raster-faded',
    group: 'raster',
    name: 'Fondo apagado',
    description:
      'Más brillo, menos contraste y menos saturación: una imagen de fondo que acompaña sin competir con las capas temáticas. El brillo positivo sube el negro (`raster-brightness-min`); el negativo bajaría el blanco.',
    dataset: 'raster',
    style: { raster: { brightness: 0.35, contrast: -0.3, saturation: -0.5 } },
  },
  {
    id: 'raster-vivid',
    group: 'raster',
    name: 'Más contraste y color',
    description:
      'Contraste y saturación positivos para una imagen lavada (una ortofoto de un día con bruma, un WMS pálido). Los dos van de -1 a 1.',
    dataset: 'raster',
    style: { raster: { contrast: 0.35, saturation: 0.4 } },
  },
  {
    id: 'raster-hue',
    group: 'raster',
    name: 'Giro del tono',
    description:
      '`raster.hueRotate` gira el tono, en grados: con 180, cada color pasa a su opuesto (el agua, a naranja; la vegetación, a morado). Útil para distinguir dos capas del mismo servicio.',
    dataset: 'raster',
    style: { raster: { hueRotate: 180 } },
  },
  {
    id: 'raster-nearest',
    group: 'raster',
    name: 'Píxeles sin suavizar',
    description:
      "`raster.resampling: 'nearest'` amplía cada píxel sin suavizarlo, como hace falta con los datos por categorías (usos del suelo, clases de un índice), donde mezclar dos colores inventaría una clase. Se nota con zoom fraccionario o por encima del zoom máximo de las teselas.",
    dataset: 'raster',
    style: { raster: { resampling: 'nearest', saturation: -0.3 } },
  },
  {
    id: 'particles-wind',
    group: 'particles',
    name: 'Partículas de viento',
    description:
      'Una capa `vectorfield` pinta partículas que siguen el viento y dejan estela. Sin `particles`, van del color del texto del tema; quietas (movimiento reducido, pausa o al exportar) quedan unas estelas cortas que enseñan hacia dónde sopla.',
    dataset: 'wind',
    style: { particles: {} },
  },
  {
    id: 'particles-speed',
    group: 'particles',
    name: 'Color según la velocidad',
    description:
      "El color puede depender de la velocidad de cada partícula con `property: 'speed'` (m/s en los datos). Se reparte en 16 tramos de 0 a la velocidad máxima del campo, y la leyenda sale de la misma rampa.",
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
    name: 'Estelas largas y finas',
    description:
      '`trail` es lo que queda de la estela en cada fotograma: cerca de 1, las estelas se alargan; `density` son partículas por cada 100 × 100 px y `speed` multiplica su avance. Más partículas finas y lentas dan un dibujo de líneas de corriente.',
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
    name: 'Corrientes solo en el mar',
    description:
      'La rejilla de corrientes trae valores también en tierra; `mask: { outside: land }` (en `options`) deja las partículas en el mar: ni nacen ni entran en la tierra. Las corrientes van a menos de 1 m/s, así que `speed` las acelera para que se vean avanzar, y una estela larga dibuja la Corriente del Norte, el remolino frente al delta y la pluma del Ebro.',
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
    name: 'Dirección por grados en la franja de costa',
    description:
      "Sin `u` ni `v`: `direction: { band: 'dir', convention: 'from', magnitude: 'hs' }` saca la dirección de una banda de grados (de dónde viene, como en los avisos de oleaje) y el módulo de la altura significativa. `mask: { coast: land, width: 8000 }` lo deja en los 8 km junto a la costa, solo del lado del mar porque la costa es el polígono de tierra. El color sale de la banda `hs`. Las partículas enseñan hacia dónde va el campo; las olas que llegan y rompen son `style.crests`.",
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
    name: 'Olas que llegan y rompen en la costa',
    description:
      "`style.crests` cambia las partículas por crestas de oleaje: mar adentro van rectas según la dirección media; en la franja somera (los 15 km de `mask.coast`) frenan, giran hasta llegar casi de frente a la orilla, se juntan y rompen en espuma. Fíjate en cómo rodean la punta del delta del Ebro. `height: 'hs'` da la fuerza y `period: 'tp'` la separación y el ritmo.",
    dataset: 'surf',
    style: {
      crests: { height: 'hs', period: 'tp' },
    },
  },
  {
    id: 'crests-texture',
    group: 'crests',
    name: 'Crestas como textura, coloreadas por altura',
    description:
      "`mode: 'texture'` pinta solo la textura difuminada de las crestas y la espuma, sin líneas: más suave a poco zoom. El color sigue la banda `hs` (altura significativa), como un mapa de oleaje.",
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
    name: 'Solo líneas de cresta, sin espuma',
    description:
      "`mode: 'lines'` y `foam: false`: las crestas como isolíneas finas, más gruesas y opacas al acercarse a la orilla. Es la versión más esquemática, buena sobre un mapa base cargado. `spacing` separa más las crestas y `speed` las hace ir más despacio.",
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
    name: 'Barbas de viento del cierzo',
    description:
      "`style.barbs` pinta la versión quieta del viento, como en un mapa del tiempo: el asta apunta hacia de dónde viene y cada barba son 10 nudos (media, 5; banderín, 50). `units: 'm/s'` dice en qué vienen los datos. Van ancladas al mapa: al arrastrarlo no se mueven sobre el terreno. Se pintan una vez por vista, así que sirven para exportar e imprimir.",
    dataset: 'wind',
    style: { barbs: { spacing: 44, units: 'm/s' } },
  },
  {
    id: 'arrows-currents',
    group: 'symbols',
    name: 'Flechas de las corrientes',
    description:
      "`style.arrows` con el largo según la velocidad (`length: 'speed'`, por defecto) y el color por la misma rampa: las corrientes rápidas saltan a la vista y las muy flojas no se pintan. La máscara del campo (`outside: land`) las deja en el mar.",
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
    name: 'Flujo subterráneo desde la piezometría',
    description:
      "Sin `u` ni `v`: `options.gradient: { band: 'head', scale: 1000 }` saca el campo del gradiente del nivel piezométrico, hacia lo bajo y en metros por kilómetro. `style.streamlines` lo dibuja con líneas repartidas a la misma distancia: bajan desde las dos márgenes hacia el Ebro y se cuelan en los conos de los dos pozos. El color va por la pendiente.",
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
    name: 'Líneas de corriente del viento',
    description:
      '`style.streamlines` con un color fijo y `flow: true`: las líneas siguen el cierzo por el valle y rodean el remolino del sur, y por ellas viajan ráfagas, más deprisa donde sopla más. Con movimiento reducido, en pausa o al exportar, se quedan quietas con sus puntas de flecha. Más juntas con `spacing` menor.',
    dataset: 'wind',
    style: {
      streamlines: { spacing: 26, width: 1.3, color: 'var(--gb-color-text)', flow: true },
    },
  },
  {
    id: 'clouds-front',
    group: 'clouds',
    name: 'Frente nuboso',
    description:
      "`style.clouds` con la cobertura nubosa (`band: 'cover'`, `range: [0, 100]`): cubierto en la banda del frente, nubes sueltas por detrás y casi despejado por delante. La cobertura es una foto; lo que se mueve es la textura de dentro, con el viento de la borrasca de cada punto. La sombra ayuda a leerlas sobre un mapa claro.",
    dataset: 'cloudFront',
    style: { clouds: { band: 'cover', range: [0, 100] } },
  },
  {
    id: 'clouds-haze',
    group: 'clouds',
    name: 'Calima desde el norte de África',
    description:
      "`look: 'haze'`: un velo ocre sin bordes, estirado en el sentido del viento del sur, con la opacidad según la concentración de polvo (`band: 'dust'`, de 20 a 300 µg/m³). La textura solo le da vida para que se vea avanzar.",
    dataset: 'dust',
    style: { clouds: { look: 'haze', band: 'dust', range: [20, 300] } },
  },
  {
    id: 'clouds-ash',
    group: 'clouds',
    name: 'Ceniza volcánica',
    description:
      "El mismo velo con otro color: `look: 'haze'` y `color` gris para una nube de ceniza, más opaca y con grumos más anchos (`scale`). Los datos son los de la calima.",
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
    name: 'Línea de tormentas',
    description:
      "`style.precipitation` con la intensidad (`band: 'rate'`, de 0,5 a 40 mm/h): llueve solo en la línea, y en los núcleos caen más gotas, más largas y más marcadas. Las gotas caen inclinadas por el viento del suroeste. Fuera de la banda no hay nada que pintar.",
    dataset: 'rainStorm',
    style: { precipitation: { band: 'rate', range: [0.5, 40] } },
  },
  {
    id: 'precipitation-snow',
    group: 'precipitation',
    name: 'Nevada',
    description:
      "`look: 'snow'`: copos blancos con un borde fino que caen despacio, se mecen y el viento arrastra. Los mismos datos que la tormenta, como si toda fuera nieve; con `density` hay más o menos copos.",
    dataset: 'rainStorm',
    style: { precipitation: { look: 'snow', band: 'rate', range: [0.5, 40] } },
  },
  {
    id: 'precipitation-snow-line',
    group: 'precipitation',
    name: 'Lluvia y nieve según la cota',
    description:
      "`snow: { band: 't2m', below: 1 }`: nieva donde la temperatura a 2 m baja de 1 °C (el Pirineo) y llueve en el resto. La leyenda explica las dos. Sube `below` para que la nieve baje hacia el valle.",
    dataset: 'rainStorm',
    style: {
      precipitation: { band: 'rate', range: [0.5, 40], snow: { band: 't2m', below: 1 } },
    },
  },
  {
    id: 'time-particles',
    group: 'time',
    name: 'Pasada de modelo: el viento',
    description:
      '`options.times` trae 9 instantes de un modelo, uno cada 3 horas, y `options.current` el que se ve; `GBMapTimeControls` (abajo) lo mueve. Al cambiar de instante, el campo pasa al nuevo en `time.transition` ms y las partículas siguen vivas: con la transición parecida al paso de los controles (2 s), la borrasca parece avanzar. Los colores salen de la velocidad de todos los instantes, así que no cambian de significado. Con movimiento reducido o en pausa, salta.',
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
    name: 'Pasada de modelo: el frente nuboso',
    description:
      "Los mismos instantes con `style.clouds`: la nubosidad (`band: 'cover'`) de cada instante se interpola celda a celda, así que el frente entra desde el Atlántico y cruza la Península. Con `transition: 0` cambia de golpe.",
    dataset: 'frontRun',
    style: { clouds: { band: 'cover', range: [0, 100] }, time: { transition: 1800 } },
  },
  {
    id: 'time-rain',
    group: 'time',
    name: 'Pasada de modelo: la lluvia del frente',
    description:
      "Y con `style.precipitation` (`band: 'rate'`): llueve en el eje del frente, que avanza con cada instante. Las gotas que ya caen siguen; las nuevas nacen donde llueve en el instante de ahora.",
    dataset: 'frontRun',
    style: {
      precipitation: { band: 'rate', range: [0.5, 24] },
      time: { transition: 1800 },
    },
  },
  {
    id: 'particles-flood',
    group: 'particles',
    name: 'Velocidad del agua en una inundación',
    description:
      "Como la salida de un modelo hidráulico 2D: velocidad (`u`, `v`) y calado (banda `depth`) por celda. `mask: { threshold: { band: 'depth', min: 0.05 } }` deja solo las celdas con más de 5 cm de agua; fuera, el modelo da una deriva que no es agua. El color va por clases de velocidad, como los mapas de peligrosidad.",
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
    name: 'Radar por fotogramas',
    description:
      'Una capa `frames` enseña uno de sus fotogramas (`options.current`) y funde con el siguiente en `frames.fade` ms. `frames.preload` es cuántos tiene cargados a cada lado, y `raster` ajusta el color de todos. Aquí se ve uno quieto; para verla avanzar, «Capa de fotogramas» en la galería la enlaza con `GBMapTimeControls`.',
    dataset: 'storm',
    style: {
      frames: { fade: 300, preload: 2 },
      raster: { saturation: -0.2, contrast: 0.1 },
    },
  },
]

/** Presets agrupados en el orden de {@link STYLE_PRESET_GROUPS}, sin grupos vacíos. */
export const STYLE_PRESETS_BY_GROUP = (
  Object.entries(STYLE_PRESET_GROUPS) as [StylePresetGroup, string][]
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
