import GBButton from '@/forms/components/GBButton.vue'
import GBIconButton from '@/forms/components/GBIconButton.vue'
import GBInput from '@/forms/components/GBInput.vue'
import GBSelect from '@/forms/components/GBSelect.vue'
import GBCheckbox from '@/forms/components/GBCheckbox.vue'
import GBSwitch from '@/forms/components/GBSwitch.vue'
import GBRadioGroup from '@/forms/components/GBRadioGroup.vue'
import GBDatePicker from '@/forms/components/GBDatePicker.vue'
import GBDateRangePicker from '@/forms/components/GBDateRangePicker.vue'
import GBSearchInput from '@/forms/components/GBSearchInput.vue'
import GBMenu from '@/forms/components/GBMenu.vue'
import type { MenuEntry, MenuItem } from '@/forms/types/MenuProps'
import type { DateRangePreset, DateRangePresetId } from '@/forms/types/DateRangePickerProps'
import FormFieldDemo from './components/FormFieldDemo.vue'
import FormsDemo from './components/FormsDemo.vue'
import CollapsibleDemo from './components/CollapsibleDemo.vue'
import LayersPanelDemo from './components/LayersPanelDemo.vue'
import GBSlider from '@/forms/components/GBSlider.vue'
import GBTreeList from '@/forms/components/GBTreeList.vue'
import {
  ICON_VALUE_DOC,
  TREE_NODE_ACTION_DOC,
  TREE_NODE_DOC,
  TREE_SELECTION_DOC,
  TREE_SLOT_DOC,
} from './typeDocs'
import { DEMO_TREE, layersPanelExample } from './utils/treeListExample'
import type { EventDoc, PropField } from './propTypes'
import type { RegistryEntry } from './registry'
import type { LocalizedText } from './types'
import {
  DEMO_CUSTOM_PRESET,
  DEMO_SOURCES,
  DEMO_STATIONS,
  demoFetchSuggestions,
  formsToProps,
  formsToSnippet,
  iconField,
} from './utils/formsExample'

/**
 * Entradas de la categoría "Formularios" (dominio `forms`). Van aparte de
 * `registry.ts` por tamaño; `registry` las incluye al final.
 */

/** Tema de las primitivas: sin prop ni provideTheme heredan el del contenedor. */
const THEME_FIELD: PropField = {
  key: 'theme',
  label: { es: 'Tema', en: 'Theme' },
  type: 'select',
  options: ['', 'dark', 'light'],
  default: '',
  description: {
    es: 'Vacío: hereda el tema global (provideTheme) o, sin él, el del contenedor.',
    en: "Empty: inherits the global theme (provideTheme) or, without one, the container's.",
  },
}

const SIZE_FIELD: PropField = {
  key: 'size',
  label: { es: 'Tamaño', en: 'Size' },
  type: 'select',
  options: ['sm', 'md', 'lg'],
  default: 'md',
  description: {
    es: 'Alto de 28, 36 o 44 px (--gb-control-height-*).',
    en: 'Height of 28, 36 or 44 px (--gb-control-height-*).',
  },
}

const VARIANT_OPTIONS = ['primary', 'secondary', 'ghost', 'danger']

/** Etiqueta, ayuda, error, obligatorio, deshabilitado, tamaño y tema: comunes a los campos. */
function fieldFields(label: string): PropField[] {
  return [
    { key: 'label', label: { es: 'Etiqueta', en: 'Label' }, type: 'string', default: label },
    { key: 'hint', label: { es: 'Ayuda', en: 'Hint' }, type: 'string', default: '' },
    {
      key: 'error',
      label: { es: 'Error', en: 'Error' },
      type: 'string',
      default: '',
      description: {
        es: 'Texto bajo el campo y aria-invalid.',
        en: 'Text below the field, plus aria-invalid.',
      },
    },
    {
      key: 'required',
      label: { es: 'Obligatorio', en: 'Required' },
      type: 'boolean',
      default: false,
    },
    {
      key: 'disabled',
      label: { es: 'Deshabilitado', en: 'Disabled' },
      type: 'boolean',
      default: false,
    },
    SIZE_FIELD,
    THEME_FIELD,
  ]
}

function MODEL_EVENT(
  payload: string,
  description: LocalizedText = {
    es: 'Nuevo valor (para v-model).',
    en: 'New value (for v-model).',
  },
): EventDoc {
  return {
    name: 'update:modelValue',
    payload,
    description,
  }
}

/** Bindings que devuelven el valor emitido al estado del preview (v-model) y lo registran. */
function modelBindings(eventName = 'update:modelValue', key = 'modelValue') {
  const handler = `on${eventName.charAt(0).toUpperCase()}${eventName.slice(1)}`
  return (values: Record<string, unknown>, log: (name: string, payload?: unknown) => void) => ({
    [handler]: (value: unknown) => {
      values[key] = value
      log(eventName, value)
    },
  })
}

const BUTTON_SCHEMA: PropField[] = [
  {
    key: 'variant',
    label: { es: 'Variante', en: 'Variant' },
    type: 'select',
    options: VARIANT_OPTIONS,
    default: 'primary',
  },
  SIZE_FIELD,
  iconField('icon', { es: 'Icono', en: 'Icon' }, 'guardar'),
  {
    key: 'iconPosition',
    label: { es: 'Lado del icono', en: 'Icon side' },
    type: 'select',
    options: ['start', 'end'],
    default: 'start',
  },
  {
    key: 'loading',
    label: { es: 'Cargando', en: 'Loading' },
    type: 'boolean',
    default: false,
    description: {
      es: 'Indicador de carga, aria-busy y no emite click.',
      en: 'Loading indicator, aria-busy, and no click is emitted.',
    },
  },
  {
    key: 'disabled',
    label: { es: 'Deshabilitado', en: 'Disabled' },
    type: 'boolean',
    default: false,
  },
  {
    key: 'block',
    label: { es: 'Ancho completo', en: 'Full width' },
    type: 'boolean',
    default: false,
  },
  {
    key: 'type',
    label: { es: 'Tipo nativo', en: 'Native type' },
    type: 'select',
    options: ['button', 'submit', 'reset'],
    default: 'button',
  },
  THEME_FIELD,
]

const ICON_BUTTON_SCHEMA: PropField[] = [
  iconField('icon', { es: 'Icono', en: 'Icon' }, 'filtro'),
  {
    key: 'label',
    label: { es: 'Nombre accesible', en: 'Accessible name' },
    type: 'string',
    default: 'Filtros',
    description: {
      es: 'Obligatorio: aria-label y tooltip.',
      en: 'Required: aria-label and tooltip.',
    },
  },
  {
    key: 'variant',
    label: { es: 'Variante', en: 'Variant' },
    type: 'select',
    options: VARIANT_OPTIONS,
    default: 'ghost',
  },
  SIZE_FIELD,
  {
    key: 'pressed',
    label: { es: 'Interruptor (v-model:pressed)', en: 'Toggle (v-model:pressed)' },
    type: 'select',
    options: ['', 'false', 'true'],
    default: 'false',
    description: {
      es: 'Vacío: botón normal, sin aria-pressed.',
      en: 'Empty: a plain button, without aria-pressed.',
    },
  },
  { key: 'loading', label: { es: 'Cargando', en: 'Loading' }, type: 'boolean', default: false },
  {
    key: 'disabled',
    label: { es: 'Deshabilitado', en: 'Disabled' },
    type: 'boolean',
    default: false,
  },
  THEME_FIELD,
]

