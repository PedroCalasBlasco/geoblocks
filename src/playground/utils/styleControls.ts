import type { LayerStyle } from '@/map/types/style'
import { PATTERN_KINDS } from '@/core/utils/patterns'
import { LINE_DECORATION_DEFAULTS } from '@/map/layers/style/line'
import { POLYGON_EXTRUSION_DEFAULTS } from '@/map/layers/style/polygon'
import { CLUSTER_DEFAULTS } from '@/map/layers/style/cluster'
import { HEATMAP_DEFAULTS } from '@/map/layers/style/heatmap'
import { PARTICLES_DEFAULTS } from '@/map/layers/style/particles'
import { CLOUDS_DEFAULTS, CLOUDS_LOOK_DEFAULTS } from '@/map/layers/style/clouds'
import { CRESTS_DEFAULTS } from '@/map/layers/style/crests'
import { PRECIPITATION_COLORS, PRECIPITATION_DEFAULTS } from '@/map/layers/style/precipitation'
import { FIELD_TIME_DEFAULTS } from '@/map/layers/style/fieldTime'
import {
  ARROWS_DEFAULTS,
  BARBS_DEFAULTS,
  STREAMLINES_DEFAULTS,
  STREAMLINES_FLOW_DEFAULTS,
} from '@/map/layers/style/fieldSymbols'
import { POINT_PULSE_DEFAULTS } from '@/map/layers/style/pulse'
import { FRAMES_DEFAULTS } from '@/map/layers/style/frames'
import { DEFAULT_FEATURE_STATES, LAYER_STYLE_DEFAULTS } from '@/map/layers/style/resolve'
import type {
  LocalizedText,
  StyleControlField,
  StyleControlOption,
  StyleControlOptionGroup,
  StyleControlSection,
  StyleControlToggle,
  StylePropertySummary,
} from '../types'
import { initialDonut } from './styleDataControls'
import type { StylePresetGroup } from './stylePresets'

/**
 * Controles de formulario de la vista "Estilos": colores, radios, grosores,
 * opacidades y trazos. Editan el mismo objeto que el editor JSON, así que los
 * dos se mantienen sincronizados.
 */

/** Zoom máximo que ofrecen las paradas (el de las teselas habituales). */
export const MAX_STOP_ZOOM = 22

const CATEGORICAL_STEPS = [1, 2, 3, 4, 5, 6, 7, 8]
const ALERT_LEVELS = ['normal', 'amarillo', 'naranja', 'rojo']
const DIVERGING_STEPS = ['cool-3', 'cool-2', 'cool-1', 'mid', 'warm-1', 'warm-2', 'warm-3']
const SEQUENTIAL_STEPS = [100, 150, 200, 250, 300, 350, 400, 450, 500, 550, 600, 650, 700]

/** Token de la paleta categórica `n` (1 a 8). */
export function categoricalToken(n: number): string {
  return `var(--gb-data-cat-${n})`
}

/** Token de la rampa secuencial en el paso `step` (100 a 700). */
export function sequentialToken(step: number): string {
  return `var(--gb-data-seq-${step})`
}

/**
 * Colores del tema que ofrece el selector, además de uno libre. Los avisos
 * van aparte, avisando de que son solo para niveles de aviso.
 */
export const THEME_COLOR_GROUPS: StyleControlOptionGroup<string>[] = [
  {
    label: { es: 'Tema', en: 'Theme' },
    options: [
      { label: { es: 'Primario', en: 'Primary' }, value: 'var(--gb-color-primary)' },
      { label: { es: 'Superficie', en: 'Surface' }, value: 'var(--gb-color-surface)' },
      { label: { es: 'Texto', en: 'Text' }, value: 'var(--gb-color-text)' },
    ],
  },
  {
    label: { es: 'Categóricos', en: 'Categorical' },
    options: CATEGORICAL_STEPS.map((n) => ({
      label: { es: `Categórico ${n}`, en: `Categorical ${n}` },
      value: categoricalToken(n),
    })),
  },
  {
    label: { es: 'Secuenciales', en: 'Sequential' },
    options: SEQUENTIAL_STEPS.map((step) => ({
      label: { es: `Secuencial ${step}`, en: `Sequential ${step}` },
      value: sequentialToken(step),
    })),
  },
  {
    // Reservados a niveles de aviso: siempre con texto o icono (el `-text`,
    // para el icono sobre su relleno).
    label: { es: 'Avisos (solo niveles de aviso)', en: 'Alerts (alert levels only)' },
    options: ALERT_LEVELS.flatMap((level) => [
      { label: { es: `Aviso ${level}`, en: `Alert ${level}` }, value: `var(--gb-alert-${level})` },
      {
        label: { es: `Aviso ${level} (texto)`, en: `Alert ${level} (text)` },
        value: `var(--gb-alert-${level}-text)`,
      },
    ]),
  },
  {
    label: { es: 'Divergentes', en: 'Diverging' },
    options: DIVERGING_STEPS.map((step) => ({
      label: { es: `Divergente ${step}`, en: `Diverging ${step}` },
      value: `var(--gb-data-div-${step})`,
    })),
  },
]

const THEME_COLOR_VALUES = new Set(
  THEME_COLOR_GROUPS.flatMap((group) => group.options.map((option) => option.value)),
)

/** Indica si un color es uno de los tokens que ofrece el selector. */
export function isThemeColor(value: unknown): value is string {
  return typeof value === 'string' && THEME_COLOR_VALUES.has(value)
}

/** Patrones de trazo discontinuo; `undefined` es la línea continua. */
export const DASH_OPTIONS: StyleControlOption<number[] | undefined>[] = [
  { label: { es: 'Continua', en: 'Solid' }, value: undefined },
  { label: { es: 'Guiones', en: 'Dashes' }, value: [6, 3] },
  { label: { es: 'Guiones cortos', en: 'Short dashes' }, value: [4, 2] },
  { label: { es: 'Puntos', en: 'Dotted' }, value: [1, 3] },
  { label: { es: 'Guion y punto', en: 'Dash and dot' }, value: [8, 3, 1, 3] },
]

const OPACITY = { min: 0, max: 1, step: 0.05 } as const

/** Controles de los presets básicos y de datos: un poco de cada geometría. */
export const STYLE_CONTROL_SECTIONS: StyleControlSection[] = [
  {
    id: 'general',
    title: { es: 'General', en: 'General' },
    fields: [{ path: ['color'], label: { es: 'Color común', en: 'Shared color' }, kind: 'color' }],
  },
  {
    id: 'point',
    title: { es: 'Puntos', en: 'Points' },
    fields: [
      { path: ['point', 'color'], label: { es: 'Color', en: 'Color' }, kind: 'color' },
      {
        path: ['point', 'radius'],
        label: { es: 'Radio (px)', en: 'Radius (px)' },
        kind: 'range',
        min: 1,
        max: 20,
        step: 0.5,
        fallback: LAYER_STYLE_DEFAULTS.pointRadius,
      },
      {
        path: ['point', 'opacity'],
        label: { es: 'Opacidad', en: 'Opacity' },
        kind: 'range',
        ...OPACITY,
        fallback: LAYER_STYLE_DEFAULTS.pointOpacity,
      },
      {
        path: ['point', 'stroke', 'color'],
        label: { es: 'Color del borde', en: 'Outline color' },
        kind: 'color',
        fallback: LAYER_STYLE_DEFAULTS.pointStrokeColor,
      },
      {
        path: ['point', 'stroke', 'width'],
        label: { es: 'Grosor del borde (px)', en: 'Outline width (px)' },
        kind: 'range',
        min: 0,
        max: 6,
        step: 0.5,
        fallback: LAYER_STYLE_DEFAULTS.pointStrokeWidth,
      },
    ],
  },
  {
    id: 'line',
    title: { es: 'Líneas', en: 'Lines' },
    fields: [
      { path: ['line', 'color'], label: { es: 'Color', en: 'Color' }, kind: 'color' },
      {
        path: ['line', 'width'],
        label: { es: 'Grosor (px)', en: 'Width (px)' },
        kind: 'range',
        min: 0.5,
        max: 12,
        step: 0.5,
        fallback: LAYER_STYLE_DEFAULTS.lineWidth,
      },
      {
        path: ['line', 'opacity'],
        label: { es: 'Opacidad', en: 'Opacity' },
        kind: 'range',
        ...OPACITY,
        fallback: LAYER_STYLE_DEFAULTS.opacity,
      },
      { path: ['line', 'dash'], label: { es: 'Trazo', en: 'Dash' }, kind: 'dash' },
    ],
  },
  {
    id: 'polygon',
    title: { es: 'Polígonos', en: 'Polygons' },
    fields: [
      { path: ['polygon', 'fill'], label: { es: 'Relleno', en: 'Fill' }, kind: 'color' },
      {
        path: ['polygon', 'fillOpacity'],
        label: { es: 'Opacidad del relleno', en: 'Fill opacity' },
        kind: 'range',
        ...OPACITY,
        fallback: LAYER_STYLE_DEFAULTS.fillOpacity,
      },
      {
        path: ['polygon', 'stroke', 'color'],
        label: { es: 'Color del borde', en: 'Outline color' },
        kind: 'color',
      },
      {
        path: ['polygon', 'stroke', 'width'],
        label: { es: 'Grosor del borde (px)', en: 'Outline width (px)' },
        kind: 'range',
        min: 0,
        max: 8,
        step: 0.5,
        fallback: LAYER_STYLE_DEFAULTS.polygonStrokeWidth,
      },
      {
        path: ['polygon', 'stroke', 'dash'],
        label: { es: 'Trazo del borde', en: 'Outline dash' },
        kind: 'dash',
      },
    ],
  },
]

const STATIC_ONLY = ['fixed'] as const satisfies StyleControlField['modes']

const LINE_CAP_OPTIONS: StyleControlOption<string>[] = [
  { label: { es: 'Redondos', en: 'Round' }, value: 'round' },
  { label: { es: 'Planos', en: 'Butt' }, value: 'butt' },
  { label: { es: 'Cuadrados', en: 'Square' }, value: 'square' },
]

