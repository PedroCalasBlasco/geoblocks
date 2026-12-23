import TableDemo from './components/TableDemo.vue'
import type { PropField } from './propTypes'
import type { RegistryEntry } from './registry'
import { formsToSnippet } from './utils/formsExample'
import { TABLE_SNIPPET_SCRIPT, type DemoStation } from './utils/tableExample'

/**
 * Entradas de la categoría "Tablas" (dominio `table`). Van aparte de
 * `registry.ts` por tamaño; `registry` las incluye al final.
 */

type Values = Record<string, unknown>

const TABLE_SCHEMA: PropField[] = [
  {
    key: 'caption',
    label: { es: 'Nombre accesible (caption)', en: 'Accessible name (caption)' },
    type: 'string',
    default: 'Estaciones de aforo',
    description: {
      es: 'El <caption> de la tabla, oculto a la vista: lo que anuncian los lectores de pantalla.',
      en: "The table's <caption>, visually hidden: what screen readers announce.",
    },
  },
  {
    key: 'selectionMode',
    label: { es: 'Selección', en: 'Selection' },
    type: 'select',
    options: ['none', 'single', 'multiple'],
    default: 'none',
    description: {
      es: "'single' selecciona la fila al pulsarla; 'multiple' añade casillas (v-model:selection). Con selección, la tabla pasa a role=\"grid\": flechas para moverse y espacio para seleccionar.",
      en: "'single' selects the row when clicked; 'multiple' adds checkboxes (v-model:selection). With selection, the table becomes role=\"grid\": arrows to move and Space to select.",
    },
  },
  {
    key: 'clickableRows',
    label: { es: 'Filas pulsables', en: 'Clickable rows' },
    type: 'boolean',
    default: true,
    description: {
      es: 'Emite row-clicked al pulsar una fila, también con Intro (p. ej. para abrir su ficha).',
      en: 'Emits row-clicked when a row is clicked, also with Enter (e.g. to open its card).',
    },
  },
  {
    key: 'density',
    label: { es: 'Densidad', en: 'Density' },
    type: 'select',
    options: ['comfortable', 'compact'],
    default: 'comfortable',
  },
  {
    key: 'maxHeight',
    label: { es: 'Alto máximo', en: 'Maximum height' },
    type: 'string',
    default: '360px',
    description: {
      es: 'Por encima, la tabla hace scroll con la cabecera fija.',
      en: 'Above it, the table scrolls with a sticky header.',
    },
  },
  {
    key: 'loading',
    label: { es: 'Cargando', en: 'Loading' },
    type: 'boolean',
    default: false,
    description: {
      es: 'Con filas, se quedan y la tabla se anuncia como ocupada; sin filas, sale el texto de carga.',
      en: 'With rows, they stay and the table is announced as busy; without rows, the loading text shows.',
    },
  },
  {
    key: 'error',
    label: { es: 'Error', en: 'Error' },
    type: 'string',
    default: '',
    description: {
      es: 'Un mensaje sustituye a las filas (slot error). Vacío: sin error.',
      en: 'A message replaces the rows (error slot). Empty: no error.',
    },
  },
  {
    key: 'emptyText',
    label: { es: 'Texto sin filas', en: 'Text without rows' },
    type: 'string',
    default: '',
    description: {
      es: 'Vacío: "No hay datos" (traducido). Actívalo con "Sin filas".',
      en: 'Empty: "No data" (translated). Turn on "Without rows" to see it.',
    },
  },
  {
    key: 'empty',
    label: { es: 'Sin filas', en: 'Without rows' },
    type: 'boolean',
    default: false,
    playgroundOnly: true,
    description: {
      es: 'Del playground: vacía las filas para ver el estado vacío o el de carga.',
      en: 'Playground only: empties the rows to see the empty or loading state.',
    },
  },
  {
    key: 'theme',
    label: { es: 'Tema', en: 'Theme' },
    type: 'select',
    options: ['', 'dark', 'light'],
    default: '',
    description: {
      es: 'Vacío: hereda el tema global (provideTheme). Si no hay ninguno, "dark".',
      en: 'Empty: inherits the global theme (provideTheme). If there is none, "dark".',
    },
  },
]

