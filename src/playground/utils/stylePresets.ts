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
export type StylePresetGroup = 'basics' | 'data' | 'rules' | 'helpers' | 'performance'

/** Título de cada grupo, en el orden en que salen en el catálogo. */
export const STYLE_PRESET_GROUPS: Record<StylePresetGroup, string> = {
  basics: 'Básicos',
  data: 'Según los datos',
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