const LINE_JOIN_OPTIONS: StyleControlOption<string>[] = [
  { label: { es: 'Redondas', en: 'Round' }, value: 'round' },
  { label: { es: 'En punta', en: 'Miter' }, value: 'miter' },
  { label: { es: 'Biseladas', en: 'Bevel' }, value: 'bevel' },
]

const PATTERN_KIND_LABELS: Record<string, LocalizedText> = {
  none: { es: 'Ninguna', en: 'None' },
  diagonal: { es: 'Diagonal', en: 'Diagonal' },
  dots: { es: 'Puntos', en: 'Dots' },
  'diagonal-reverse': { es: 'Diagonal inversa', en: 'Reverse diagonal' },
  horizontal: { es: 'Horizontal', en: 'Horizontal' },
  vertical: { es: 'Vertical', en: 'Vertical' },
  grid: { es: 'Cuadrícula', en: 'Grid' },
}

/** Tramas, con «ninguna» primero: es el valor por defecto de categorías y clases. */
const PATTERN_KIND_OPTIONS: StyleControlOption<string>[] = ['none', ...PATTERN_KINDS].map(
  (kind) => ({ label: PATTERN_KIND_LABELS[kind] ?? kind, value: kind }),
)

/** Degradado con que empieza una línea al activarlo: la rampa secuencial. */
const INITIAL_GRADIENT = [
  [0, sequentialToken(200)],
  [1, sequentialToken(700)],
]

/** Altura inicial de una extrusión, en metros: se ve sin tapar el mapa. */
const INITIAL_EXTRUSION_HEIGHT = 2000

/** Controles de los presets de líneas: la línea, su borde, sus flechas y su degradado. */
export const LINE_CONTROL_SECTIONS: StyleControlSection[] = [
  {
    id: 'line',
    title: { es: 'Línea', en: 'Line' },
    fields: [
      { path: ['line', 'color'], label: { es: 'Color', en: 'Color' }, kind: 'color' },
      {
        path: ['line', 'width'],
        label: { es: 'Grosor (px)', en: 'Width (px)' },
        kind: 'range',
        min: 0.5,
        max: 12,
        step: 0.5,
        fallback: LAYER_STYLE_DEFAULTS.lineWidth,
      },
      {
        path: ['line', 'opacity'],
        label: { es: 'Opacidad', en: 'Opacity' },
        kind: 'range',
        ...OPACITY,
        fallback: LAYER_STYLE_DEFAULTS.opacity,
      },
      { path: ['line', 'dash'], label: { es: 'Trazo', en: 'Dash' }, kind: 'dash' },
      {
        path: ['line', 'cap'],
        label: { es: 'Extremos', en: 'Caps' },
        kind: 'choice',
        options: LINE_CAP_OPTIONS,
        modes: [...STATIC_ONLY],
        fallback: LAYER_STYLE_DEFAULTS.lineCap,
      },
      {
        path: ['line', 'join'],
        label: { es: 'Uniones', en: 'Joins' },
        kind: 'choice',
        options: LINE_JOIN_OPTIONS,
        modes: [...STATIC_ONLY],
        fallback: LAYER_STYLE_DEFAULTS.lineJoin,
      },
    ],
  },
  {
    id: 'casing',
    title: { es: 'Borde', en: 'Casing' },
    toggle: {
      path: ['line', 'casing'],
      label: { es: 'Con borde', en: 'With casing' },
      value: true,
    },
    fields: [
      {
        path: ['line', 'casing', 'color'],
        label: { es: 'Color', en: 'Color' },
        kind: 'color',
        modes: [...STATIC_ONLY],
        fallback: LINE_DECORATION_DEFAULTS.casingColor,
      },
      {
        path: ['line', 'casing', 'width'],
        label: { es: 'Grosor a cada lado (px)', en: 'Width on each side (px)' },
        kind: 'range',
        min: 0.5,
        max: 6,
        step: 0.5,
        modes: [...STATIC_ONLY],
        fallback: LINE_DECORATION_DEFAULTS.casingWidth,
      },
    ],
  },
  {
    id: 'arrows',
    title: { es: 'Flechas', en: 'Arrows' },
    toggle: {
      path: ['line', 'arrows'],
      label: { es: 'Con flechas', en: 'With arrows' },
      value: true,
    },
    fields: [
      { path: ['line', 'arrows', 'color'], label: { es: 'Color', en: 'Color' }, kind: 'color' },
      {
        path: ['line', 'arrows', 'size'],
        label: { es: 'Tamaño (px)', en: 'Size (px)' },
        kind: 'range',
        min: 4,
        max: 32,
        step: 1,
        fallback: LINE_DECORATION_DEFAULTS.arrowSize,
      },
      {
        path: ['line', 'arrows', 'spacing'],
        label: { es: 'Separación (px)', en: 'Spacing (px)' },
        kind: 'range',
        min: 20,
        max: 300,
        step: 10,
        modes: [...STATIC_ONLY],
        fallback: LINE_DECORATION_DEFAULTS.arrowSpacing,
      },
      {
        path: ['line', 'arrows', 'reverse'],
        label: { es: 'Al revés', en: 'Reversed' },
        kind: 'boolean',
      },
    ],
  },
  {
    id: 'gradient',
    title: { es: 'Degradado', en: 'Gradient' },
    toggle: {
      path: ['line', 'gradient'],
      label: { es: 'Con degradado', en: 'With gradient' },
      value: INITIAL_GRADIENT,
    },
    fields: [
      { path: ['line', 'gradient'], label: { es: 'Paradas', en: 'Stops' }, kind: 'gradient' },
    ],
  },
]

/** Controles de los presets de polígonos: relleno, borde, trama y extrusión. */
export const POLYGON_CONTROL_SECTIONS: StyleControlSection[] = [
  {
    id: 'fill',
    title: { es: 'Relleno', en: 'Fill' },
    fields: [
      { path: ['polygon', 'fill'], label: { es: 'Color', en: 'Color' }, kind: 'color' },
      {
        path: ['polygon', 'fillOpacity'],
        label: { es: 'Opacidad', en: 'Opacity' },
        kind: 'range',
        ...OPACITY,
        fallback: LAYER_STYLE_DEFAULTS.fillOpacity,
      },
    ],
  },
  {
    id: 'stroke',
    title: { es: 'Borde', en: 'Casing' },
    fields: [
      { path: ['polygon', 'stroke', 'color'], label: { es: 'Color', en: 'Color' }, kind: 'color' },
      {
        path: ['polygon', 'stroke', 'width'],
        label: { es: 'Grosor (px)', en: 'Width (px)' },
        kind: 'range',
        min: 0,
        max: 8,
        step: 0.5,
        fallback: LAYER_STYLE_DEFAULTS.polygonStrokeWidth,
      },
      { path: ['polygon', 'stroke', 'dash'], label: { es: 'Trazo', en: 'Dash' }, kind: 'dash' },
    ],
  },
  {
    id: 'pattern',
    title: { es: 'Trama', en: 'Pattern' },
    toggle: {
      path: ['polygon', 'pattern'],
      label: { es: 'Con trama', en: 'With pattern' },
      value: { kind: 'diagonal' },
    },
    fields: [
      {
        path: ['polygon', 'pattern', 'kind'],
        label: { es: 'Tipo', en: 'Type' },
        kind: 'choice',
        options: PATTERN_KIND_OPTIONS,
        isRequired: true,
      },
      { path: ['polygon', 'pattern', 'color'], label: { es: 'Color', en: 'Color' }, kind: 'color' },
    ],
  },
  {
    id: 'extrusion',
    title: { es: 'Extrusión 3D (MapLibre)', en: '3D extrusion (MapLibre)' },
    toggle: {
      path: ['polygon', 'extrusion'],
      label: { es: 'Con extrusión', en: 'With extrusion' },
      value: { height: INITIAL_EXTRUSION_HEIGHT },
    },
    fields: [
      {
        path: ['polygon', 'extrusion', 'height'],
        label: { es: 'Altura (m)', en: 'Height (m)' },
        kind: 'range',
        min: 0,
        max: 20000,
        step: 100,
        isRequired: true,
        fallback: INITIAL_EXTRUSION_HEIGHT,
      },
      {
        path: ['polygon', 'extrusion', 'base'],
        label: { es: 'Base (m)', en: 'Base (m)' },
        kind: 'range',
        min: 0,
        max: 10000,
        step: 100,
        fallback: POLYGON_EXTRUSION_DEFAULTS.base,
      },
      {
        path: ['polygon', 'extrusion', 'color'],
        label: { es: 'Color', en: 'Color' },
        kind: 'color',
      },
      {
        path: ['polygon', 'extrusion', 'opacity'],
        label: { es: 'Opacidad', en: 'Opacity' },
        kind: 'range',
        ...OPACITY,
        modes: [...STATIC_ONLY],
        fallback: POLYGON_EXTRUSION_DEFAULTS.opacity,
      },
    ],
  },
]

const POINT_TYPE_OPTIONS: StyleControlOption<string>[] = [
  { label: { es: 'Círculo', en: 'Circle' }, value: 'circle' },
  { label: { es: 'Marcador', en: 'Marker' }, value: 'marker' },
  { label: { es: 'Icono', en: 'Icon' }, value: 'icon' },
]

const MARKER_SHAPE_OPTIONS: StyleControlOption<string>[] = [
  { label: { es: 'Pin', en: 'Pin' }, value: 'pin' },
  { label: { es: 'Círculo', en: 'Circle' }, value: 'circle' },
  { label: { es: 'Cuadrado', en: 'Square' }, value: 'square' },
  { label: { es: 'Rombo', en: 'Diamond' }, value: 'diamond' },
]

const MARKER_ANCHOR_OPTIONS: StyleControlOption<string>[] = [
  { label: { es: 'Abajo', en: 'Bottom' }, value: 'bottom' },
  { label: { es: 'Centro', en: 'Center' }, value: 'center' },
]