/** Valores del editor → props: `''` es "sin prop". */
function withoutEmpty(values: Values): Values {
  return Object.fromEntries(Object.entries(values).filter(([, value]) => value !== ''))
}

const tagSnippet = formsToSnippet('GBTable', TABLE_SCHEMA, {
  extra: [':columns="columns"', ':rows="rows"', 'row-key="codigo"', 'v-model:sort="sort"'],
})

function tableSnippet(values: Values): string {
  const withSelection = values.selectionMode !== 'none'
  const tag = tagSnippet(values).replace(
    'v-model:sort="sort"',
    withSelection ? 'v-model:sort="sort"\n  v-model:selection="seleccion"' : 'v-model:sort="sort"',
  )
  const handlers = values.clickableRows
    ? tag.replace(/\s*\/>$/, '\n  @row-clicked="abrirFicha"\n/>')
    : tag
  return `${TABLE_SNIPPET_SCRIPT}\n\n<template>\n${indent(handlers)}\n</template>`
}

function indent(code: string): string {
  return code
    .split('\n')
    .map((line) => `  ${line}`)
    .join('\n')
}

/** Código de la estación de un evento, para que el registro sea corto. */
function codeOf(row: unknown): string | null {
  return row ? (row as DemoStation).code : null
}

export const tableEntries: RegistryEntry[] = [
  {
    id: 'gb-table',
    name: 'GBTable',
    category: 'tables',
    description: {
      es: 'Tabla de datos controlada sobre un <table> nativo: cada columna declara qué es su dato (field o value, y su format) y la tabla lo formatea con el idioma. Orden por columna, selección, filas pulsables, estados vacío/cargando/error y cabecera fija. En el ejemplo, useTableState ordena en el cliente.',
      en: 'Controlled data table on a native <table>: each column declares what its data is (field or value, and its format) and the table formats it with the locale. Sorting by column, selection, clickable rows, empty/loading/error states and a sticky header. In the example, useTableState sorts in the client.',
    },
    propsSchema: TABLE_SCHEMA,
    events: [
      {
        name: 'update:sort',
        payload: 'TableSort | null',
        description: {
          es: 'Se pulsó una cabecera ordenable: ascendente, descendente y sin orden (v-model:sort).',
          en: 'A sortable header was clicked: ascending, descending and unsorted (v-model:sort).',
        },
      },
      {
        name: 'update:selection',
        payload: 'TableRowKey[]',
        description: {
          es: 'Las claves seleccionadas tras el cambio (v-model:selection).',
          en: 'The selected keys after the change (v-model:selection).',
        },
      },
      {
        name: 'row-clicked',
        payload: 'Row',
        description: {
          es: 'Se pulsó una fila, con el ratón o con Intro (con clickableRows). En el registro, su código.',
          en: 'A row was clicked, with the mouse or Enter (with clickableRows). In the log, its code.',
        },
      },
      {
        name: 'row-hovered',
        payload: 'Row | null',
        description: {
          es: 'El ratón entró en una fila, o null al salir de la tabla: p. ej. para resaltarla en el mapa.',
          en: 'The mouse entered a row, or null when leaving the table: e.g. to highlight it on the map.',
        },
      },
    ],
    toProps: withoutEmpty,
    toSnippet: tableSnippet,
    notes: {
      es: 'Prueba el teclado con selección o filas pulsables: Tab entra en la tabla, las flechas se mueven por las celdas, Inicio/Fin y Re Pág/Av Pág saltan, Intro pulsa la fila y espacio la selecciona. Los vacíos van siempre al final al ordenar, y los textos se comparan con el idioma ("Ávila" junto a "Avilés").',
      en: 'Try the keyboard with selection or clickable rows: Tab enters the table, the arrows move between cells, Home/End and Page Up/Page Down jump, Enter clicks the row and Space selects it. Empty values always go last when sorting, and text is compared with the locale ("Ávila" next to "Avilés").',
    },
    component: TableDemo,
    bindings: (_values, log) => ({
      'onUpdate:sort': (sort) => log('update:sort', sort),
      'onUpdate:selection': (selection) => log('update:selection', selection),
      onRowClicked: (row) => log('row-clicked', codeOf(row)),
      onRowHovered: (row) => log('row-hovered', codeOf(row)),
    }),
  },
]
