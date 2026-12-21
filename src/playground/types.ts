import type { Component } from 'vue'
import type { WidgetPosition } from '@/core/types/common'
import type { MapLibraryOption } from '@/map/types/map'
import type { PropField } from './propTypes'

export type { MapLibraryOption }

/** Idiomas de los textos del playground. `en-US` usa los de `en`. */
export type PlaygroundLanguage = 'es' | 'en'

/**
 * Texto del playground en sus dos idiomas. Un `string` suelto es un texto
 * aún sin traducir: se muestra igual en los dos (lo vigila `registry.spec.ts`).
 */
export type LocalizedText = string | Record<PlaygroundLanguage, string>

/**
 * Campo editable del compositor de widgets: el mismo de la galería
 * (`PropField`), porque el compositor deriva sus campos de `registry.ts`.
 */
export type WidgetPropField = PropField

/**
 * Entrada del registro de widgets disponibles para componer sobre el mapa
 * (ver `utils/widgetRegistry.ts`).
 */
export interface WidgetRegistryEntry {
  /** Id estable del tipo de widget, usado en `WidgetPlacement.widgetType`. */
  id: string
  /** Nombre legible mostrado en el selector de widgets. */
  label: LocalizedText
  /** Nombre del componente tal como se importaría (usado al generar el snippet de código). */
  componentName: string
  /** Componente Vue a instanciar sobre el mapa. */
  component: Component
  /** Props editables desde el panel del compositor. */
  propsSchema: WidgetPropField[]
  /**
   * Props adicionales no editables (p. ej. arrays complejos como una línea de
   * tiempo o una lista de items de leyenda) necesarias para que el widget
   * funcione con datos de ejemplo.
   */
  staticProps?: () => Record<string, unknown>
  /**
   * Construye los listeners a aplicar sobre la instancia colocada, con acceso
   * de lectura/escritura a sus props actuales (para widgets con `v-model`,
   * como `GBMapTimeControls` o `GBMapTimeRangeControls`) y a un logger para
   * reportar eventos al monitor de eventos del compositor.
   */
  bindings?: (
    props: Record<string, unknown>,
    log: (name: string, payload?: unknown) => void,
  ) => Record<string, (...args: unknown[]) => void>
}

/**
 * Una instancia de widget colocada sobre el mapa en el compositor del
 * playground, con su posición y el estado actual de sus props editables.
 */
export interface WidgetPlacement {
  /** Identificador único de esta instancia colocada (no del tipo de widget). */
  instanceId: string
  /** Id del widget en el registro (`WidgetRegistryEntry.id`). */
  widgetType: string
  /** Esquina del mapa donde se ancla el widget. */
  position: WidgetPosition
  /** Valores de props editables actuales, mutados en vivo desde `WidgetPanel`. */
  props: Record<string, unknown>
}

/**
 * Tipo de control con que la vista "Estilos" edita una propiedad de
 * `LayerStyle`: un color, un número, un trazo discontinuo, una opción de una
 * lista, una casilla o las paradas de un degradado.
 */
export type StyleControlKind =
  | 'color'
  | 'range'
  | 'dash'
  | 'choice'
  | 'icon'
  | 'text'
  | 'boolean'
  | 'glow'
  | 'gradient'
  | 'aggregate'
  | 'donut'

/**
 * Un control de la vista "Estilos": qué propiedad de `LayerStyle` edita (su
 * ruta) y cómo. Las listas viven en `utils/styleControls.ts`.
 */
export interface StyleControlField {
  /** Ruta de la propiedad dentro del estilo, p. ej. `['point', 'stroke', 'width']`. */
  path: readonly string[]
  /** Texto de la etiqueta del control. */
  label: LocalizedText
  /** Tipo de control. */
  kind: StyleControlKind
  /** Valor que aplica la librería si la propiedad no está en el estilo. */
  fallback?: number | string
  /** Mínimo de un deslizador. */
  min?: number
  /** Máximo de un deslizador. */
  max?: number
  /** Paso de un deslizador. */
  step?: number
  /** Opciones de un control `choice`, o los iconos sugeridos de un control `icon`. */
  options?: StyleControlOption<string>[]
  /**
   * Modos que admite, si no son todos los de su tipo: las propiedades que la
   * librería solo acepta fijas (p. ej. `casing.width`) llevan `['fixed']`.
   */
  modes?: StyleValueMode[]
  /** Si la propiedad es obligatoria en su objeto: no se ofrece quitarla. */
  isRequired?: boolean
  /**
   * Texto que enseña un deslizador sin valor cuando el de la librería no es un
   * número fijo (p. ej. `'auto'` en la separación de las etiquetas).
   */
  unsetText?: LocalizedText
  /** Texto de la opción sin valor de un control `choice`. @default 'Por defecto' */
  unsetLabel?: LocalizedText
  /** Si una casilla (`boolean`) está marcada sin valor, porque la librería la activa por defecto. */
  defaultChecked?: boolean
  /**
   * De dónde salen las propiedades de los modos de datos y del texto: de los
   * puntos (por defecto), de los grupos (`point_count` y los resúmenes de
   * `aggregate`) o de ninguna parte (un título, que no lleva propiedades).
   */
  propertySource?: 'features' | 'cluster' | 'none'
  /** Condición para enseñar el control (p. ej. la forma, solo en los marcadores). */
  showWhen?: StyleControlCondition
}