/**
 * Iconos sugeridos en el buscador antes de escribir nada, por nombre (los
 * traduce el resolvedor de `provideIcons`). El genérico va primero: es el
 * `default` de categorías y clases, y el resto sigue en orden.
 */
const ICON_SUGGESTIONS: StyleControlOption<string>[] = [
  { label: { es: 'Marcador', en: 'Marker' }, value: 'mdi:map-marker' },
  { label: { es: 'Aforo', en: 'Gauging station' }, value: 'mdi:gauge' },
  { label: { es: 'Lluvia', en: 'Rain' }, value: 'mdi:weather-pouring' },
  { label: { es: 'Olas', en: 'Waves' }, value: 'mdi:waves' },
  { label: { es: 'Gota', en: 'Drop' }, value: 'mdi:water' },
  { label: { es: 'Flecha', en: 'Arrow' }, value: 'mdi:navigation' },
  { label: { es: 'Alerta', en: 'Alert' }, value: 'mdi:alert' },
  { label: { es: 'Casa', en: 'House' }, value: 'mdi:home' },
  { label: { es: 'Bandera', en: 'Flag' }, value: 'mdi:flag' },
  { label: { es: 'Estrella', en: 'Star' }, value: 'mdi:star' },
]

const POINT_TYPE_PATH = ['point', 'type'] as const
const ONLY_MARKERS = { path: POINT_TYPE_PATH, values: ['marker'], fallback: 'circle' }
const ONLY_CIRCLES = { path: POINT_TYPE_PATH, values: ['circle'], fallback: 'circle' }
const NOT_CIRCLES = { path: POINT_TYPE_PATH, values: ['marker', 'icon'], fallback: 'circle' }

/** En marcadores e iconos, los colores y el borde no pueden depender del zoom. */
const NO_ZOOM = [
  'fixed',
  'match',
  'steps',
  'interpolate',
] as const satisfies StyleControlField['modes']

const MARKER_STROKE_WIDTH: StyleControlField = {
  path: ['point', 'stroke', 'width'],
  label: { es: 'Grosor del borde (px)', en: 'Outline width (px)' },
  kind: 'range',
  min: 0,
  max: 6,
  step: 0.5,
  modes: [...NO_ZOOM],
}

/** Controles de los presets de marcadores e iconos. */
export const MARKER_CONTROL_SECTIONS: StyleControlSection[] = [
  {
    id: 'symbol',
    title: { es: 'Símbolo', en: 'Symbol' },
    fields: [
      {
        path: POINT_TYPE_PATH,
        label: { es: 'Tipo', en: 'Type' },
        kind: 'choice',
        options: POINT_TYPE_OPTIONS,
        modes: [...STATIC_ONLY],
        fallback: LAYER_STYLE_DEFAULTS.pointType,
      },
      {
        path: ['point', 'shape'],
        label: { es: 'Forma', en: 'Shape' },
        kind: 'choice',
        options: MARKER_SHAPE_OPTIONS,
        modes: [...STATIC_ONLY],
        fallback: LAYER_STYLE_DEFAULTS.markerShape,
        showWhen: ONLY_MARKERS,
      },
      {
        path: ['point', 'icon'],
        label: { es: 'Icono', en: 'Icon' },
        kind: 'icon',
        options: ICON_SUGGESTIONS,
        unsetLabel: { es: 'Sin icono', en: 'No icon' },
        showWhen: NOT_CIRCLES,
      },
      {
        path: ['point', 'anchor'],
        label: { es: 'Anclaje', en: 'Anchor' },
        kind: 'choice',
        options: MARKER_ANCHOR_OPTIONS,
        modes: [...STATIC_ONLY],
        showWhen: NOT_CIRCLES,
      },
    ],
  },
  {
    id: 'size',
    title: { es: 'Tamaño y giro', en: 'Size and rotation' },
    fields: [
      {
        path: ['point', 'size'],
        label: { es: 'Tamaño (px)', en: 'Size (px)' },
        kind: 'range',
        min: 8,
        max: 64,
        step: 1,
        fallback: LAYER_STYLE_DEFAULTS.markerSize,
        showWhen: NOT_CIRCLES,
      },
      {
        path: ['point', 'radius'],
        label: { es: 'Radio (px)', en: 'Radius (px)' },
        kind: 'range',
        min: 1,
        max: 20,
        step: 0.5,
        fallback: LAYER_STYLE_DEFAULTS.pointRadius,
        showWhen: ONLY_CIRCLES,
      },
      {
        path: ['point', 'rotation'],
        label: { es: 'Giro (°)', en: 'Rotation (°)' },
        kind: 'range',
        min: 0,
        max: 360,
        step: 5,
        fallback: LAYER_STYLE_DEFAULTS.rotation,
        showWhen: NOT_CIRCLES,
      },
      {
        path: ['point', 'opacity'],
        label: { es: 'Opacidad', en: 'Opacity' },
        kind: 'range',
        ...OPACITY,
        fallback: LAYER_STYLE_DEFAULTS.pointOpacity,
      },
    ],
  },
  {
    id: 'colors',
    title: { es: 'Colores', en: 'Colors' },
    fields: [
      { path: ['color'], label: { es: 'Color común', en: 'Shared color' }, kind: 'color' },
      {
        path: ['point', 'color'],
        label: { es: 'Color del símbolo', en: 'Symbol color' },
        kind: 'color',
      },
      {
        path: ['point', 'iconColor'],
        label: { es: 'Color del icono', en: 'Icon color' },
        kind: 'color',
        fallback: LAYER_STYLE_DEFAULTS.iconColor,
        showWhen: ONLY_MARKERS,
      },
      {
        path: ['point', 'stroke', 'color'],
        label: { es: 'Color del borde', en: 'Outline color' },
        kind: 'color',
        modes: [...NO_ZOOM],
        fallback: LAYER_STYLE_DEFAULTS.pointStrokeColor,
      },
      // El borde por defecto cambia con el tipo: un control para cada caso.
      {
        ...MARKER_STROKE_WIDTH,
        fallback: LAYER_STYLE_DEFAULTS.markerStrokeWidth,
        showWhen: ONLY_MARKERS,
      },
      {
        ...MARKER_STROKE_WIDTH,
        fallback: LAYER_STYLE_DEFAULTS.pointStrokeWidth,
        showWhen: { ...NOT_CIRCLES, values: ['circle', 'icon'] },
      },
    ],
  },
]

const LABEL_POSITION_OPTIONS: StyleControlOption<string>[] = [
  { label: { es: 'Debajo', en: 'Below' }, value: 'bottom' },
  { label: { es: 'Encima', en: 'Above' }, value: 'top' },
  { label: { es: 'Izquierda', en: 'Left' }, value: 'left' },
  { label: { es: 'Derecha', en: 'Right' }, value: 'right' },
  { label: { es: 'Centrada', en: 'Centered' }, value: 'center' },
]

/** Casilla de las etiquetas: al activarla, el nombre, que tienen todos los datos de prueba. */
const LABEL_TOGGLE: StyleControlToggle = {
  path: ['label'],
  label: { es: 'Con etiquetas', en: 'With labels' },
  value: { text: '{name}' },
}

/** Controles de los presets de etiquetas: texto, posición y contorno. */
export const LABEL_CONTROL_SECTIONS: StyleControlSection[] = [
  {
    id: 'label',
    title: { es: 'Etiqueta', en: 'Label' },
    toggle: LABEL_TOGGLE,
    fields: [
      { path: ['label', 'text'], label: { es: 'Texto', en: 'Text' }, kind: 'text' },
      {
        path: ['label', 'size'],
        label: { es: 'Tamaño (px)', en: 'Size (px)' },
        kind: 'range',
        min: 8,
        max: 32,
        step: 1,
        fallback: LAYER_STYLE_DEFAULTS.labelSize,
      },
      {
        path: ['label', 'color'],
        label: { es: 'Color', en: 'Color' },
        kind: 'color',
        fallback: LAYER_STYLE_DEFAULTS.labelColor,
      },
      { path: ['label', 'bold'], label: { es: 'Negrita', en: 'Bold' }, kind: 'boolean' },
      {
        path: ['label', 'decimals'],
        label: { es: 'Decimales', en: 'Decimals' },
        kind: 'range',
        min: 0,
        max: 6,
        step: 1,
        modes: [...STATIC_ONLY],
        fallback: LAYER_STYLE_DEFAULTS.labelDecimals,
      },
    ],
  },
  {
    id: 'placement',
    title: { es: 'Posición', en: 'Position' },
    dependsOn: LABEL_TOGGLE,
    fields: [
      {
        path: ['label', 'position'],
        label: { es: 'Posición (en puntos)', en: 'Position (on points)' },
        kind: 'choice',
        options: LABEL_POSITION_OPTIONS,
        modes: [...STATIC_ONLY],
        fallback: LAYER_STYLE_DEFAULTS.labelPosition,
      },
      {
        path: ['label', 'offset'],
        label: { es: 'Separación (px)', en: 'Spacing (px)' },
        kind: 'range',
        min: 0,
        max: 40,
        step: 1,
        modes: [...STATIC_ONLY],
        // Por defecto, lo que mide el símbolo más 3 px: no es un número fijo.
        unsetText: 'auto',
      },
      {
        path: ['label', 'minZoom'],
        label: { es: 'Desde el zoom', en: 'From zoom' },
        kind: 'range',
        min: 0,
        max: MAX_STOP_ZOOM,
        step: 1,
        modes: [...STATIC_ONLY],
        unsetText: { es: 'todos', en: 'all' },
      },
      {
        path: ['label', 'allowOverlap'],
        label: { es: 'Pintar aunque se solapen', en: 'Draw even when they overlap' },
        kind: 'boolean',
      },
    ],
  },
  {
    id: 'halo',
    title: { es: 'Contorno', en: 'Halo' },
    dependsOn: LABEL_TOGGLE,
    toggle: {
      path: ['label', 'halo'],
      label: { es: 'Con contorno', en: 'With halo' },
      value: undefined,
      isOnByDefault: true,
    },
    fields: [
      {
        path: ['label', 'halo', 'color'],
        label: { es: 'Color', en: 'Color' },
        kind: 'color',
        fallback: LAYER_STYLE_DEFAULTS.labelHaloColor,
      },
      {
        path: ['label', 'halo', 'width'],
        label: { es: 'Grosor (px)', en: 'Width (px)' },
        kind: 'range',
        min: 0,
        max: 6,
        step: 0.5,
        fallback: LAYER_STYLE_DEFAULTS.labelHaloWidth,
      },
    ],
  },
]

