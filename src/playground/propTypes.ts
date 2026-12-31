import { defined } from '@/core/utils/defined'
import type { LocalizedText } from './types'

/** Tipo de control de formulario a renderizar en el editor de props en vivo. */
export type PropFieldType = 'string' | 'number' | 'boolean' | 'select' | 'color' | 'json'

/** Describe un campo editable en el editor de props del playground. */
export interface PropField {
  /** Nombre de la prop (camelCase, como en el componente Vue). */
  key: string
  /** Etiqueta legible mostrada en el formulario. */
  label: LocalizedText
  type: PropFieldType
  /** Valor inicial con el que se precarga el editor (un array u objeto en `type: 'json'`). */
  default: string | number | boolean | object
  /** Opciones disponibles, solo para `type: 'select'`. */
  options?: string[]
  /**
   * Texto de cada opción en el editor, si no es el propio valor (opciones
   * solo del playground, como "sin límites"). Las que falten se ven tal cual.
   */
  optionLabels?: Record<string, LocalizedText>
  /**
   * Opciones calculadas con los valores actuales (p. ej. la sección abierta,
   * a partir de las secciones que haya en el editor JSON). Tiene prioridad sobre `options`.
   */
  optionsFrom?: (values: Record<string, unknown>) => string[]
  /**
   * En `type: 'json'`, nombre de la variable en el snippet de código
   * (`:sections="secciones"`): el JSON entero no cabría en él. Por defecto, `key`.
   */
  snippetVar?: string
  min?: number
  max?: number
  step?: number
  /** Explicación corta de qué hace la prop (se muestra como ayuda inline). */
  description?: LocalizedText
  /**
   * Tipo de la prop tal como lo declara el componente (`'[number, number]'`,
   * `'Date | null'`...), para la tabla de documentación, cuando el control
   * del editor no lo refleja (p. ej. un texto "lat, lng" para `center`). Sin
   * él, un select muestra sus opciones (`'a' | 'b'`) y el resto, su `type`.
   */
  docType?: string
  /**
   * Control que solo existe en el playground (p. ej. "número de ejes"): lo
   * convierte `toProps` en props reales, así que no se lista como prop del componente.
   */
  playgroundOnly?: boolean
  /**
   * Prop que solo se documenta: sale en la tabla de props, pero no en el
   * editor ni se pasa al componente (datos que no caben en un formulario,
   * como series con fechas o funciones). `default` es el texto de la columna
   * "Default" (`''` = sin valor por defecto).
   */
  docOnly?: boolean
}

/** Un campo (o una forma, en una unión) de un tipo documentado. */
export interface TypeFieldDoc {
  key: string
  type: string
  required?: boolean
  /** Valor por defecto, como código (`"'top'"`, `'false'`). */
  default?: string
  description: LocalizedText
}

/**
 * Tipo auxiliar de una prop compleja (`AppSection`, `IconValue`...), para la
 * sección "Tipos" de la documentación: con él se ve qué forma tiene cada
 * elemento de un array sin ir al código fuente.
 */
export interface TypeDoc {
  name: string
  description: LocalizedText
  /** Es una unión: `fields` son sus formas posibles, no campos de un objeto. */
  union?: boolean
  fields: TypeFieldDoc[]
}

/** Documentación de un evento emitido por el componente. */
export interface EventDoc {
  name: string
  description: LocalizedText
  payload?: string
}

/**
 * Documenta un campo de `options` de un {@link LayerType} (ver
 * `src/map/types/layers.ts`). A diferencia de {@link PropField}, no es editable
 * desde un formulario genérico: `options` varía por tipo de capa y admite
 * formas complejas (objetos, funciones...) que no encajan en el editor de
 * props. Solo se usa para la tabla de documentación de la categoría 'layers'.
 */
export interface LayerOptionField {
  key: string
  /** Tipo, como texto libre (p. ej. `'string'`, `'GeoJsonFeatureCollection | string'`). */
  type: string
  required?: boolean
  description: LocalizedText
}

/** Categoría del catálogo: una por dominio de la librería (los de mapa, divididos en tres). */
export type ComponentCategory =
  'mapping' | 'controls' | 'layers' | 'charts' | 'tables' | 'detail' | 'layout' | 'forms'

/** Vistas con catálogo: la galería y, aparte, los componentes básicos (botones, campos...). */
export type CatalogView = 'gallery' | 'basics'