/** Etiqueta solo para lectores de pantalla (`GBInput`, `GBSelect`, `GBSlider`). */
const HIDE_LABEL_FIELD: PropField = {
  key: 'hideLabel',
  label: { es: 'Ocultar etiqueta', en: 'Hide label' },
  type: 'boolean',
  default: false,
  description: {
    es: 'Solo a la vista: los lectores de pantalla la siguen leyendo.',
    en: 'Only visually: screen readers still read it.',
  },
}

const INPUT_SCHEMA: PropField[] = [
  {
    key: 'modelValue',
    label: { es: 'Valor (v-model)', en: 'Value (v-model)' },
    type: 'string',
    default: '',
    description: {
      es: 'Con type="number" se emite un número.',
      en: 'With type="number" a number is emitted.',
    },
  },
  {
    key: 'type',
    label: { es: 'Tipo', en: 'Type' },
    type: 'select',
    options: ['text', 'number', 'email', 'password', 'tel', 'url', 'search'],
    default: 'text',
  },
  ...fieldFields('Nombre de la estación'),
  HIDE_LABEL_FIELD,
  {
    key: 'placeholder',
    label: { es: 'Placeholder', en: 'Placeholder' },
    type: 'string',
    default: 'p. ej. Aranjuez',
  },
  {
    key: 'unit',
    label: { es: 'Unidad', en: 'Unit' },
    type: 'string',
    default: '',
    description: {
      es: 'Texto a la derecha, anunciado con el campo (m³/s, mm...).',
      en: 'Text on the right, announced with the field (m³/s, mm...).',
    },
  },
  iconField('prefixIcon', { es: 'Icono a la izquierda', en: 'Left icon' }, 'estacion'),
  iconField('suffixIcon', { es: 'Icono a la derecha', en: 'Right icon' }),
  {
    key: 'clearable',
    label: { es: 'Botón de borrar', en: 'Clear button' },
    type: 'boolean',
    default: true,
  },
  {
    key: 'readonly',
    label: { es: 'Solo lectura', en: 'Read-only' },
    type: 'boolean',
    default: false,
  },
  {
    key: 'step',
    label: { es: 'Paso de ↑/↓ (number)', en: '↑/↓ step (number)' },
    type: 'number',
    default: 1,
    min: 0.01,
    step: 0.5,
  },
]

const SELECT_SCHEMA: PropField[] = [
  ...fieldFields('Estación'),
  HIDE_LABEL_FIELD,
  {
    key: 'multiple',
    label: { es: 'Selección múltiple', en: 'Multiple selection' },
    type: 'boolean',
    default: false,
  },
  {
    key: 'searchable',
    label: { es: 'Búsqueda', en: 'Search' },
    type: 'boolean',
    default: true,
    description: {
      es: 'Sin ella, escribir salta a la opción que empieza por esas letras.',
      en: 'Without it, typing jumps to the option that starts with those letters.',
    },
  },
  {
    key: 'clearable',
    label: { es: 'Botón de borrar', en: 'Clear button' },
    type: 'boolean',
    default: true,
  },
  {
    key: 'placeholder',
    label: { es: 'Placeholder', en: 'Placeholder' },
    type: 'string',
    default: '',
  },
  {
    key: 'maxChips',
    label: { es: 'Chips visibles (múltiple)', en: 'Visible chips (multiple)' },
    type: 'number',
    default: 0,
    min: 0,
    max: 10,
    description: { es: '0: todos.', en: '0: all of them.' },
  },
  {
    key: 'noOptionsText',
    label: { es: 'Texto sin resultados', en: 'No-results text' },
    type: 'string',
    default: '',
  },
]

const CHECKBOX_SCHEMA: PropField[] = [
  {
    key: 'modelValue',
    label: { es: 'Marcado (v-model)', en: 'Checked (v-model)' },
    type: 'boolean',
    default: true,
  },
  {
    key: 'indeterminate',
    label: { es: 'Indeterminado', en: 'Indeterminate' },
    type: 'boolean',
    default: false,
  },
  ...fieldFields('Solo estaciones con aviso activo'),
]

const SWITCH_SCHEMA: PropField[] = [
  {
    key: 'modelValue',
    label: { es: 'Encendido (v-model)', en: 'On (v-model)' },
    type: 'boolean',
    default: true,
  },
  {
    key: 'label',
    label: { es: 'Etiqueta', en: 'Label' },
    type: 'string',
    default: 'Actualizar cada 5 minutos',
  },
  { key: 'hint', label: { es: 'Ayuda', en: 'Hint' }, type: 'string', default: '' },
  {
    key: 'labelPosition',
    label: { es: 'Lado de la etiqueta', en: 'Label side' },
    type: 'select',
    options: ['end', 'start'],
    default: 'end',
  },
  {
    key: 'disabled',
    label: { es: 'Deshabilitado', en: 'Disabled' },
    type: 'boolean',
    default: false,
  },
  SIZE_FIELD,
  THEME_FIELD,
]

const RADIO_SCHEMA: PropField[] = [
  {
    key: 'modelValue',
    label: { es: 'Valor (v-model)', en: 'Value (v-model)' },
    type: 'select',
    options: ['', ...DEMO_SOURCES.map((option) => String(option.value))],
    default: 'observado',
  },
  ...fieldFields('Fuente de datos'),
  {
    key: 'orientation',
    label: { es: 'Disposición', en: 'Orientation' },
    type: 'select',
    options: ['vertical', 'horizontal'],
    default: 'vertical',
  },
]

const FORM_FIELD_SCHEMA: PropField[] = [
  ...fieldFields('Opacidad de la capa'),
  {
    key: 'as',
    label: { es: 'Elemento raíz', en: 'Root element' },
    type: 'select',
    options: ['div', 'fieldset'],
    default: 'div',
    description: {
      es: 'fieldset + legend para agrupar varios controles.',
      en: 'fieldset + legend to group several controls.',
    },
  },
]

/** Límites de ejemplo de los selectores de fecha (campo solo del playground). */
const LIMIT_FIELD: PropField = {
  key: 'limit',
  label: { es: 'Límites (min/max)', en: 'Limits (min/max)' },
  type: 'select',
  options: ['sin límites', 'hasta hoy', 'desde hoy'],
  optionLabels: {
    'sin límites': { es: 'sin límites', en: 'no limits' },
    'hasta hoy': { es: 'hasta hoy', en: 'up to today' },
    'desde hoy': { es: 'desde hoy', en: 'from today' },
  },
  default: 'sin límites',
  playgroundOnly: true,
  description: {
    es: '"Hasta hoy" fija max = ahora; "desde hoy", min = hoy.',
    en: '"Up to today" sets max = now; "from today", min = today.',
  },
}

function limitProps(limit: unknown): Record<string, unknown> {
  if (limit === 'hasta hoy') return { max: new Date() }
  if (limit === 'desde hoy') return { min: startOfToday() }
  return {}
}

function startOfToday(): Date {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return today
}