type FeatureStateName = keyof typeof DEFAULT_FEATURE_STATES

/** Texto del brillo por defecto de cada estado, para su opción sin valor. */
const GLOW_DEFAULT_LABELS: Record<FeatureStateName, LocalizedText> = {
  hover: { es: 'Por defecto (sin brillo)', en: 'Default (no glow)' },
  selected: { es: 'Por defecto (del color del elemento)', en: "Default (the feature's color)" },
  dimmed: { es: 'Por defecto (sin brillo)', en: 'Default (no glow)' },
}

/**
 * Controles de un estado, con los valores por defecto de ese estado. Los
 * estados solo admiten valores fijos: no hay modos.
 */
function stateFields(state: FeatureStateName): StyleControlField[] {
  function path(key: string): string[] {
    return ['states', state, key]
  }

  const defaults = DEFAULT_FEATURE_STATES[state]
  const fixed = { modes: [...STATIC_ONLY] }
  return [
    {
      path: path('grow'),
      label: { es: 'Crece (px)', en: 'Grows (px)' },
      kind: 'range',
      min: 0,
      max: 10,
      step: 0.5,
      fallback: defaults.grow,
      ...fixed,
    },
    { path: path('color'), label: { es: 'Color', en: 'Color' }, kind: 'color', ...fixed },
    {
      path: path('opacity'),
      label: { es: 'Opacidad', en: 'Opacity' },
      kind: 'range',
      ...OPACITY,
      fallback: defaults.opacity,
      ...fixed,
    },
    {
      path: path('fillOpacity'),
      label: { es: 'Más relleno (polígonos)', en: 'Extra fill (polygons)' },
      kind: 'range',
      ...OPACITY,
      fallback: defaults.fillOpacity,
      ...fixed,
    },
    {
      path: path('strokeColor'),
      label: { es: 'Color del borde', en: 'Outline color' },
      kind: 'color',
      fallback: defaults.strokeColor ?? undefined,
      ...fixed,
    },
    {
      path: path('strokeWidth'),
      label: { es: 'Grosor mínimo del borde (px)', en: 'Minimum outline width (px)' },
      kind: 'range',
      min: 0,
      max: 8,
      step: 0.5,
      ...fixed,
      // Atenuado, el borde se queda como está: no hay un número por defecto.
      ...(defaults.strokeColor === null
        ? { unsetText: { es: 'el suyo', en: 'its own' } }
        : { fallback: defaults.strokeWidth }),
    },
    {
      path: path('glow'),
      label: { es: 'Brillo', en: 'Glow' },
      kind: 'glow',
      unsetLabel: GLOW_DEFAULT_LABELS[state],
    },
  ]
}

/** Controles de los presets de estados: el tooltip y el aspecto de cada estado. */
export const STATE_CONTROL_SECTIONS: StyleControlSection[] = [
  {
    id: 'tooltip',
    title: { es: 'Tooltip', en: 'Tooltip' },
    fields: [
      {
        path: ['tooltip'],
        label: { es: 'Texto junto al puntero', en: 'Text next to the pointer' },
        kind: 'text',
      },
    ],
  },
  {
    id: 'hover',
    title: { es: 'Al pasar el puntero', en: 'On hover' },
    toggle: {
      path: ['states', 'hover'],
      label: { es: 'Cambia al pasar el puntero', en: 'Changes on hover' },
      value: undefined,
      isOnByDefault: true,
    },
    fields: stateFields('hover'),
  },
  {
    id: 'selected',
    title: { es: 'Seleccionado', en: 'Selected' },
    toggle: {
      path: ['states', 'selected'],
      label: { es: 'Cambia al seleccionarlo', en: 'Changes when selected' },
      value: undefined,
      isOnByDefault: true,
    },
    fields: stateFields('selected'),
  },
  {
    id: 'dimmed',
    title: { es: 'El resto, con uno seleccionado', en: 'The rest, while one is selected' },
    toggle: {
      path: ['states', 'dimmed'],
      label: { es: 'Atenuar el resto', en: 'Dim the rest' },
      value: true,
    },
    fields: stateFields('dimmed'),
  },
]

/** Casilla de la agrupación: sus valores por defecto ya dan grupos con su número. */
const CLUSTER_TOGGLE: StyleControlToggle = {
  path: ['cluster'],
  label: { es: 'Agrupar los puntos cercanos', en: 'Cluster nearby points' },
  value: true,
}

/** Los grupos dependen de sus puntos o de sus resúmenes, nunca del zoom. */
const CLUSTER_MODES = [
  'fixed',
  'match',
  'steps',
  'interpolate',
] as const satisfies StyleControlField['modes']

/** Controles de los presets de grupos de puntos. */
export const CLUSTER_CONTROL_SECTIONS: StyleControlSection[] = [
  {
    id: 'cluster',
    title: { es: 'Agrupar', en: 'Cluster' },
    toggle: CLUSTER_TOGGLE,
    fields: [
      {
        path: ['cluster', 'radius'],
        label: { es: 'Distancia para agrupar (px)', en: 'Cluster distance (px)' },
        kind: 'range',
        min: 10,
        max: 150,
        step: 5,
        modes: [...STATIC_ONLY],
        fallback: CLUSTER_DEFAULTS.radius,
      },
      {
        path: ['cluster', 'maxZoom'],
        label: { es: 'Sin agrupar desde el zoom', en: 'No clustering from zoom' },
        kind: 'range',
        min: 0,
        max: MAX_STOP_ZOOM,
        step: 1,
        modes: [...STATIC_ONLY],
        fallback: CLUSTER_DEFAULTS.maxZoom,
      },
      {
        path: ['cluster', 'minPoints'],
        label: { es: 'Puntos mínimos', en: 'Minimum points' },
        kind: 'range',
        min: 2,
        max: 20,
        step: 1,
        modes: [...STATIC_ONLY],
        fallback: CLUSTER_DEFAULTS.minPoints,
      },
      {
        path: ['cluster', 'zoomOnClick'],
        label: { es: 'Acercar al hacer clic', en: 'Zoom in on click' },
        kind: 'boolean',
        defaultChecked: true,
      },
    ],
  },
  {
    id: 'aggregate',
    title: { es: 'Resúmenes', en: 'Summaries' },
    dependsOn: CLUSTER_TOGGLE,
    fields: [
      {
        path: ['cluster', 'aggregate'],
        label: { es: 'Resumen', en: 'Summary' },
        kind: 'aggregate',
      },
    ],
  },
  {
    id: 'circle',
    title: { es: 'Círculo', en: 'Circle' },
    dependsOn: CLUSTER_TOGGLE,
    fields: [
      {
        path: ['cluster', 'size'],
        label: { es: 'Radio (px)', en: 'Radius (px)' },
        kind: 'range',
        min: 6,
        max: 60,
        step: 1,
        modes: [...CLUSTER_MODES],
        propertySource: 'cluster',
        // Por defecto crece por clases con los puntos del grupo: no es un número fijo.
        unsetText: { es: 'por puntos', en: 'point count' },
      },
      {
        path: ['cluster', 'color'],
        label: { es: 'Color', en: 'Color' },
        kind: 'color',
        modes: [...CLUSTER_MODES],
        propertySource: 'cluster',
      },
      {
        path: ['cluster', 'opacity'],
        label: { es: 'Opacidad', en: 'Opacity' },
        kind: 'range',
        ...OPACITY,
        modes: [...STATIC_ONLY],
        fallback: CLUSTER_DEFAULTS.opacity,
      },
      {
        path: ['cluster', 'stroke', 'color'],
        label: { es: 'Color del borde', en: 'Outline color' },
        kind: 'color',
        modes: [...STATIC_ONLY],
        fallback: CLUSTER_DEFAULTS.strokeColor,
      },
      {
        path: ['cluster', 'stroke', 'width'],
        label: { es: 'Grosor del borde (px)', en: 'Outline width (px)' },
        kind: 'range',
        min: 0,
        max: 6,
        step: 0.5,
        modes: [...STATIC_ONLY],
        fallback: CLUSTER_DEFAULTS.strokeWidth,
      },
    ],
  },
  {
    id: 'count',
    title: { es: 'Número', en: 'Count' },
    dependsOn: CLUSTER_TOGGLE,
    toggle: {
      path: ['cluster', 'count'],
      label: { es: 'Con el número de puntos', en: 'With the point count' },
      value: undefined,
      isOnByDefault: true,
    },
    fields: [
      {
        path: ['cluster', 'count', 'color'],
        label: { es: 'Color', en: 'Color' },
        kind: 'color',
        modes: [...STATIC_ONLY],
        fallback: CLUSTER_DEFAULTS.countColor,
      },
      {
        path: ['cluster', 'count', 'size'],
        label: { es: 'Tamaño (px)', en: 'Size (px)' },
        kind: 'range',
        min: 8,
        max: 24,
        step: 1,
        modes: [...STATIC_ONLY],
        fallback: CLUSTER_DEFAULTS.countSize,
      },
      {
        path: ['cluster', 'count', 'bold'],
        label: { es: 'Negrita', en: 'Bold' },
        kind: 'boolean',
        defaultChecked: true,
      },
    ],
  },
  {
    id: 'donut',
    title: { es: 'Anillo por categorías', en: 'Ring by category' },
    dependsOn: CLUSTER_TOGGLE,
    toggle: {
      path: ['cluster', 'donut'],
      label: { es: 'Con anillo', en: 'With ring' },
      value: undefined,
      initialValue: initialDonut,
    },
    fields: [
      { path: ['cluster', 'donut'], label: { es: 'Color', en: 'Color' }, kind: 'donut' },
      {
        path: ['cluster', 'donut', 'width'],
        label: { es: 'Grosor (px)', en: 'Width (px)' },
        kind: 'range',
        min: 1,
        max: 20,
        step: 1,
        modes: [...STATIC_ONLY],
        fallback: CLUSTER_DEFAULTS.donutWidth,
      },
    ],
  },
]