/** Condición sobre otra propiedad del estilo para enseñar un control. */
export interface StyleControlCondition {
  /** Ruta de la propiedad que se mira, p. ej. `['point', 'type']`. */
  path: readonly string[]
  /** Valores con los que se enseña el control. */
  values: readonly unknown[]
  /** Valor de la propiedad si no está en el estilo (el de la librería). */
  fallback?: unknown
}

/** Un grupo de controles con su título (General, Puntos, Líneas, Polígonos). */
export interface StyleControlSection {
  /** Identificador estable del grupo. */
  id: string
  /** Título visible del grupo. */
  title: LocalizedText
  /** Controles del grupo, en orden. */
  fields: StyleControlField[]
  /**
   * Casilla que activa la pieza del grupo (borde, flechas, trama...). Sin ella
   * el grupo siempre está activo.
   */
  toggle?: StyleControlToggle
  /**
   * Casilla de otro grupo de la que depende este: si está apagada, el grupo
   * no se enseña (p. ej. la posición de las etiquetas, sin etiquetas).
   */
  dependsOn?: StyleControlToggle
  /**
   * Pieza del estilo que tiene que existir para enseñar el grupo (p. ej.
   * `['line']` para el flujo): así un grupo que mezcla geometrías solo enseña
   * lo que pinta la capa.
   */
  requires?: readonly string[]
}

/** Casilla que activa una pieza opcional de `LayerStyle` en la vista "Estilos". */
export interface StyleControlToggle {
  /** Ruta de la pieza, p. ej. `['line', 'casing']`. */
  path: readonly string[]
  /** Texto de la casilla. */
  label: LocalizedText
  /**
   * Valor que se escribe al activarla (p. ej. `true` o una trama inicial);
   * `undefined` la quita, para las piezas activas por defecto.
   */
  value: unknown
  /**
   * Valor inicial calculado a partir de los datos (p. ej. el anillo de los
   * grupos, con la primera propiedad por categorías); tiene prioridad sobre
   * `value`.
   */
  initialValue?: (properties: StylePropertySummary[]) => unknown
  /**
   * Si la pieza está activa sin valor, como el contorno de las etiquetas:
   * entonces se apaga con `false`.
   */
  isOnByDefault?: boolean
}

/** Un grupo de opciones con título (`<optgroup>`) de un control de la vista "Estilos". */
export interface StyleControlOptionGroup<T> {
  /** Título del grupo. */
  label: LocalizedText
  /** Opciones del grupo, en orden. */
  options: StyleControlOption<T>[]
}

/**
 * Cómo se calcula un valor en los controles de la vista "Estilos": fijo, con
 * el zoom o con una propiedad de los datos (`match`, `steps`, `interpolate`).
 */
export type StyleValueMode = 'fixed' | 'zoom' | 'match' | 'steps' | 'interpolate'

/**
 * Resumen de una propiedad de los datos de prueba, para ofrecerla en los
 * modos que dependen de los datos.
 */
export interface StylePropertySummary {
  /** Nombre de la propiedad (`feature.properties`). */
  name: string
  /** Si todos sus valores son números: vale para clases y rampas. */
  isNumeric: boolean
  /** Valores distintos como texto, ordenados; `null` si son demasiados para un `match`. */
  categories: string[] | null
  /** Valores numéricos ordenados de menor a mayor (vacío si no es numérica). */
  values: number[]
}

/** Una opción con nombre de un control de la vista "Estilos". */
export interface StyleControlOption<T> {
  /** Texto de la opción. */
  label: LocalizedText
  /** Valor que escribe en el estilo. */
  value: T
}