const DATE_PICKER_SCHEMA: PropField[] = [
  ...fieldFields('Fecha del informe'),
  { key: 'withTime', label: { es: 'Con hora', en: 'With time' }, type: 'boolean', default: false },
  {
    key: 'minuteStep',
    label: { es: 'Paso de los minutos', en: 'Minute step' },
    type: 'number',
    default: 5,
    min: 1,
    max: 30,
  },
  {
    key: 'clearable',
    label: { es: 'Botón de borrar', en: 'Clear button' },
    type: 'boolean',
    default: true,
  },
  {
    key: 'placeholder',
    label: { es: 'Placeholder', en: 'Placeholder' },
    type: 'string',
    default: '',
  },
  LIMIT_FIELD,
]

const PRESET_SETS: Record<string, (DateRangePresetId | DateRangePreset)[]> = {
  'por defecto': ['last24h', 'last7d', 'last30d', 'hydroYear'],
  todos: ['today', 'last24h', 'last7d', 'last30d', 'hydroYear'],
  'con uno propio': ['last7d', 'hydroYear', DEMO_CUSTOM_PRESET],
  ninguno: [],
}

const PRESET_SNIPPETS: Record<string, string> = {
  todos: "['today', 'last24h', 'last7d', 'last30d', 'hydroYear']",
  'con uno propio':
    "['last7d', 'hydroYear', { id: 'avenida2025', label: 'Avenida de marzo de 2025', range: () => avenida }]",
  ninguno: '[]',
}

const DATE_RANGE_SCHEMA: PropField[] = [
  ...fieldFields('Periodo'),
  { key: 'withTime', label: { es: 'Con hora', en: 'With time' }, type: 'boolean', default: false },
  {
    key: 'presetSet',
    label: { es: 'Periodos predefinidos', en: 'Preset periods' },
    type: 'select',
    options: Object.keys(PRESET_SETS),
    optionLabels: {
      'por defecto': { es: 'por defecto', en: 'default' },
      todos: { es: 'todos', en: 'all' },
      'con uno propio': { es: 'con uno propio', en: 'with a custom one' },
      ninguno: { es: 'ninguno', en: 'none' },
    },
    default: 'por defecto',
    playgroundOnly: true,
  },
  {
    key: 'clearable',
    label: { es: 'Botón de borrar', en: 'Clear button' },
    type: 'boolean',
    default: true,
  },
  {
    key: 'placeholder',
    label: { es: 'Placeholder', en: 'Placeholder' },
    type: 'string',
    default: '',
  },
  LIMIT_FIELD,
]

const SEARCH_SCHEMA: PropField[] = [
  ...fieldFields('Buscar estación o municipio'),
  {
    key: 'placeholder',
    label: { es: 'Placeholder', en: 'Placeholder' },
    type: 'string',
    default: 'p. ej. Aranjuez',
  },
  {
    key: 'searchOn',
    label: { es: 'Buscar', en: 'Search on' },
    type: 'select',
    options: ['input', 'submit'],
    default: 'input',
    description: {
      es: 'input: mientras se escribe. submit: solo con Intro (servicios sin autocompletar).',
      en: 'input: while typing. submit: only on Enter (services without autocomplete).',
    },
  },
  {
    key: 'debounce',
    label: { es: 'Debounce (ms)', en: 'Debounce (ms)' },
    type: 'number',
    default: 300,
    min: 0,
    max: 2000,
    step: 50,
  },
  {
    key: 'minChars',
    label: { es: 'Caracteres mínimos', en: 'Minimum characters' },
    type: 'number',
    default: 2,
    min: 1,
    max: 5,
  },
  {
    key: 'clearable',
    label: { es: 'Botón de borrar', en: 'Clear button' },
    type: 'boolean',
    default: true,
  },
  {
    key: 'noResultsText',
    label: { es: 'Texto sin resultados', en: 'No-results text' },
    type: 'string',
    default: '',
  },
  {
    key: 'latency',
    label: { es: 'Latencia simulada (ms)', en: 'Simulated latency (ms)' },
    type: 'number',
    default: 400,
    min: 0,
    max: 3000,
    step: 100,
    playgroundOnly: true,
  },
  {
    key: 'fail',
    label: { es: 'Simular error del servidor', en: 'Simulate a server error' },
    type: 'boolean',
    default: false,
    playgroundOnly: true,
  },
]

/** Opciones de ejemplo de GBMenu: casillas (previsiones), radios (lluvia) y una acción. */
function demoMenuItems(): MenuEntry[] {
  return [
    { id: 'wrf', label: 'WRF', type: 'checkbox', checked: true },
    { id: 'ecmwf', label: 'ECMWF', type: 'checkbox', checked: false },
    { id: 'lisflood', label: 'LISFLOOD', type: 'checkbox', checked: false, disabled: true },
    { type: 'separator', id: 'sep-1' },
    { id: 'lluvia-wrf', label: 'Lluvia WRF', type: 'radio', checked: true },
    { id: 'lluvia-ecmwf', label: 'Lluvia ECMWF', type: 'radio', checked: false },
    { type: 'separator', id: 'sep-2' },
    { id: 'restablecer', label: 'Restablecer selección', description: 'Vuelve a solo WRF' },
  ]
}

const MENU_SCHEMA: PropField[] = [
  {
    key: 'label',
    label: { es: 'Texto / nombre accesible', en: 'Text / accessible name' },
    type: 'string',
    default: 'Previsiones',
  },
  iconField('icon', { es: 'Icono', en: 'Icon' }, 'filtro'),
  {
    key: 'iconOnly',
    label: { es: 'Solo icono', en: 'Icon only' },
    type: 'boolean',
    default: false,
  },
  {
    key: 'badge',
    label: { es: 'Contador', en: 'Badge' },
    type: 'string',
    default: '',
    description: {
      es: 'Vacío: se calcula aquí con las casillas marcadas.',
      en: 'Empty: computed here from the checked boxes.',
    },
  },
  {
    key: 'variant',
    label: { es: 'Variante', en: 'Variant' },
    type: 'select',
    options: VARIANT_OPTIONS,
    default: 'secondary',
  },
  SIZE_FIELD,
  { key: 'active', label: { es: 'Activo', en: 'Active' }, type: 'boolean', default: false },
  {
    key: 'disabled',
    label: { es: 'Deshabilitado', en: 'Disabled' },
    type: 'boolean',
    default: false,
  },
  {
    key: 'disabledReason',
    label: { es: 'Motivo (deshabilitado)', en: 'Reason (disabled)' },
    type: 'string',
    default: '',
  },
  {
    key: 'align',
    label: { es: 'Alineación del menú', en: 'Menu alignment' },
    type: 'select',
    options: ['start', 'end'],
    default: 'start',
  },
  THEME_FIELD,
]

/** Formatos de ejemplo del valor de `GBSlider` (`format` es una función: no cabe en el editor). */
const SLIDER_FORMATS: Record<string, (value: number) => string> = {
  porcentaje: (value) => `${value} %`,
  caudal: (value) => `${value} m³/s`,
}