/** Casilla del mapa de calor: sus valores por defecto ya pintan la densidad. */
const HEATMAP_TOGGLE: StyleControlToggle = {
  path: ['heatmap'],
  label: { es: 'Mapa de calor', en: 'Heatmap' },
  value: true,
}

/** Lo que admite cambiar con el zoom en el mapa de calor (no con los datos). */
const ZOOM_ONLY = ['fixed', 'zoom'] as const satisfies StyleControlField['modes']

/** Rampa con que empieza una rampa propia: la secuencial del tema, como la de la librería. */
const INITIAL_HEATMAP_COLORS = [
  [0.15, sequentialToken(200)],
  [0.55, sequentialToken(400)],
  [1, sequentialToken(700)],
]

/** Controles de los presets de mapa de calor. */
export const HEATMAP_CONTROL_SECTIONS: StyleControlSection[] = [
  {
    id: 'heatmap',
    title: { es: 'Mancha', en: 'Blob' },
    toggle: HEATMAP_TOGGLE,
    fields: [
      {
        path: ['heatmap', 'radius'],
        label: { es: 'Radio (px)', en: 'Radius (px)' },
        kind: 'range',
        min: 1,
        max: 80,
        step: 1,
        modes: [...ZOOM_ONLY],
        fallback: HEATMAP_DEFAULTS.radius,
      },
      {
        path: ['heatmap', 'weight'],
        label: { es: 'Peso de cada punto', en: 'Weight of each point' },
        kind: 'range',
        min: 0,
        max: 2,
        step: 0.01,
        modes: ['fixed', 'match', 'steps', 'interpolate'],
        fallback: HEATMAP_DEFAULTS.weight,
      },
      {
        path: ['heatmap', 'intensity'],
        label: { es: 'Intensidad', en: 'Intensity' },
        kind: 'range',
        min: 0,
        max: 5,
        step: 0.1,
        modes: [...ZOOM_ONLY],
        fallback: HEATMAP_DEFAULTS.intensity,
      },
      {
        path: ['heatmap', 'opacity'],
        label: { es: 'Opacidad', en: 'Opacity' },
        kind: 'range',
        ...OPACITY,
        modes: [...ZOOM_ONLY],
        fallback: HEATMAP_DEFAULTS.opacity,
      },
      {
        path: ['heatmap', 'maxZoom'],
        label: { es: 'Puntos desde el zoom', en: 'Points from zoom' },
        kind: 'range',
        min: 0,
        max: MAX_STOP_ZOOM,
        step: 1,
        modes: [...STATIC_ONLY],
        unsetText: { es: 'nunca', en: 'never' },
      },
    ],
  },
  {
    id: 'heatmap-colors',
    title: { es: 'Rampa propia', en: 'Custom ramp' },
    dependsOn: HEATMAP_TOGGLE,
    toggle: {
      path: ['heatmap', 'colors'],
      label: {
        es: 'Con rampa propia (densidad de 0 a 1)',
        en: 'With a custom ramp (density from 0 to 1)',
      },
      value: INITIAL_HEATMAP_COLORS,
    },
    fields: [
      { path: ['heatmap', 'colors'], label: { es: 'Paradas', en: 'Stops' }, kind: 'gradient' },
    ],
  },
  {
    id: 'heatmap-legend',
    title: { es: 'Leyenda', en: 'Legend' },
    dependsOn: HEATMAP_TOGGLE,
    fields: [
      {
        path: ['heatmap', 'legend', 'title'],
        label: { es: 'Título (por defecto, «Densidad»)', en: 'Title (default: “Densidad”)' },
        kind: 'text',
        propertySource: 'none',
      },
    ],
  },
]

const RASTER_RESAMPLING_OPTIONS: StyleControlOption<string>[] = [
  { label: { es: 'Suavizado', en: 'Smooth' }, value: 'linear' },
  { label: { es: 'En bloques (por clases)', en: 'In blocks (for classes)' }, value: 'nearest' },
]

/** Un ajuste de color de -1 a 1, sin cambio en 0. */
function rasterAdjustment(key: string, label: LocalizedText): StyleControlField {
  return {
    path: ['raster', key],
    label,
    kind: 'range',
    min: -1,
    max: 1,
    step: 0.05,
    modes: [...STATIC_ONLY],
    fallback: 0,
  }
}

/** Controles de los presets de ráster: los ajustes de color y el remuestreo. */
export const RASTER_CONTROL_SECTIONS: StyleControlSection[] = [
  {
    id: 'raster',
    title: { es: 'Ajustes de la imagen', en: 'Image adjustments' },
    fields: [
      rasterAdjustment('brightness', { es: 'Brillo', en: 'Brightness' }),
      rasterAdjustment('contrast', { es: 'Contraste', en: 'Contrast' }),
      rasterAdjustment('saturation', { es: 'Saturación', en: 'Saturation' }),
      {
        path: ['raster', 'hueRotate'],
        label: { es: 'Giro del tono (°)', en: 'Hue rotation (°)' },
        kind: 'range',
        min: 0,
        max: 360,
        step: 5,
        modes: [...STATIC_ONLY],
        fallback: 0,
      },
      {
        path: ['raster', 'resampling'],
        label: { es: 'Al ampliar los píxeles', en: 'When pixels are enlarged' },
        kind: 'choice',
        options: RASTER_RESAMPLING_OPTIONS,
        modes: [...STATIC_ONLY],
        fallback: 'linear',
      },
    ],
  },
]

/** El color de las partículas solo puede depender de la velocidad, que es un número. */
const PARTICLE_COLOR_MODES = [
  'fixed',
  'steps',
  'interpolate',
] as const satisfies StyleControlField['modes']

/** Un ajuste numérico fijo de las partículas, con su valor por defecto de la librería. */
function particleSetting(
  key: keyof typeof PARTICLES_DEFAULTS & string,
  label: LocalizedText,
  range: { min: number; max: number; step: number },
): StyleControlField {
  return {
    path: ['particles', key],
    label,
    kind: 'range',
    ...range,
    modes: [...STATIC_ONLY],
    fallback: PARTICLES_DEFAULTS[key],
  }
}

/** Controles de los presets de campos de vectores: el color y el movimiento de las partículas. */
export const PARTICLE_CONTROL_SECTIONS: StyleControlSection[] = [
  {
    id: 'particles',
    title: { es: 'Partículas', en: 'Particles' },
    fields: [
      {
        path: ['particles', 'color'],
        label: { es: 'Color (fijo o según la velocidad)', en: 'Color (fixed or by speed)' },
        kind: 'color',
        modes: [...PARTICLE_COLOR_MODES],
        fallback: PARTICLES_DEFAULTS.color,
      },
      particleSetting(
        'width',
        { es: 'Grosor (px)', en: 'Width (px)' },
        { min: 0.5, max: 6, step: 0.5 },
      ),
      particleSetting(
        'density',
        { es: 'Densidad (por 100 × 100 px)', en: 'Density (per 100 × 100 px)' },
        { min: 5, max: 150, step: 5 },
      ),
      particleSetting('trail', { es: 'Estela', en: 'Trail' }, { min: 0, max: 0.99, step: 0.01 }),
      particleSetting('speed', { es: 'Velocidad', en: 'Speed' }, { min: 0, max: 20, step: 0.1 }),
    ],
  },
]

const CREST_MODE_OPTIONS: StyleControlOption<string>[] = [
  { label: { es: 'Textura y líneas', en: 'Texture and lines' }, value: 'both' },
  { label: { es: 'Solo textura', en: 'Texture only' }, value: 'texture' },
  { label: { es: 'Solo líneas', en: 'Lines only' }, value: 'lines' },
]

/** Un número de las crestas, con su valor por defecto de la librería. */
function crestSetting(
  key: 'spacing' | 'speed' | 'width',
  label: LocalizedText,
  range: { min: number; max: number; step: number },
): StyleControlField {
  return {
    path: ['crests', key],
    label,
    kind: 'range',
    ...range,
    modes: [...STATIC_ONLY],
    fallback: CRESTS_DEFAULTS[key],
  }
}

/** Controles de los presets de oleaje: cómo se pintan las crestas y su ritmo. */
export const CREST_CONTROL_SECTIONS: StyleControlSection[] = [
  {
    id: 'crests',
    title: { es: 'Crestas', en: 'Crests' },
    fields: [
      {
        path: ['crests', 'mode'],
        label: { es: 'Qué se pinta', en: 'What is drawn' },
        kind: 'choice',
        options: CREST_MODE_OPTIONS,
        modes: [...STATIC_ONLY],
        fallback: CRESTS_DEFAULTS.mode,
      },
      {
        path: ['crests', 'color'],
        label: { es: 'Color (fijo o según una banda)', en: 'Color (fixed or by a band)' },
        kind: 'color',
        modes: [...PARTICLE_COLOR_MODES],
        fallback: CRESTS_DEFAULTS.color,
      },
      {
        ...crestSetting(
          'width',
          { es: 'Grosor de las líneas (px)', en: 'Line width (px)' },
          { min: 0.5, max: 6, step: 0.1 },
        ),
        showWhen: { path: ['crests', 'mode'], values: ['both', 'lines'], fallback: 'both' },
      },
      {
        path: ['crests', 'foam'],
        label: { es: 'Espuma al romper', en: 'Foam when breaking' },
        kind: 'boolean',
        defaultChecked: true,
      },
    ],
  },
  {
    id: 'crests-motion',
    title: { es: 'Ritmo', en: 'Pace' },
    fields: [
      crestSetting(
        'spacing',
        { es: 'Separación (px por segundo de periodo)', en: 'Spacing (px per second of period)' },
        {
          min: 2,
          max: 20,
          step: 0.5,
        },
      ),
      crestSetting('speed', { es: 'Velocidad', en: 'Speed' }, { min: 0, max: 4, step: 0.1 }),
      {
        path: ['crests', 'shallow'],
        label: { es: 'Franja somera (m)', en: 'Shallow strip (m)' },
        kind: 'range',
        min: 1000,
        max: 30000,
        step: 500,
        modes: [...STATIC_ONLY],
        unsetText: { es: 'la de la máscara', en: "the mask's" },
      },
    ],
  },
]