export interface CategoryInfo {
  key: ComponentCategory
  /** Vista en cuya barra lateral sale. */
  view: CatalogView
  /** Título en la barra lateral. */
  label: LocalizedText
  /**
   * Cómo se previsualizan sus componentes: `'map'`, en el escenario de los
   * widgets de mapa (se anclan con position absolute); `'canvas'`, en un
   * lienzo neutro redimensionable para probar el responsive.
   */
  preview: 'map' | 'canvas'
}

/** Categorías del catálogo, en el orden de la barra lateral. */
export const COMPONENT_CATEGORIES: CategoryInfo[] = [
  { key: 'mapping', view: 'gallery', label: { es: 'Mapa', en: 'Map' }, preview: 'map' },
  {
    key: 'controls',
    view: 'gallery',
    label: { es: 'Controles de mapa', en: 'Map controls' },
    preview: 'map',
  },
  { key: 'layers', view: 'gallery', label: { es: 'Capas', en: 'Layers' }, preview: 'map' },
  { key: 'charts', view: 'gallery', label: { es: 'Gráficas', en: 'Charts' }, preview: 'canvas' },
  { key: 'tables', view: 'gallery', label: { es: 'Tablas', en: 'Tables' }, preview: 'canvas' },
  { key: 'detail', view: 'gallery', label: { es: 'Detalle', en: 'Detail' }, preview: 'canvas' },
  { key: 'layout', view: 'gallery', label: { es: 'Layout', en: 'Layout' }, preview: 'canvas' },
  { key: 'forms', view: 'basics', label: { es: 'Formularios', en: 'Forms' }, preview: 'canvas' },
]

export function getCategory(key: ComponentCategory): CategoryInfo {
  return defined(COMPONENT_CATEGORIES.find((category) => category.key === key))
}

export interface ComponentDoc {
  id: string
  /** Nombre del componente, tal como se escribe en el código (`GBButton`). */
  name: string
  /**
   * Título en la barra lateral y la cabecera cuando la entrada es un ejemplo y
   * no un componente ("Formulario de ejemplo"). Sin él, `name`.
   */
  title?: LocalizedText
  category: ComponentCategory
  description: LocalizedText
  propsSchema: PropField[]
  events: EventDoc[]
  /** Contenido de slot por defecto (texto), si el componente admite slot. */
  slotDefault?: string
  /** Tipos auxiliares de sus props complejas (sección "Tipos" de la documentación). */
  types?: TypeDoc[]
  notes?: LocalizedText
  /** Para qué sirve, con el caso del ejemplo contado como un caso real (gráficas de dominio). */
  guide?: EntryGuide
}

/**
 * Guía de uso de una entrada, para quien la va a usar (hidrólogos y técnicos
 * de clima): qué pregunta responde, en qué trabajo se usa, qué cuenta el
 * ejemplo y cómo leerla. Se pinta encima de la vista previa.
 */
export interface EntryGuide {
  /** La pregunta que responde, en una o dos frases. */
  purpose: LocalizedText
  /** Trabajos en que se usa (seguimiento de avenidas, planificación...). */
  uses: LocalizedText[]
  /** El caso del ejemplo: qué está pasando en los datos de la vista previa. */
  scenario: LocalizedText
  /** Claves para leerla. */
  reading: LocalizedText[]
}

function kebabCase(value: string): string {
  return value.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase()
}

/** Construye un snippet de plantilla Vue a partir del esquema de props y sus valores actuales. */
export function buildSnippet(
  tag: string,
  schema: PropField[],
  values: Record<string, unknown>,
  slotContent?: string,
): string {
  const attrs = schema
    .filter((field) => !field.docOnly)
    .map((field) => {
      const value = values[field.key]
      if (value === undefined || value === '') return null
      const attrName = kebabCase(field.key)
      if (field.type === 'boolean') {
        return value ? attrName : null
      }
      if (field.type === 'number') {
        return `:${attrName}="${value}"`
      }
      if (field.type === 'json') {
        return `:${attrName}="${field.snippetVar ?? field.key}"`
      }
      return `${attrName}="${value}"`
    })
    .filter((line): line is string => Boolean(line))

  const attrsBlock = attrs.length ? `\n  ${attrs.join('\n  ')}\n` : ' '

  if (slotContent !== undefined) {
    return `<${tag}${attrsBlock}>${slotContent}</${tag}>`
  }
  return attrs.length ? `<${tag}${attrsBlock}/>` : `<${tag} />`
}