const SLIDER_SCHEMA: PropField[] = [
  {
    key: 'modelValue',
    label: { es: 'Valor (v-model)', en: 'Value (v-model)' },
    type: 'number',
    default: 60,
  },
  { key: 'min', label: { es: 'Mínimo', en: 'Minimum' }, type: 'number', default: 0 },
  { key: 'max', label: { es: 'Máximo', en: 'Maximum' }, type: 'number', default: 100 },
  {
    key: 'step',
    label: { es: 'Paso', en: 'Step' },
    type: 'number',
    default: 5,
    min: 0.1,
    step: 0.1,
  },
  { key: 'label', label: { es: 'Etiqueta', en: 'Label' }, type: 'string', default: 'Opacidad' },
  {
    key: 'formatKind',
    label: { es: 'Formato del valor', en: 'Value format' },
    type: 'select',
    options: ['', 'porcentaje', 'caudal'],
    optionLabels: {
      porcentaje: { es: 'porcentaje', en: 'percentage' },
      caudal: { es: 'caudal', en: 'discharge' },
    },
    default: 'porcentaje',
    playgroundOnly: true,
    description: {
      es: 'Ejemplos de la prop format: (value) => string. Vacío: el número en el idioma activo.',
      en: 'Examples of the format prop: (value) => string. Empty: the number in the active language.',
    },
  },
  HIDE_LABEL_FIELD,
  {
    key: 'showValue',
    label: { es: 'Mostrar valor', en: 'Show value' },
    type: 'boolean',
    default: true,
  },
  { key: 'hint', label: { es: 'Ayuda', en: 'Hint' }, type: 'string', default: '' },
  {
    key: 'disabled',
    label: { es: 'Deshabilitado', en: 'Disabled' },
    type: 'boolean',
    default: false,
  },
  THEME_FIELD,
]

const COLLAPSIBLE_SCHEMA: PropField[] = [
  { key: 'title', label: { es: 'Título', en: 'Title' }, type: 'string', default: 'Aforos' },
  {
    key: 'open',
    label: { es: 'Abierta (v-model:open)', en: 'Open (v-model:open)' },
    type: 'boolean',
    default: true,
  },
  {
    key: 'badge',
    label: { es: 'Contador', en: 'Badge' },
    type: 'string',
    default: '3',
    docType: 'number | string',
  },
  {
    key: 'headingLevel',
    label: { es: 'Nivel del encabezado', en: 'Heading level' },
    type: 'select',
    options: ['2', '3', '4', '5', '6'],
    default: '3',
    docType: '2 | 3 | 4 | 5 | 6',
  },
  {
    key: 'flat',
    label: { es: 'Plana (sin borde)', en: 'Flat (no border)' },
    type: 'boolean',
    default: false,
  },
  {
    key: 'disabled',
    label: { es: 'Deshabilitada', en: 'Disabled' },
    type: 'boolean',
    default: false,
  },
  THEME_FIELD,
]

const TREE_SCHEMA: PropField[] = [
  {
    key: 'items',
    label: { es: 'Nodos (JSON)', en: 'Nodes (JSON)' },
    type: 'json',
    default: DEMO_TREE,
    docType: 'TreeNode[]',
    snippetVar: 'capas',
    description: {
      es: 'Edítalos: grupos con children, opacity, badge, disabled, actions...',
      en: 'Edit them: groups with children, opacity, badge, disabled, actions...',
    },
  },
  {
    key: 'modelValue',
    label: { es: 'Seleccionadas (v-model, JSON)', en: 'Selected (v-model, JSON)' },
    type: 'json',
    default: ['AR', 'E'],
    docType: 'string[]',
    description: {
      es: 'Ids de las hojas. Cambia al marcar en el árbol.',
      en: 'Leaf ids. Changes as you check items in the tree.',
    },
  },
  {
    key: 'opacities',
    label: {
      es: 'Opacidades (v-model:opacities, JSON)',
      en: 'Opacities (v-model:opacities, JSON)',
    },
    type: 'json',
    default: { E: 0.7 },
    docType: 'Record<string, number>',
    description: {
      es: 'De 0 a 1, de las hojas con opacity: true.',
      en: 'From 0 to 1, for the leaves with opacity: true.',
    },
  },
  {
    key: 'selection',
    label: { es: 'Selección', en: 'Selection' },
    type: 'select',
    options: ['multiple', 'single', 'none'],
    default: 'multiple',
  },
  {
    key: 'deselectable',
    label: { es: "Deseleccionar en 'single'", en: "Deselect in 'single'" },
    type: 'boolean',
    default: true,
  },
  {
    key: 'label',
    label: { es: 'Nombre accesible', en: 'Accessible name' },
    type: 'string',
    default: 'Capas',
  },
  {
    key: 'emptyText',
    label: { es: 'Texto sin nodos', en: 'Empty text' },
    type: 'string',
    default: '',
  },
  { key: 'loading', label: { es: 'Cargando', en: 'Loading' }, type: 'boolean', default: false },
  {
    key: 'dense',
    label: { es: 'Filas compactas', en: 'Dense rows' },
    type: 'boolean',
    default: false,
  },
  THEME_FIELD,
]