const CLOUDS_LOOK_OPTIONS: StyleControlOption<string>[] = [
  { label: { es: 'Nubes', en: 'Clouds' }, value: 'clouds' },
  { label: { es: 'Calima o ceniza', en: 'Haze or ash' }, value: 'haze' },
]

/** Los ajustes de un velo que, sin valor, dependen del aspecto. */
const BY_LOOK = { es: 'el del aspecto', en: "the look's" }

/** Controles de los presets de nubes y calima (`style.clouds`). */
export const CLOUD_CONTROL_SECTIONS: StyleControlSection[] = [
  {
    id: 'clouds',
    title: { es: 'Velo', en: 'Veil' },
    fields: [
      {
        path: ['clouds', 'look'],
        label: { es: 'Aspecto', en: 'Look' },
        kind: 'choice',
        options: CLOUDS_LOOK_OPTIONS,
        modes: [...STATIC_ONLY],
        fallback: CLOUDS_DEFAULTS.look,
      },
      {
        path: ['clouds', 'color'],
        label: { es: 'Color', en: 'Color' },
        kind: 'color',
        modes: [...STATIC_ONLY],
        fallback: CLOUDS_LOOK_DEFAULTS.clouds.color,
      },
      {
        path: ['clouds', 'opacity'],
        label: { es: 'Opacidad máxima', en: 'Maximum opacity' },
        kind: 'range',
        min: 0.1,
        max: 1,
        step: 0.05,
        modes: [...STATIC_ONLY],
        unsetText: BY_LOOK,
      },
      {
        path: ['clouds', 'scale'],
        label: { es: 'Tamaño de los grumos (px)', en: 'Clump size (px)' },
        kind: 'range',
        min: 8,
        max: 120,
        step: 2,
        modes: [...STATIC_ONLY],
        unsetText: BY_LOOK,
      },
      {
        path: ['clouds', 'shadow'],
        label: { es: 'Sombra debajo', en: 'Shadow below' },
        kind: 'boolean',
        defaultChecked: CLOUDS_LOOK_DEFAULTS.clouds.shadow,
        showWhen: { path: ['clouds', 'look'], values: ['clouds'], fallback: 'clouds' },
      },
    ],
  },
  {
    id: 'clouds-motion',
    title: { es: 'Movimiento', en: 'Motion' },
    fields: [
      {
        path: ['clouds', 'speed'],
        label: { es: 'Velocidad', en: 'Speed' },
        kind: 'range',
        min: 0,
        max: 4,
        step: 0.1,
        modes: [...STATIC_ONLY],
        fallback: CLOUDS_DEFAULTS.speed,
      },
    ],
  },
]

const PRECIPITATION_LOOK_OPTIONS: StyleControlOption<string>[] = [
  { label: { es: 'Lluvia', en: 'Rain' }, value: 'rain' },
  { label: { es: 'Nieve', en: 'Snow' }, value: 'snow' },
]

/** Controles de los presets de lluvia y nieve (`style.precipitation`). */
export const PRECIPITATION_CONTROL_SECTIONS: StyleControlSection[] = [
  {
    id: 'precipitation',
    title: { es: 'Precipitación', en: 'Precipitation' },
    fields: [
      {
        path: ['precipitation', 'look'],
        label: { es: 'Aspecto (sin cota de nieve)', en: 'Look (without snow line)' },
        kind: 'choice',
        options: PRECIPITATION_LOOK_OPTIONS,
        modes: [...STATIC_ONLY],
        fallback: PRECIPITATION_DEFAULTS.look,
      },
      {
        path: ['precipitation', 'color'],
        label: { es: 'Color', en: 'Color' },
        kind: 'color',
        modes: [...STATIC_ONLY],
        fallback: PRECIPITATION_COLORS.rain,
      },
      {
        path: ['precipitation', 'density'],
        label: { es: 'Densidad', en: 'Density' },
        kind: 'range',
        min: 0.2,
        max: 3,
        step: 0.1,
        modes: [...STATIC_ONLY],
        fallback: PRECIPITATION_DEFAULTS.density,
      },
      {
        path: ['precipitation', 'speed'],
        label: { es: 'Velocidad', en: 'Speed' },
        kind: 'range',
        min: 0,
        max: 3,
        step: 0.1,
        modes: [...STATIC_ONLY],
        fallback: PRECIPITATION_DEFAULTS.speed,
      },
      {
        // Solo con cota de nieve: sin `snow.band` el estilo no sería válido.
        path: ['precipitation', 'snow', 'below'],
        label: { es: 'Nieva por debajo de (°C)', en: 'Snows below (°C)' },
        kind: 'range',
        min: -5,
        max: 6,
        step: 0.5,
        modes: [...STATIC_ONLY],
        unsetText: { es: 'sin cota de nieve', en: 'no snow line' },
        showWhen: { path: ['precipitation', 'snow', 'band'], values: ['t2m'] },
      },
    ],
  },
]

/** Controles de los presets de campos en el tiempo (`style.time`). */
export const TIME_CONTROL_SECTIONS: StyleControlSection[] = [
  {
    id: 'time',
    title: { es: 'Paso entre instantes', en: 'Step between instants' },
    fields: [
      {
        path: ['time', 'transition'],
        label: { es: 'Transición (ms; 0, de golpe)', en: 'Transition (ms; 0, instant)' },
        kind: 'range',
        min: 0,
        max: 4000,
        step: 100,
        modes: [...STATIC_ONLY],
        fallback: FIELD_TIME_DEFAULTS.transition,
      },
    ],
  },
]

const BARBS_UNIT_OPTIONS: StyleControlOption<string>[] = [
  { label: 'm/s', value: 'm/s' },
  { label: { es: 'Nudos', en: 'Knots' }, value: 'kt' },
  { label: 'km/h', value: 'km/h' },
]

/** Un número fijo de un símbolo quieto, con su valor por defecto de la librería. */
function symbolSetting(
  path: readonly [string, string],
  label: LocalizedText,
  range: { min: number; max: number; step: number },
  fallback: number,
): StyleControlField {
  return { path, label, kind: 'range', ...range, modes: [...STATIC_ONLY], fallback }
}

/** El color de un símbolo quieto: fijo o según la velocidad o una banda. */
function symbolColor(piece: string, fallback: string): StyleControlField {
  return {
    path: [piece, 'color'],
    label: { es: 'Color (fijo o según una banda)', en: 'Color (fixed or by a band)' },
    kind: 'color',
    modes: [...PARTICLE_COLOR_MODES],
    fallback,
  }
}

/**
 * Controles de los presets de símbolos quietos: cada grupo sale solo si la
 * capa pinta ese símbolo (una capa pinta uno solo).
 */
export const SYMBOL_CONTROL_SECTIONS: StyleControlSection[] = [
  {
    id: 'arrows',
    title: { es: 'Flechas', en: 'Arrows' },
    requires: ['arrows'],
    fields: [
      symbolColor('arrows', ARROWS_DEFAULTS.color),
      symbolSetting(
        ['arrows', 'spacing'],
        { es: 'Separación (px)', en: 'Spacing (px)' },
        { min: 12, max: 80, step: 1 },
        ARROWS_DEFAULTS.spacing,
      ),
      symbolSetting(
        ['arrows', 'width'],
        { es: 'Grosor (px)', en: 'Width (px)' },
        { min: 0.5, max: 5, step: 0.1 },
        ARROWS_DEFAULTS.width,
      ),
      {
        path: ['arrows', 'length'],
        label: { es: 'Largo fijo (px)', en: 'Fixed length (px)' },
        kind: 'range',
        min: 4,
        max: 60,
        step: 1,
        modes: [...STATIC_ONLY],
        unsetText: { es: 'según la velocidad', en: 'by speed' },
      },
    ],
  },
  {
    id: 'barbs',
    title: { es: 'Barbas', en: 'Barbs' },
    requires: ['barbs'],
    fields: [
      symbolColor('barbs', BARBS_DEFAULTS.color),
      symbolSetting(
        ['barbs', 'spacing'],
        { es: 'Separación (px)', en: 'Spacing (px)' },
        { min: 20, max: 90, step: 1 },
        BARBS_DEFAULTS.spacing,
      ),
      symbolSetting(
        ['barbs', 'width'],
        { es: 'Grosor (px)', en: 'Width (px)' },
        { min: 0.5, max: 4, step: 0.1 },
        BARBS_DEFAULTS.width,
      ),
      {
        path: ['barbs', 'units'],
        label: { es: 'Unidades de los datos', en: 'Data units' },
        kind: 'choice',
        options: BARBS_UNIT_OPTIONS,
        modes: [...STATIC_ONLY],
        fallback: BARBS_DEFAULTS.units,
      },
    ],
  },
  {
    id: 'streamlines',
    title: { es: 'Líneas de corriente', en: 'Streamlines' },
    requires: ['streamlines'],
    fields: [
      symbolColor('streamlines', STREAMLINES_DEFAULTS.color),
      symbolSetting(
        ['streamlines', 'spacing'],
        { es: 'Separación (px)', en: 'Spacing (px)' },
        { min: 10, max: 60, step: 1 },
        STREAMLINES_DEFAULTS.spacing,
      ),
      symbolSetting(
        ['streamlines', 'width'],
        { es: 'Grosor (px)', en: 'Width (px)' },
        { min: 0.5, max: 5, step: 0.1 },
        STREAMLINES_DEFAULTS.width,
      ),
      {
        path: ['streamlines', 'arrows'],
        label: { es: 'Puntas de flecha (quietas)', en: 'Arrowheads (static)' },
        kind: 'boolean',
        defaultChecked: true,
      },
    ],
  },
  {
    id: 'streamlines-flow',
    title: { es: 'Movimiento de las líneas', en: 'Line motion' },
    requires: ['streamlines'],
    toggle: {
      path: ['streamlines', 'flow'],
      label: { es: 'En movimiento', en: 'Moving' },
      value: true,
    },
    fields: [
      {
        path: ['streamlines', 'flow', 'speed'],
        label: { es: 'Velocidad de las ráfagas', en: 'Gust speed' },
        kind: 'range',
        min: 0.1,
        max: 3,
        step: 0.1,
        modes: [...STATIC_ONLY],
        fallback: STREAMLINES_FLOW_DEFAULTS.speed,
      },
    ],
  },
]

/** Controles de los presets de fotogramas: el paso entre ellos y los ajustes de la imagen. */
export const FRAMES_CONTROL_SECTIONS: StyleControlSection[] = [
  {
    id: 'frames',
    title: { es: 'Paso entre fotogramas', en: 'Step between frames' },
    fields: [
      {
        path: ['frames', 'fade'],
        label: { es: 'Fundido (ms)', en: 'Fade (ms)' },
        kind: 'range',
        min: 0,
        max: 2000,
        step: 50,
        modes: [...STATIC_ONLY],
        fallback: FRAMES_DEFAULTS.fade,
      },
      {
        path: ['frames', 'preload'],
        label: { es: 'Precargados a cada lado', en: 'Preloaded on each side' },
        kind: 'range',
        min: 0,
        max: 6,
        step: 1,
        modes: [...STATIC_ONLY],
        fallback: FRAMES_DEFAULTS.preload,
      },
    ],
  },
  ...RASTER_CONTROL_SECTIONS,
]

const LINE_PIECE = ['line'] as const
const POINT_PIECE = ['point'] as const

/** La velocidad del flujo puede depender de los datos, pero no del zoom. */
const NO_ZOOM_MODES = [
  'fixed',
  'match',
  'steps',
  'interpolate',
] as const satisfies StyleControlField['modes']

const WAVE_SIDE_OPTIONS: StyleControlOption<string>[] = [
  { label: { es: 'A la derecha', en: 'On the right' }, value: 'right' },
  { label: { es: 'A la izquierda', en: 'On the left' }, value: 'left' },
]

/** Un número fijo de un efecto, con su valor por defecto de la librería. */
function effectSetting(
  path: readonly string[],
  label: LocalizedText,
  range: { min: number; max: number; step: number },
  fallback: number,
): StyleControlField {
  return { path, label, kind: 'range', ...range, modes: [...STATIC_ONLY], fallback }
}

/** Color fijo de un efecto; sin él, el que diga la librería. */
function effectColor(path: readonly string[], fallback?: string): StyleControlField {
  return {
    path,
    label: { es: 'Color', en: 'Color' },
    kind: 'color',
    modes: [...STATIC_ONLY],
    fallback,
  }
}

/**
 * Controles de los presets de animaciones: la línea o el punto que se
 * anima, sus efectos (flujo, oleaje, pulso) y el control de toda la capa.
 * Cada grupo sale solo si la capa tiene esa geometría.
 */
export const ANIMATION_CONTROL_SECTIONS: StyleControlSection[] = [
  {
    id: 'animation-line',
    title: { es: 'Línea', en: 'Line' },
    requires: LINE_PIECE,
    fields: [
      { path: ['line', 'color'], label: { es: 'Color', en: 'Color' }, kind: 'color' },
      {
        path: ['line', 'width'],
        label: { es: 'Grosor (px)', en: 'Width (px)' },
        kind: 'range',
        min: 0.5,
        max: 12,
        step: 0.5,
        fallback: LAYER_STYLE_DEFAULTS.lineWidth,
      },
    ],
  },
  {
    id: 'flow',
    title: { es: 'Flujo', en: 'Flow' },
    requires: LINE_PIECE,
    toggle: { path: ['line', 'flow'], label: { es: 'Con flujo', en: 'With flow' }, value: true },
    fields: [
      effectColor(['line', 'flow', 'color'], LINE_DECORATION_DEFAULTS.flowColor),
      {
        path: ['line', 'flow', 'speed'],
        label: { es: 'Velocidad (patrones por segundo)', en: 'Speed (patterns per second)' },
        kind: 'range',
        min: 0,
        max: 4,
        step: 0.1,
        modes: [...NO_ZOOM_MODES],
        fallback: LINE_DECORATION_DEFAULTS.flowSpeed,
      },
      effectSetting(
        ['line', 'flow', 'width'],
        { es: 'Grosor (fracción de la línea)', en: 'Width (fraction of the line)' },
        { min: 0.1, max: 1, step: 0.05 },
        LINE_DECORATION_DEFAULTS.flowWidth,
      ),
      {
        path: ['line', 'flow', 'reverse'],
        label: { es: 'Al revés', en: 'Reversed' },
        kind: 'boolean',
      },
    ],
  },
  {
    id: 'waves',
    title: { es: 'Oleaje', en: 'Swell' },
    requires: LINE_PIECE,
    toggle: { path: ['line', 'waves'], label: { es: 'Con oleaje', en: 'With swell' }, value: true },
    fields: [
      {
        ...effectColor(['line', 'waves', 'color']),
        label: { es: 'Color (por defecto, el de la línea)', en: "Color (default: the line's)" },
      },
      effectSetting(
        ['line', 'waves', 'count'],
        { es: 'Ondas a la vez', en: 'Ripples at once' },
        { min: 1, max: 8, step: 1 },
        LINE_DECORATION_DEFAULTS.waveCount,
      ),
      effectSetting(
        ['line', 'waves', 'spacing'],
        { es: 'Separación (px)', en: 'Spacing (px)' },
        { min: 2, max: 20, step: 1 },
        LINE_DECORATION_DEFAULTS.waveSpacing,
      ),
      effectSetting(
        ['line', 'waves', 'width'],
        { es: 'Grosor de cada onda (px)', en: 'Width of each ripple (px)' },
        { min: 0.5, max: 5, step: 0.5 },
        LINE_DECORATION_DEFAULTS.waveWidth,
      ),
      effectSetting(
        ['line', 'waves', 'period'],
        { es: 'Periodo (s)', en: 'Period (s)' },
        { min: 0.5, max: 6, step: 0.5 },
        LINE_DECORATION_DEFAULTS.wavePeriod,
      ),
      {
        path: ['line', 'waves', 'side'],
        label: { es: 'Lado', en: 'Side' },
        kind: 'choice',
        options: WAVE_SIDE_OPTIONS,
        modes: [...STATIC_ONLY],
        fallback: LINE_DECORATION_DEFAULTS.waveSide,
      },
    ],
  },
  {
    id: 'animation-point',
    title: { es: 'Punto', en: 'Point' },
    requires: POINT_PIECE,
    fields: [
      { path: ['point', 'color'], label: { es: 'Color', en: 'Color' }, kind: 'color' },
      {
        path: ['point', 'radius'],
        label: { es: 'Radio (px)', en: 'Radius (px)' },
        kind: 'range',
        min: 1,
        max: 20,
        step: 0.5,
        fallback: LAYER_STYLE_DEFAULTS.pointRadius,
      },
    ],
  },
  {
    id: 'pulse',
    title: { es: 'Pulso', en: 'Pulse' },
    requires: POINT_PIECE,
    toggle: { path: ['point', 'pulse'], label: { es: 'Con pulso', en: 'With pulse' }, value: true },
    fields: [
      {
        ...effectColor(['point', 'pulse', 'color']),
        label: { es: 'Color (por defecto, el del punto)', en: "Color (default: the point's)" },
      },
      effectSetting(
        ['point', 'pulse', 'radius'],
        { es: 'Crece (px más allá del punto)', en: 'Grows (px beyond the point)' },
        { min: 2, max: 40, step: 1 },
        POINT_PULSE_DEFAULTS.radius,
      ),
      effectSetting(
        ['point', 'pulse', 'period'],
        { es: 'Periodo (s)', en: 'Period (s)' },
        { min: 0.3, max: 5, step: 0.1 },
        POINT_PULSE_DEFAULTS.period,
      ),
    ],
  },
  {
    id: 'animation',
    title: { es: 'Control de la capa', en: 'Layer control' },
    fields: [
      effectSetting(
        ['animation', 'speed'],
        { es: 'Velocidad de todos los efectos', en: 'Speed of all effects' },
        { min: 0, max: 3, step: 0.1 },
        1,
      ),
      {
        path: ['animation', 'paused'],
        label: { es: 'En pausa (versión quieta)', en: 'Paused (static version)' },
        kind: 'boolean',
      },
    ],
  },
]

/** Controles de cada grupo de presets que los tiene; el resto se edita solo en el JSON. */
export const STYLE_CONTROL_SECTIONS_BY_GROUP: Partial<
  Record<StylePresetGroup, StyleControlSection[]>
> = {
  basics: STYLE_CONTROL_SECTIONS,
  data: STYLE_CONTROL_SECTIONS,
  lines: LINE_CONTROL_SECTIONS,
  polygons: POLYGON_CONTROL_SECTIONS,
  markers: MARKER_CONTROL_SECTIONS,
  labels: LABEL_CONTROL_SECTIONS,
  states: STATE_CONTROL_SECTIONS,
  clusters: CLUSTER_CONTROL_SECTIONS,
  heatmap: HEATMAP_CONTROL_SECTIONS,
  raster: RASTER_CONTROL_SECTIONS,
  particles: PARTICLE_CONTROL_SECTIONS,
  crests: CREST_CONTROL_SECTIONS,
  symbols: SYMBOL_CONTROL_SECTIONS,
  clouds: CLOUD_CONTROL_SECTIONS,
  precipitation: PRECIPITATION_CONTROL_SECTIONS,
  time: TIME_CONTROL_SECTIONS,
  frames: FRAMES_CONTROL_SECTIONS,
  animations: ANIMATION_CONTROL_SECTIONS,
}