export const formsEntries: RegistryEntry[] = [
  {
    id: 'gb-forms-demo',
    name: 'Formulario de ejemplo',
    title: { es: 'Formulario de ejemplo', en: 'Example form' },
    category: 'forms',
    description: {
      es: 'Todas las primitivas juntas en un filtro de estaciones, para ver cómo casan en claro y oscuro y en cada tamaño. Al enviar, valida la cuenca y el umbral.',
      en: 'All the primitives together in a station filter, to see how they fit in light and dark and at each size. On submit it validates the basin and the threshold.',
    },
    propsSchema: [
      SIZE_FIELD,
      {
        key: 'disabled',
        label: { es: 'Todo deshabilitado', en: 'All disabled' },
        type: 'boolean',
        default: false,
      },
      THEME_FIELD,
    ],
    events: [
      {
        name: 'submit',
        payload: 'filtro',
        description: {
          es: 'El formulario es válido y se envió.',
          en: 'The form is valid and was submitted.',
        },
      },
      { name: 'reset', description: { es: 'Se pulsó "Restablecer".', en: '"Reset" was pressed.' } },
    ],
    toProps: formsToProps([], false),
    toSnippet: () =>
      [
        '<form @submit.prevent="aplicar">',
        '  <GBSelect v-model="filtro.cuenca" label="Cuenca" :options="cuencas" searchable required :error="errores.cuenca" />',
        '  <GBSelect v-model="filtro.estaciones" label="Estaciones" :options="estaciones" multiple searchable clearable />',
        '  <GBInput v-model="filtro.umbral" type="number" label="Umbral de caudal" unit="m³/s" :min="0" :step="10" />',
        '  <GBRadioGroup v-model="filtro.fuente" label="Fuente de datos" :options="fuentes" />',
        '  <GBCheckbox v-model="filtro.soloAvisos" label="Solo estaciones con aviso activo" />',
        '  <GBSwitch v-model="autoRefresh" label="Actualizar cada 5 minutos" />',
        '  <GBButton type="submit" variant="primary" :icon="mdiFilter">Aplicar filtro</GBButton>',
        '</form>',
      ].join('\n'),
    notes: {
      es: 'Prueba a recorrerlo solo con el teclado: Tab entre campos, flechas en los selects y los radios, Espacio en el checkbox y el interruptor, Intro para enviar. Envía con la cuenca vacía para ver los errores.',
      en: 'Try it with the keyboard only: Tab between fields, arrows in the selects and radios, Space on the checkbox and the switch, Enter to submit. Submit with an empty basin to see the errors.',
    },
    component: FormsDemo,
    bindings: (_values, log) => ({
      onSubmit: (filter) => log('submit', filter),
      onReset: () => log('reset'),
    }),
  },
  {
    id: 'gb-button',
    name: 'GBButton',
    category: 'forms',
    description: {
      es: 'Botón con variantes primary / secondary / ghost / danger, tres tamaños, icono y estado de carga. Colores desde los tokens.',
      en: 'Button with primary / secondary / ghost / danger variants, three sizes, an icon and a loading state. Colors come from the tokens.',
    },
    propsSchema: BUTTON_SCHEMA,
    events: [
      {
        name: 'click',
        payload: 'MouseEvent',
        description: {
          es: 'Pulsado. No se emite si está deshabilitado o cargando.',
          en: 'Pressed. Not emitted while disabled or loading.',
        },
      },
    ],
    slotDefault: 'Guardar',
    toProps: formsToProps(['icon'], false),
    toSnippet: formsToSnippet('GBButton', BUTTON_SCHEMA, {
      iconKeys: ['icon'],
      extra: ['@click="guardar"'],
      slot: () => 'Guardar',
    }),
    notes: {
      es: 'Una sola acción primary por vista. Mientras carga mantiene el foco y el ancho. Sin texto y con icono se vuelve cuadrado, pero para eso usa GBIconButton, que exige el nombre accesible.',
      en: 'One primary action per view. While loading it keeps focus and width. With an icon and no text it turns square, but use GBIconButton for that: it requires an accessible name.',
    },
    component: GBButton,
    bindings: (_values, log) => ({ onClick: () => log('click') }),
  },
  {
    id: 'gb-icon-button',
    name: 'GBIconButton',
    category: 'forms',
    description: {
      es: 'Botón cuadrado solo con icono. Su label es obligatorio (nombre accesible y tooltip). Con pressed actúa de interruptor.',
      en: 'Square icon-only button. Its label is required (accessible name and tooltip). With pressed it acts as a toggle.',
    },
    propsSchema: ICON_BUTTON_SCHEMA,
    events: [
      { name: 'click', payload: 'MouseEvent', description: { es: 'Pulsado.', en: 'Pressed.' } },
      {
        name: 'update:pressed',
        payload: 'boolean',
        description: {
          es: 'Nuevo estado, solo si se pasa pressed (para v-model:pressed).',
          en: 'New state, only when pressed is passed (for v-model:pressed).',
        },
      },
    ],
    toProps: (values) => {
      const props = formsToProps(['icon'], false)(values)
      if (typeof props.pressed === 'string') props.pressed = props.pressed === 'true'
      return props
    },
    toSnippet: (values) =>
      formsToSnippet(
        'GBIconButton',
        ICON_BUTTON_SCHEMA.filter((field) => field.key !== 'pressed'),
        {
          iconKeys: ['icon'],
          extra:
            values.pressed === '' ? ['@click="filtrar"'] : ['v-model:pressed="filtrosVisibles"'],
        },
      )(values),
    component: GBIconButton,
    bindings: (values, log) => ({
      onClick: () => log('click'),
      'onUpdate:pressed': (pressed) => {
        values.pressed = String(pressed)
        log('update:pressed', pressed)
      },
    }),
  },
  {
    id: 'gb-input',
    name: 'GBInput',
    category: 'forms',
    description: {
      es: 'Campo de texto con etiqueta, ayuda, error, iconos, unidad y botón de borrar. Con type="number" emite números y admite coma decimal.',
      en: 'Text field with label, hint, error, icons, unit and clear button. With type="number" it emits numbers and accepts a decimal comma.',
    },
    propsSchema: INPUT_SCHEMA,
    events: [
      MODEL_EVENT('string | number | null', {
        es: 'Al escribir. Con type="number", number o null.',
        en: 'On typing. With type="number", a number or null.',
      }),
      {
        name: 'focus',
        payload: 'FocusEvent',
        description: { es: 'El campo recibe el foco.', en: 'The field gets focus.' },
      },
      {
        name: 'blur',
        payload: 'FocusEvent',
        description: { es: 'El campo pierde el foco.', en: 'The field loses focus.' },
      },
      {
        name: 'clear',
        description: {
          es: 'Se vació con el botón de borrar.',
          en: 'Cleared with the clear button.',
        },
      },
    ],
    toProps: formsToProps(['prefixIcon', 'suffixIcon']),
    toSnippet: formsToSnippet('GBInput', INPUT_SCHEMA, {
      iconKeys: ['prefixIcon', 'suffixIcon'],
      extra: ['v-model="valor"'],
    }),
    notes: {
      es: 'Pon type="number" y unit="m³/s", y escribe "12,5": se emite 12.5. Con ↑/↓ suma o resta el paso. Los atributos que no son props (name, maxlength...) van al <input>.',
      en: 'Set type="number" and unit="m³/s" and type "12,5": 12.5 is emitted. ↑/↓ add or subtract the step. Attributes that are not props (name, maxlength...) go to the <input>.',
    },
    component: GBInput,
    bindings: (values, log) => ({
      ...modelBindings()(values, log),
      onFocus: () => log('focus'),
      onBlur: () => log('blur'),
      onClear: () => log('clear'),
    }),
  },
  {
    id: 'gb-select',
    name: 'GBSelect',
    category: 'forms',
    description: {
      es: 'Desplegable con búsqueda, selección múltiple con chips, opciones agrupadas y teclado completo (patrón combobox de WAI-ARIA).',
      en: 'Dropdown with search, multiple selection with chips, grouped options and full keyboard support (WAI-ARIA combobox pattern).',
    },
    propsSchema: SELECT_SCHEMA,
    events: [
      MODEL_EVENT('SelectValue | SelectValue[] | null'),
      {
        name: 'search',
        payload: 'string',
        description: { es: 'Texto de búsqueda al escribir.', en: 'Search text while typing.' },
      },
      { name: 'open', description: { es: 'Se abrió la lista.', en: 'The list opened.' } },
      { name: 'close', description: { es: 'Se cerró la lista.', en: 'The list closed.' } },
    ],
    staticProps: { options: DEMO_STATIONS, modelValue: null },
    toProps: (values) => {
      const props = formsToProps([], true, 280)(values)
      // Al cambiar "múltiple" en el editor, el valor pasa de uno a array y al revés.
      const value = props.modelValue
      if (props.multiple && !Array.isArray(value)) props.modelValue = value == null ? [] : [value]
      if (!props.multiple && Array.isArray(value)) props.modelValue = value[0] ?? null
      if (!props.maxChips) delete props.maxChips
      return props
    },
    toSnippet: (values) =>
      formsToSnippet(
        'GBSelect',
        SELECT_SCHEMA.filter((field) => field.key !== 'maxChips' || values.maxChips),
        { extra: ['v-model="estacion"', ':options="estaciones"'] },
      )(values),
    notes: {
      es: 'Teclado: ↓/↑ abren y recorren (saltan Trillo, deshabilitada), Inicio/Fin, RePág/AvPág, Intro elige, Escape cierra, Retroceso quita el último chip. Sin búsqueda, escribe "to" para saltar a Toledo. La lista se abre hacia arriba si no cabe debajo.',
      en: 'Keyboard: ↓/↑ open and move (skipping Trillo, which is disabled), Home/End, PageUp/PageDown, Enter picks, Escape closes, Backspace removes the last chip. Without search, type "to" to jump to Toledo. The list opens upwards if it does not fit below.',
    },
    component: GBSelect,
    bindings: (values, log) => ({
      ...modelBindings()(values, log),
      onSearch: (query) => log('search', query),
      onOpen: () => log('open'),
      onClose: () => log('close'),
    }),
  },
  {
    id: 'gb-checkbox',
    name: 'GBCheckbox',
    category: 'forms',
    description: {
      es: 'Casilla de verificación: booleana o parte de un grupo (v-model con array y value), con estado indeterminado.',
      en: 'Checkbox: a boolean or part of a group (v-model with an array and value), with an indeterminate state.',
    },
    propsSchema: CHECKBOX_SCHEMA,
    events: [MODEL_EVENT('boolean | SelectValue[]')],
    toProps: formsToProps([], false),
    toSnippet: formsToSnippet('GBCheckbox', CHECKBOX_SCHEMA, { extra: ['v-model="soloAvisos"'] }),
    notes: {
      es: 'En grupo: <GBCheckbox v-model="tipos" value="aforo" label="Aforos" /> por cada opción, todas con el mismo array.',
      en: 'In a group: <GBCheckbox v-model="types" value="gauge" label="Gauges" /> for each option, all with the same array.',
    },
    component: GBCheckbox,
    bindings: modelBindings(),
  },
  {
    id: 'gb-switch',
    name: 'GBSwitch',
    category: 'forms',
    description: {
      es: 'Interruptor con efecto inmediato (role="switch"). Para opciones que se confirman al enviar un formulario, mejor GBCheckbox.',
      en: 'Switch with an immediate effect (role="switch"). For options confirmed when a form is submitted, use GBCheckbox instead.',
    },
    propsSchema: SWITCH_SCHEMA,
    events: [MODEL_EVENT('boolean')],
    toProps: formsToProps([], false),
    toSnippet: formsToSnippet('GBSwitch', SWITCH_SCHEMA, { extra: ['v-model="autoRefresh"'] }),
    component: GBSwitch,
    bindings: modelBindings(),
  },
  {
    id: 'gb-radio-group',
    name: 'GBRadioGroup',
    category: 'forms',
    description: {
      es: 'Opciones de selección única: radios nativos en un fieldset. Un solo punto de tabulación; las flechas cambian la opción.',
      en: 'Single-choice options: native radios in a fieldset. A single tab stop; the arrows change the option.',
    },
    propsSchema: RADIO_SCHEMA,
    events: [MODEL_EVENT('SelectValue')],
    staticProps: { options: DEMO_SOURCES },
    toProps: (values) => ({ ...formsToProps()(values), modelValue: values.modelValue || null }),
    toSnippet: formsToSnippet('GBRadioGroup', RADIO_SCHEMA, {
      extra: ['v-model="fuente"', ':options="fuentes"'],
    }),
    component: GBRadioGroup,
    bindings: modelBindings(),
  },
  {
    id: 'gb-menu',
    name: 'GBMenu',
    category: 'forms',
    description: {
      es: 'Botón que despliega un menú de acciones, casillas (el menú sigue abierto) y radios (cierra el menú). Patrón "menu button" de WAI-ARIA.',
      en: 'Button that opens a menu of actions, checkboxes (the menu stays open) and radios (they close it). WAI-ARIA "menu button" pattern.',
    },
    propsSchema: MENU_SCHEMA,
    events: [
      {
        name: 'select',
        payload: 'MenuItem',
        description: {
          es: 'Opción elegida; el padre actualiza su checked.',
          en: 'Chosen item; the parent updates its checked.',
        },
      },
      { name: 'open', description: { es: 'Se abrió el menú.', en: 'The menu opened.' } },
      { name: 'close', description: { es: 'Se cerró el menú.', en: 'The menu closed.' } },
    ],
    staticProps: { items: demoMenuItems() },
    toProps: (values) => {
      const props = formsToProps(['icon'], false, 300)(values)
      const items = values.items as MenuEntry[]
      if (props.badge === undefined) {
        props.badge = items.filter((i) => i.type === 'checkbox' && i.checked).length
      }
      return props
    },
    toSnippet: formsToSnippet('GBMenu', MENU_SCHEMA, {
      iconKeys: ['icon'],
      extra: [':items="opciones"', '@select="elegir"'],
    }),
    notes: {
      es: 'Las casillas y los radios son controlados: el ejemplo actualiza su checked al recibir select. Teclado: ↓/↑ abren y recorren (saltan LISFLOOD, deshabilitada), Inicio/Fin, una letra salta a la opción, Intro o Espacio eligen, Escape cierra.',
      en: 'Checkboxes and radios are controlled: the example updates their checked on select. Keyboard: ↓/↑ open and move (skipping LISFLOOD, which is disabled), Home/End, a letter jumps to the item, Enter or Space pick, Escape closes.',
    },
    component: GBMenu,
    bindings: (values, log) => ({
      onSelect: (selected) => {
        const item = selected as MenuItem
        log('select', item.id)
        const items = values.items as MenuEntry[]
        if (item.id === 'restablecer') {
          values.items = demoMenuItems()
        } else if (item.type === 'checkbox') {
          values.items = items.map((i) =>
            i.id === item.id && i.type === 'checkbox' ? { ...i, checked: !i.checked } : i,
          )
        } else if (item.type === 'radio') {
          values.items = items.map((i) =>
            i.type === 'radio' ? { ...i, checked: i.id === item.id } : i,
          )
        }
      },
      onOpen: () => log('open'),
      onClose: () => log('close'),
    }),
  },
  {
    id: 'gb-form-field',
    name: 'GBFormField',
    category: 'forms',
    description: {
      es: 'Etiqueta, ayuda y error enlazados a un control propio del proyecto (aquí, un <input type="range"> nativo). Es la base de GBInput y GBSelect.',
      en: 'Label, hint and error linked to a control of the project\'s own (here, a native <input type="range">). It is the base of GBInput and GBSelect.',
    },
    propsSchema: FORM_FIELD_SCHEMA,
    events: [],
    toProps: formsToProps(),
    toSnippet: (values) =>
      `${formsToSnippet('GBFormField', FORM_FIELD_SCHEMA, {
        extra: ['v-slot="{ id, describedBy, invalid }"'],
        slot: () =>
          '\n  <MiControl :id="id" :aria-describedby="describedBy" :aria-invalid="invalid" />\n',
      })(values)}`,
    component: FormFieldDemo,
  },
  {
    id: 'gb-date-picker',
    name: 'GBDatePicker',
    category: 'forms',
    description: {
      es: 'Fecha (y hora opcional) que se escribe con el formato corto del idioma o se elige en un calendario accesible, con min/max.',
      en: "A date (and optional time) typed in the language's short format or picked in an accessible calendar, with min/max.",
    },
    propsSchema: DATE_PICKER_SCHEMA,
    events: [
      MODEL_EVENT('Date | null', {
        es: 'Fecha elegida o confirmada (Intro o al salir del campo).',
        en: 'Date picked or confirmed (Enter or on leaving the field).',
      }),
    ],
    staticProps: { modelValue: null },
    toProps: (values) => {
      const { limit: _limit, ...props } = formsToProps([], true, 400)(values)
      return { ...props, ...limitProps(values.limit) }
    },
    toSnippet: formsToSnippet('GBDatePicker', DATE_PICKER_SCHEMA, {
      extra: ['v-model="fecha"'],
    }),
    notes: {
      es: 'Escribe "5/10/2026" e Intro, o abre el calendario (Alt+↓ desde el campo). En la rejilla: flechas, Inicio/Fin, RePág/AvPág (con Mayús, año), Intro elige y Escape cierra. Cambia el idioma a EN para ver el formato y la semana de en-GB.',
      en: 'Type "5/10/2026" and Enter, or open the calendar (Alt+↓ from the field). In the grid: arrows, Home/End, PageUp/PageDown (with Shift, by year), Enter picks and Escape closes. Switch the language to EN-US to see the US format and week.',
    },
    component: GBDatePicker,
    bindings: modelBindings(),
  },
  {
    id: 'gb-date-range-picker',
    name: 'GBDateRangePicker',
    category: 'forms',
    description: {
      es: 'Periodo con atajos ("Últimas 24 h", "Últimos 7 días", "Año hidrológico actual"...) y calendario para marcar inicio y fin.',
      en: 'Period with shortcuts ("Last 24 h", "Last 7 days", "Current hydrological year"...) and a calendar to mark the start and end.',
    },
    propsSchema: DATE_RANGE_SCHEMA,
    events: [
      MODEL_EVENT('{ start: Date, end: Date } | null'),
      {
        name: 'preset-selected',
        payload: 'string',
        description: {
          es: 'Id del periodo predefinido aplicado.',
          en: 'Id of the preset period applied.',
        },
      },
    ],
    staticProps: { modelValue: null },
    toProps: (values) => {
      const props = { ...formsToProps([], true, 420)(values), ...limitProps(values.limit) }
      props.presets = PRESET_SETS[values.presetSet as string] ?? PRESET_SETS['por defecto']
      delete props.presetSet
      delete props.limit
      return props
    },
    toSnippet: (values) =>
      formsToSnippet('GBDateRangePicker', DATE_RANGE_SCHEMA, {
        extra: [
          'v-model="periodo"',
          ...(values.presetSet === 'por defecto'
            ? []
            : [`:presets="${PRESET_SNIPPETS[values.presetSet as string]}"`]),
        ],
      })(values),
    notes: {
      es: 'Un periodo predefinido se aplica al pulsarlo. En el calendario, el primer clic marca el inicio y el segundo el fin (en cualquier orden); "Aplicar" lo confirma. El año hidrológico empieza el 1 de octubre.',
      en: 'A preset period applies when clicked. In the calendar, the first click marks the start and the second the end (in any order); "Apply" confirms it. The hydrological year starts on 1 October.',
    },
    component: GBDateRangePicker,
    bindings: (values, log) => ({
      ...modelBindings()(values, log),
      onPresetSelected: (id) => log('preset-selected', id),
    }),
  },
  {
    id: 'gb-search-input',
    name: 'GBSearchInput',
    category: 'forms',
    description: {
      es: 'Buscador con sugerencias asíncronas de una función fetchSuggestions que aporta el proyecto: debounce, cancelación, grupos y resaltado.',
      en: 'Search box with asynchronous suggestions from a fetchSuggestions function supplied by the project: debounce, cancellation, groups and highlighting.',
    },
    propsSchema: SEARCH_SCHEMA,
    events: [
      MODEL_EVENT('string', {
        es: 'Texto al escribir, al elegir una sugerencia o al vaciar.',
        en: 'Text on typing, on picking a suggestion or on clearing.',
      }),
      {
        name: 'select',
        payload: 'SearchSuggestion',
        description: { es: 'Sugerencia elegida.', en: 'Chosen suggestion.' },
      },
      {
        name: 'submit',
        payload: 'string',
        description: {
          es: "Intro sin sugerencia activa (con searchOn 'submit', además busca).",
          en: "Enter with no active suggestion (with searchOn 'submit', it also searches).",
        },
      },
      {
        name: 'error',
        payload: 'unknown',
        description: { es: 'fetchSuggestions falló.', en: 'fetchSuggestions failed.' },
      },
    ],
    staticProps: { modelValue: '' },
    toProps: (values) => {
      const props = formsToProps()(values)
      props.style = 'max-width: 360px; margin-bottom: 280px'
      props.fetchSuggestions = demoFetchSuggestions(Number(values.latency), Boolean(values.fail))
      delete props.latency
      delete props.fail
      return props
    },
    toSnippet: formsToSnippet('GBSearchInput', SEARCH_SCHEMA, {
      extra: [
        'v-model="texto"',
        ':fetch-suggestions="(q, signal) => api.buscar(q, { signal })"',
        '@select="centrarEn($event.data)"',
      ],
    }),
    notes: {
      es: 'Escribe "ara" o "tal": el ejemplo busca en estaciones y municipios con una latencia simulada. Si escribes rápido, la búsqueda anterior se cancela. ↓/↑ recorren, Intro elige (o emite submit sin sugerencia activa), Escape cierra y después vacía.',
      en: 'Type "ara" or "tal": the example searches stations and municipalities with a simulated latency. If you type fast, the previous search is cancelled. ↓/↑ move, Enter picks (or emits submit with no active suggestion), Escape closes and then clears.',
    },
    component: GBSearchInput,
    bindings: (values, log) => ({
      ...modelBindings()(values, log),
      onSelect: (suggestion) => log('select', suggestion),
      onSubmit: (query) => log('submit', query),
      onError: (error) => log('error', String(error)),
    }),
  },
  {
    id: 'gb-slider',
    name: 'GBSlider',
    category: 'forms',
    description: {
      es: 'Slider: un <input type="range"> nativo con estilo propio. Anuncia el valor formateado (aria-valuetext) y responde a flechas, Re Pág/Av Pág e Inicio/Fin.',
      en: 'Slider: a native <input type="range"> with its own style. It announces the formatted value (aria-valuetext) and responds to the arrows, PageUp/PageDown and Home/End.',
    },
    propsSchema: SLIDER_SCHEMA,
    events: [
      MODEL_EVENT('number', {
        es: 'Cada movimiento (para v-model).',
        en: 'Every move (for v-model).',
      }),
      {
        name: 'change',
        payload: 'number',
        description: { es: 'Valor definitivo, al soltar.', en: 'Final value, on release.' },
      },
    ],
    toProps: (values) => {
      const { formatKind, ...rest } = formsToProps()(values)
      return { ...rest, format: SLIDER_FORMATS[formatKind as string] }
    },
    toSnippet: (values) =>
      formsToSnippet('GBSlider', SLIDER_SCHEMA, {
        extra: [
          'v-model="opacidad"',
          ...(values.formatKind === 'porcentaje' ? [':format="(v) => `${v} %`"'] : []),
          ...(values.formatKind === 'caudal' ? [':format="(v) => formatUnit(v, \'m³/s\')"'] : []),
        ],
      })(values),
    component: GBSlider,
    bindings: (values, log) => ({
      'onUpdate:modelValue': (value) => {
        values.modelValue = value
        log('update:modelValue', value)
      },
      onChange: (value) => log('change', value),
    }),
  },
  {
    id: 'gb-collapsible',
    name: 'GBCollapsible',
    category: 'forms',
    description: {
      es: 'Sección plegable (patrón disclosure): cabecera con título, contador y acciones, y un contenido que se pliega con transición. Cerrada, sigue montada pero inerte.',
      en: 'Collapsible section (disclosure pattern): a header with title, badge and actions, and content that collapses with a transition. When closed it stays mounted but inert.',
    },
    propsSchema: COLLAPSIBLE_SCHEMA,
    events: [
      {
        name: 'update:open',
        payload: 'boolean',
        description: {
          es: 'Se abrió o se cerró (v-model:open).',
          en: 'Opened or closed (v-model:open).',
        },
      },
    ],
    toProps: (values) => {
      const props = formsToProps([], false)(values)
      return { ...props, headingLevel: Number(props.headingLevel) }
    },
    toSnippet: formsToSnippet('GBCollapsible', COLLAPSIBLE_SCHEMA, {
      slot: () =>
        '\n  <template #actions><GBButton variant="ghost" size="sm">Ver todo</GBButton></template>\n  <GBTreeList v-model="aforos" :items="estaciones" label="Aforos" />\n',
    }),
    notes: {
      es: 'Slots: default (contenido) y #actions (botones en la cabecera, fuera del botón que pliega). Sin v-model:open guarda su estado, que empieza en defaultOpen.',
      en: 'Slots: default (content) and #actions (buttons in the header, outside the toggle button). Without v-model:open it keeps its own state, starting at defaultOpen.',
    },
    component: CollapsibleDemo,
    bindings: (values, log) => ({
      'onUpdate:open': (open) => {
        values.open = open
        log('update:open', open)
      },
      onAction: () => log('acción de la cabecera'),
    }),
  },
  {
    id: 'gb-tree-list',
    name: 'GBTreeList',
    category: 'forms',
    description: {
      es: 'Árbol con selección para capas, estaciones o escenarios: grupos que se despliegan, casillas con estado intermedio, selección única o ninguna, contador, muestra de color, acciones por fila y slider de opacidad.',
      en: 'Selectable tree for layers, stations or scenarios: expandable groups, checkboxes with a mixed state, single or no selection, badge, color swatch, row actions and opacity slider.',
    },
    propsSchema: TREE_SCHEMA,
    events: [
      MODEL_EVENT('string[]', {
        es: 'Ids de las hojas seleccionadas (v-model).',
        en: 'Ids of the selected leaves (v-model).',
      }),
      {
        name: 'update:expanded',
        payload: 'string[]',
        description: {
          es: 'Grupos desplegados (v-model:expanded).',
          en: 'Expanded groups (v-model:expanded).',
        },
      },
      {
        name: 'update:opacities',
        payload: 'Record<string, number>',
        description: {
          es: 'Opacidades de 0 a 1 (v-model:opacities).',
          en: 'Opacities from 0 to 1 (v-model:opacities).',
        },
      },
      {
        name: 'expand',
        payload: 'TreeNode',
        description: {
          es: 'Se desplegó un grupo (p. ej. para cargar sus hijos).',
          en: 'A group was expanded (e.g. to load its children).',
        },
      },
      {
        name: 'node-click',
        payload: 'TreeNode',
        description: {
          es: 'Se activó una hoja (en cualquier modo).',
          en: 'A leaf was activated (in any mode).',
        },
      },
      {
        name: 'node-action',
        payload: '{ node: TreeNode; action: string }',
        description: { es: 'Se pulsó un botón de una fila.', en: 'A row button was pressed.' },
      },
    ],
    types: [TREE_NODE_DOC, TREE_NODE_ACTION_DOC, TREE_SELECTION_DOC, TREE_SLOT_DOC, ICON_VALUE_DOC],
    examples: [layersPanelExample],
    toProps: (values) => ({ ...formsToProps([], false)(values), style: 'max-width: 380px' }),
    toSnippet: formsToSnippet(
      'GBTreeList',
      TREE_SCHEMA.filter((field) => !['modelValue', 'opacities'].includes(field.key)),
      {
        extra: ['v-model="seleccion"', 'v-model:opacities="opacidades"', '@node-action="onAccion"'],
      },
    ),
    notes: {
      es: 'Teclado: ↑/↓ entre filas, → despliega o entra, ← pliega o sube, Inicio/Fin, Espacio selecciona e Intro despliega un grupo. Tab pasa al slider y a los botones de la fila enfocada. También exporta las funciones puras leafIds, checkState, toggleNode, findNode e isGroup.',
      en: 'Keyboard: ↑/↓ between rows, → expands or enters, ← collapses or goes up, Home/End, Space selects and Enter expands a group. Tab moves to the slider and buttons of the focused row. It also exports the pure functions leafIds, checkState, toggleNode, findNode and isGroup.',
    },
    component: GBTreeList,
    bindings: (values, log) => ({
      'onUpdate:modelValue': (ids) => {
        values.modelValue = ids
        log('update:modelValue', ids)
      },
      'onUpdate:opacities': (opacities) => {
        values.opacities = opacities
        log('update:opacities', opacities)
      },
      'onUpdate:expanded': (ids) => log('update:expanded', ids),
      onExpand: (node) => log('expand', (node as { id: string }).id),
      onNodeClick: (node) => log('node-click', (node as { id: string }).id),
      onNodeAction: (event) => log('node-action', event),
    }),
  },
  {
    id: 'layers-panel-example',
    name: 'Panel de capas (ejemplo)',
    title: { es: 'Panel de capas (ejemplo)', en: 'Layers panel (example)' },
    category: 'layout',
    description: {
      es: 'GBCollapsible + GBTreeList en un panel lateral, como el de una sección de GBAppShell: zonas excluyentes (selección única), estaciones con opacidad y escenarios que se cargan al desplegarlos y se pueden borrar. Las capas del mapa siguen al árbol.',
      en: 'GBCollapsible + GBTreeList in a side panel, like a GBAppShell section: mutually exclusive zones (single selection), stations with opacity, and scenarios that load when expanded and can be deleted. The map layers follow the tree.',
    },
    propsSchema: [
      {
        key: 'dense',
        label: { es: 'Filas compactas', en: 'Dense rows' },
        type: 'boolean',
        default: false,
      },
      THEME_FIELD,
    ],
    events: [
      {
        name: 'zonas / estaciones',
        payload: 'string[]',
        description: { es: 'Selección de cada árbol.', en: 'Selection of each tree.' },
      },
      {
        name: 'opacidades',
        payload: 'Record<string, number>',
        description: { es: 'Slider de una capa.', en: "A layer's slider." },
      },
      {
        name: 'expand / node-action',
        payload: 'string',
        description: { es: 'Escenarios: carga y borrado.', en: 'Scenarios: loading and deletion.' },
      },
    ],
    types: [TREE_NODE_DOC, TREE_SELECTION_DOC],
    examples: [layersPanelExample],
    toProps: formsToProps([], false),
    toSnippet: () => layersPanelExample.code,
    component: LayersPanelDemo,
    bindings: (_values, log) => ({ onLog: (name, payload) => log(String(name), payload) }),
  },
]