/** Indica si un control se enseña con el estilo actual (su `showWhen`, si lo tiene). */
export function isFieldVisible(style: LayerStyle, field: StyleControlField): boolean {
  if (!field.showWhen) return true
  const { path, values, fallback } = field.showWhen
  return values.includes(getStyleValue(style, path) ?? fallback)
}

/**
 * Indica si la pieza de una casilla está activa: hay valor y no es `false`
 * (`casing: false` la apaga igual que no ponerla). Con `isOnByDefault`, sin
 * valor también está activa.
 */
export function isToggleOn(style: LayerStyle, toggle: StyleControlToggle): boolean {
  const value = getStyleValue(style, toggle.path)
  if (value === false) return false
  return value !== undefined || toggle.isOnByDefault === true
}

/** Copia del estilo con la pieza de una casilla activada o apagada. */
export function setToggle(
  style: LayerStyle,
  toggle: StyleControlToggle,
  isOn: boolean,
  properties: StylePropertySummary[] = [],
): LayerStyle {
  if (!isOn) return setStyleValue(style, toggle.path, toggle.isOnByDefault ? false : undefined)
  const initial = toggle.initialValue ? toggle.initialValue(properties) : toggle.value
  // Copia por JSON: el valor inicial es JSON simple y puede llegar envuelto
  // en un proxy de Vue, que `structuredClone` no acepta.
  const value = initial === undefined ? undefined : JSON.parse(JSON.stringify(initial))
  return setStyleValue(style, toggle.path, value)
}

/**
 * Copia del estilo con un campo cambiado. Si era el último campo de una
 * pieza activa (`arrows: { reverse }`), la poda de objetos vacíos la
 * apagaría: se queda activa con sus valores por defecto (`true`).
 */
export function setFieldValue(
  style: LayerStyle,
  field: StyleControlField,
  value: unknown,
  toggle?: StyleControlToggle,
): LayerStyle {
  const next = setStyleValue(style, field.path, value)
  if (toggle?.value !== true || isToggleOn(next, toggle)) return next
  return setStyleValue(next, toggle.path, true)
}

/** Indica si un grupo de controles se enseña: su casilla y la de la que depende, activas. */
export function isSectionOn(style: LayerStyle, section: StyleControlSection): boolean {
  if (section.dependsOn && !isToggleOn(style, section.dependsOn)) return false
  return !section.toggle || isToggleOn(style, section.toggle)
}

const HEX_COLOR = /^#[0-9a-f]{6}$/i

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * Lee la propiedad de `style` en `path`.
 *
 * @returns El valor, o `undefined` si falta algún tramo de la ruta.
 */
export function getStyleValue(style: LayerStyle, path: readonly string[]): unknown {
  let current: unknown = style
  for (const key of path) {
    if (!isPlainObject(current)) return undefined
    current = current[key]
  }
  return current
}

/**
 * Devuelve una copia de `style` con `value` en `path`, sin tocar el original.
 * Con `undefined` quita la propiedad y los objetos que se queden vacíos, para
 * que el JSON no acumule `{}` al volver a los valores por defecto.
 */
export function setStyleValue(
  style: LayerStyle,
  path: readonly string[],
  value: unknown,
): LayerStyle {
  return setIn(style, path, value) ?? {}
}

function setIn(
  target: unknown,
  path: readonly string[],
  value: unknown,
): Record<string, unknown> | undefined {
  const [key, ...rest] = path
  const copy: Record<string, unknown> = isPlainObject(target) ? { ...target } : {}
  if (key === undefined) return copy
  const next = rest.length === 0 ? value : setIn(copy[key], rest, value)
  if (next === undefined) delete copy[key]
  else copy[key] = next
  return Object.keys(copy).length === 0 ? undefined : copy
}

/**
 * Indica si un valor es una expresión (`get`, `match`, `zoom`...) en vez de
 * un literal: los controles no la editan y remiten al JSON.
 */
export function isStyleExpression(value: unknown): boolean {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Indica si un color es un hex de 6 cifras, el único que entiende `<input type="color">`. */
export function isHexColor(value: unknown): value is string {
  return typeof value === 'string' && HEX_COLOR.test(value)
}

/** Índice de `dash` en `DASH_OPTIONS`, o -1 si es un patrón que no está en la lista. */
export function dashOptionIndex(dash: unknown): number {
  const key = JSON.stringify(dash)
  return DASH_OPTIONS.findIndex((option) => JSON.stringify(option.value) === key)
}

/** Una parada `[clave, valor]`: zoom, umbral de una clase o punto de una rampa. */
export type Stop<T> = [number, T]

/** Una parada `[zoom, valor]` de un número que cambia con el zoom. */
export type ZoomStop = Stop<number>

/** Paradas con que empieza un valor al pasar de fijo a "por zoom". */
const INITIAL_STOP_ZOOMS = [6, 12] as const

/** Distancia en zoom de una parada nueva respecto a la última. */
const NEW_STOP_ZOOM_GAP = 2

/** Paradas que deja como mínimo quitar una, para que siga habiendo un tramo. */
const MIN_STOPS = 2

/** Indica si `value` es una lista no vacía de paradas `[número, valor]` que cumplen `isValue`. */
export function isStopList<T>(value: unknown, isValue: (v: unknown) => v is T): value is Stop<T>[] {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.every(
      (stop) =>
        Array.isArray(stop) && stop.length === 2 && typeof stop[0] === 'number' && isValue(stop[1]),
    )
  )
}

function isNumber(value: unknown): value is number {
  return typeof value === 'number'
}

/**
 * Indica si un valor es numérico por zoom (`{ zoom: [[z, n], ...] }`), el
 * único tipo de expresión de zoom que editan los controles.
 */
export function isNumberZoomValue(value: unknown): value is { zoom: ZoomStop[] } {
  return isPlainObject(value) && Object.keys(value).length === 1 && isStopList(value.zoom, isNumber)
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

/**
 * Paradas iniciales a partir de un valor fijo: el valor en zoom 6 y el doble
 * en zoom 12 (o la mitad del rango si el valor es 0), dentro de los límites.
 */
export function initialZoomStops(fixed: number, min: number, max: number): ZoomStop[] {
  const [near, far] = INITIAL_STOP_ZOOMS
  const grown = fixed === 0 ? (min + max) / 2 : fixed * 2
  return [
    [near, clamp(fixed, min, max)],
    [far, clamp(grown, min, max)],
  ]
}

/** Copia de las paradas ordenada por clave, como piden los dos motores. */
function sortStops<T>(stops: Stop<T>[]): Stop<T>[] {
  return [...stops].sort(([a], [b]) => a - b)
}

/**
 * Cambia la parada `index`. Una clave que ya usa otra parada se ignora:
 * MapLibre exige paradas estrictamente crecientes.
 */
export function updateStop<T>(stops: Stop<T>[], index: number, stop: Stop<T>): Stop<T>[] {
  const clash = stops.some(([key], i) => i !== index && key === stop[0])
  if (clash || !Number.isFinite(stop[0]) || index < 0 || index >= stops.length) return stops
  return sortStops(stops.map((current, i) => (i === index ? stop : current)))
}

/**
 * Añade una parada de zoom detrás de la última, con su mismo valor.
 *
 * @returns Las mismas paradas si la última ya está en `MAX_STOP_ZOOM`.
 */
export function addZoomStop(stops: ZoomStop[]): ZoomStop[] {
  const last = stops[stops.length - 1]
  if (!last) return [[INITIAL_STOP_ZOOMS[0], 0]]
  if (last[0] >= MAX_STOP_ZOOM) return stops
  return [...stops, [Math.min(last[0] + NEW_STOP_ZOOM_GAP, MAX_STOP_ZOOM), last[1]]]
}

/**
 * Añade una parada de datos detrás de la última, con su mismo valor y a la
 * misma distancia que las dos últimas (o una unidad si solo hay una).
 */
export function addDataStop<T>(stops: Stop<T>[]): Stop<T>[] {
  const last = stops[stops.length - 1]
  if (!last) return stops
  const previous = stops[stops.length - 2]
  const gap = previous ? last[0] - previous[0] : 1
  return [...stops, [last[0] + (gap > 0 ? gap : 1), last[1]]]
}

/** Quita la parada `index`, siempre que queden al menos `minCount`. */
export function removeStop<T>(stops: Stop<T>[], index: number, minCount = MIN_STOPS): Stop<T>[] {
  if (stops.length <= minCount) return stops
  return stops.filter((_, i) => i !== index)
}

/** Una parada `[posición de 0 a 1, color]` de un degradado a lo largo de una línea. */
export type GradientStop = Stop<string>

/**
 * Añade una parada al degradado en el centro del tramo más largo, con el
 * color de su parada izquierda: el degradado no cambia hasta que se edita.
 */
export function addGradientStop(stops: GradientStop[]): GradientStop[] {
  let widest = -1
  let widestGap = 0
  stops.forEach(([position], i) => {
    const next = stops[i + 1]
    if (next && next[0] - position > widestGap) {
      widestGap = next[0] - position
      widest = i
    }
  })
  const left = stops[widest]
  if (!left) return stops
  const middle: GradientStop = [Number((left[0] + widestGap / 2).toFixed(3)), left[1]]
  return sortStops([...stops, middle])
}

/** Indica si un valor es un degradado que editan los controles: paradas `[número, color]`. */
export function isGradientValue(value: unknown): value is GradientStop[] {
  return isStopList(value, (v): v is string => typeof v === 'string')
}
