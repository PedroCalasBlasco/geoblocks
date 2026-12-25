import TableDemo from './components/TableDemo.vue'
import TableToolsDemo from './components/TableToolsDemo.vue'
import type { EventDoc, PropField } from './propTypes'
import type { LocalizedText } from './types'
import type { RegistryEntry } from './registry'
import { formsToSnippet } from './utils/formsExample'
import {
  DEMO_PAGE_SIZES,
  TABLE_SNIPPET_SCRIPT,
  TABLE_TOOLS_SNIPPET_SCRIPT,
  type DemoStation,
} from './utils/tableExample'

/**
 * Entradas de la categoría "Tablas" (dominio `table`). Van aparte de
 * `registry.ts` por tamaño; `registry` las incluye al final.
 */

type Values = Record<string, unknown>

/** Prop que solo se documenta (datos o v-model que enlaza el ejemplo). */
function docField(
  key: string,
  docType: string,
  defaultText: string,
  description: LocalizedText,
): PropField {
  return {
    key,
    label: { es: key, en: key },
    type: 'string',
    default: defaultText,
    docType,
    description,
    docOnly: true,
  }
}

const THEME_TABLE_FIELD: PropField = {
  key: 'theme',
  label: { es: 'Tema', en: 'Theme' },
  type: 'select',
  options: ['', 'dark', 'light'],
  default: '',
  description: {
    es: 'Vacío: hereda el tema global (provideTheme). Si no hay ninguno, "dark".',
    en: 'Empty: inherits the global theme (provideTheme). If there is none, "dark".',
  },
}

const DISABLED_FIELD: PropField = {
  key: 'disabled',
  label: { es: 'Deshabilitada', en: 'Disabled' },
  type: 'boolean',
  default: false,
  description: {
    es: 'Deshabilita los controles, p. ej. mientras carga.',
    en: 'Disables the controls, e.g. while loading.',
  },
}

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
    key: 'resizable',
    label: { es: 'Redimensionables', en: 'Resizable' },
    type: 'boolean',
    default: true,
    description: {
      es: 'Arrastra el borde de una cabecera (o ←/→ con el foco en él) para cambiar el ancho; doble clic vuelve al automático (v-model:column-widths).',
      en: "Drag a header's edge (or ←/→ with focus on it) to change the width; double-click goes back to automatic (v-model:column-widths).",
    },
  },
  {
    key: 'cardsBelow',
    label: { es: 'Tarjetas por debajo de (px)', en: 'Cards below (px)' },
    type: 'number',
    default: 520,
    min: 0,
    max: 1200,
    step: 20,
    description: {
      es: 'Por debajo de ese ancho del contenedor, cada fila es una tarjeta (prueba el lienzo en Móvil). Los campos siguen la priority de cada columna. 0: siempre tabla.',
      en: 'Below that container width, each row is a card (try the canvas on Mobile). The fields follow each column priority. 0: always a table.',
    },
  },
  {
    key: 'pinLast',
    label: { es: 'Fijar la última columna', en: 'Pin the last column' },
    type: 'boolean',
    default: false,
    playgroundOnly: true,
    description: {
      es: "Del playground: pinned: 'end' en Acciones. La primera columna ya queda fija al hacer scroll horizontal.",
      en: "Playground only: pinned: 'end' on Actions. The first column is already pinned when scrolling horizontally.",
    },
  },
  {
    key: 'showCellTypes',
    label: { es: 'Mostrar el tipo de celda', en: 'Show the cell type' },
    type: 'boolean',
    default: false,
    playgroundOnly: true,
    description: {
      es: 'Del playground: pone bajo cada cabecera el tipo de su cell (text, badge, alert, bar, sparkline, link o actions).',
      en: 'Playground only: shows under each header the type of its cell (text, badge, alert, bar, sparkline, link or actions).',
    },
  },
  {
    key: 'virtual',
    label: { es: 'Virtualizar', en: 'Virtualize' },
    type: 'boolean',
    default: false,
    description: {
      es: 'Solo pinta las filas visibles (más un margen): para miles de filas. Necesita un alto limitado (max-height). Pruébalo con 10 000 filas.',
      en: 'Only paints the visible rows (plus a margin): for thousands of rows. It needs a limited height (max-height). Try it with 10,000 rows.',
    },
  },
  {
    key: 'rowCount',
    label: { es: 'Número de filas', en: 'Number of rows' },
    type: 'select',
    options: ['12', '1000', '10000'],
    default: '12',
    playgroundOnly: true,
    description: {
      es: 'Del playground: añade estaciones sintéticas para probar la virtualización.',
      en: 'Playground only: adds synthetic stations to try the virtualization.',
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
  THEME_TABLE_FIELD,
]

const TOOLBAR_SCHEMA: PropField[] = [
  docField('columns', 'TableColumn<Row>[]', '', {
    es: "Todas las columnas, también las ocultas. Las que tienen filter: 'select' llevan filtro (en el ejemplo, Río).",
    en: "Every column, hidden ones included. Those with filter: 'select' get a filter (River, in the example).",
  }),
  docField('search', 'string', "''", {
    es: 'Texto de búsqueda (v-model:search).',
    en: 'Search text (v-model:search).',
  }),
  docField('filters', 'TableFilters', '{}', {
    es: 'Filtros activos por id de columna (v-model:filters).',
    en: 'Active filters by column id (v-model:filters).',
  }),
  docField('filterOptions', 'Record<string, TableFilterOption[]>', '{}', {
    es: 'Opciones de cada filtro con su recuento: las calcula useTableState.',
    en: 'Options of each filter with their count: useTableState computes them.',
  }),
  docField('hiddenColumns', 'string[]', '[]', {
    es: 'Columnas ocultas (v-model:hidden-columns).',
    en: 'Hidden columns (v-model:hidden-columns).',
  }),
  docField('total', 'number', '', {
    es: 'Filas que pasan la búsqueda y los filtros: se muestra y se anuncia.',
    en: 'Rows that pass the search and filters: it is shown and announced.',
  }),
  {
    key: 'searchable',
    label: { es: 'Búsqueda', en: 'Search' },
    type: 'boolean',
    default: true,
    description: {
      es: 'Sin mayúsculas ni acentos, en el texto que se ve en las columnas visibles.',
      en: 'Ignoring case and accents, in the text shown in the visible columns.',
    },
  },
  {
    key: 'columnToggle',
    label: { es: 'Menú de columnas', en: 'Columns menu' },
    type: 'boolean',
    default: true,
  },
  {
    key: 'exportable',
    label: { es: 'Exportar', en: 'Export' },
    type: 'boolean',
    default: true,
    description: {
      es: 'Emite export; en el ejemplo descarga el CSV de las filas filtradas (con ; y coma decimal en español).',
      en: 'Emits export; in the example it downloads the CSV of the filtered rows (with ; and a decimal comma in Spanish).',
    },
  },
  DISABLED_FIELD,
  THEME_TABLE_FIELD,
]

const PAGINATION_SCHEMA: PropField[] = [
  docField('page', 'number', '', {
    es: 'Página actual, desde 1 (v-model:page).',
    en: 'Current page, from 1 (v-model:page).',
  }),
  docField('pageSize', 'number | null', '', {
    es: 'Filas por página (v-model:page-size); null, sin paginar.',
    en: 'Rows per page (v-model:page-size); null, no pagination.',
  }),
  docField('total', 'number', '', {
    es: 'Filas en total (las que pasan la búsqueda y los filtros).',
    en: 'Total rows (those that pass the search and filters).',
  }),
  docField('pageSizes', 'number[]', '[25, 50, 100]', {
    es: 'Opciones del selector de filas por página; vacío, sin selector. En el ejemplo, [5, 10, 25].',
    en: 'Options of the rows-per-page selector; empty, no selector. In the example, [5, 10, 25].',
  }),
  {
    key: 'initialPageSize',
    label: { es: 'Filas por página al empezar', en: 'Initial rows per page' },
    type: 'select',
    options: DEMO_PAGE_SIZES.map(String),
    default: String(DEMO_PAGE_SIZES[0]),
    playgroundOnly: true,
    description: {
      es: 'Del playground: el pageSize con que empieza useTableState.',
      en: 'Playground only: the pageSize useTableState starts with.',
    },
  },
  DISABLED_FIELD,
  THEME_TABLE_FIELD,
]

const TOOLBAR_EVENTS: EventDoc[] = [
  {
    name: 'update:search',
    payload: 'string',
    description: { es: 'Al escribir en la búsqueda.', en: 'On typing in the search.' },
  },
  {
    name: 'update:filters',
    payload: 'TableFilters',
    description: {
      es: 'Al elegir o quitar valores de un filtro, o al pulsar "Quitar filtros".',
      en: 'On choosing or removing filter values, or on clicking "Clear filters".',
    },
  },
  {
    name: 'update:hiddenColumns',
    payload: 'string[]',
    description: {
      es: 'Al mostrar u ocultar una columna en el menú.',
      en: 'On showing or hiding a column in the menu.',
    },
  },
  {
    name: 'export',
    description: { es: 'Se pulsó exportar.', en: 'Export was clicked.' },
  },
]

const PAGINATION_EVENTS: EventDoc[] = [
  {
    name: 'update:page',
    payload: 'number',
    description: { es: 'Nueva página.', en: 'New page.' },
  },
  {
    name: 'update:pageSize',
    payload: 'number',
    description: {
      es: 'Nuevas filas por página; useTableState vuelve a la página 1.',
      en: 'New rows per page; useTableState goes back to page 1.',
    },
  },
]

function toolsProps(values: Values): Values {
  const { initialPageSize, ...rest } = withoutEmpty(values)
  return initialPageSize === undefined
    ? rest
    : { ...rest, initialPageSize: Number(initialPageSize) }
}

const toolbarTag = formsToSnippet('GBTableToolbar', TOOLBAR_SCHEMA, {
  extra: [
    'v-model:search="search"',
    'v-model:filters="filters"',
    'v-model:hidden-columns="hiddenColumns"',
    ':columns="columns"',
    ':filter-options="filterOptions"',
    ':total="total"',
  ],
})
const paginationTag = formsToSnippet('GBTablePagination', PAGINATION_SCHEMA, {
  extra: ['v-model:page="page"', 'v-model:page-size="pageSize"', ':total="total"'],
})
const TOOLS_TABLE_TAG =
  '<GBTable :columns="visibleColumns" :rows="rows" row-key="codigo" v-model:sort="sort" />'

function toolsSnippet(toolbar: string, pagination: string): string {
  const tags = [toolbar, TOOLS_TABLE_TAG, pagination].join('\n')
  return `${TABLE_TOOLS_SNIPPET_SCRIPT}\n\n<template>\n${indent(tags)}\n</template>`
}

function toolbarSnippet(values: Values): string {
  const tag = toolbarTag(values)
  const withExport = values.exportable ? tag.replace(/\s*\/>$/, '\n  @export="exportar"\n/>') : tag
  return toolsSnippet(withExport, paginationTag({}))
}

function paginationSnippet(values: Values): string {
  return toolsSnippet(toolbarTag({}), paginationTag(values))
}

/** Valores del editor → props: `''` es "sin prop". */
function withoutEmpty(values: Values): Values {
  return Object.fromEntries(Object.entries(values).filter(([, value]) => value !== ''))
}

const tagSnippet = formsToSnippet('GBTable', TABLE_SCHEMA, {
  extra: [':columns="columns"', ':rows="rows"', 'row-key="codigo"', 'v-model:sort="sort"'],
})

function tableSnippet(values: Values): string {
  const models = ['v-model:sort="sort"']
  if (values.selectionMode !== 'none') models.push('v-model:selection="seleccion"')
  if (values.resizable) models.push('v-model:column-widths="columnWidths"')
  const tag = tagSnippet(values).replace('v-model:sort="sort"', models.join('\n  '))
  const events = ['@row-action="handleAction"']
  if (values.clickableRows) events.unshift('@row-clicked="abrirFicha"')
  const handlers = tag.replace(/\s*\/>$/, `\n  ${events.join('\n  ')}\n/>`)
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
      es: 'Tabla de datos controlada sobre un <table> nativo: cada columna declara qué es su dato (field o value, y su format) y la tabla lo formatea con el idioma. Orden por columna, selección, filas pulsables, estados vacío/cargando/error, cabecera fija, columnas fijas y redimensionables, tarjetas en contenedores estrechos y celdas ricas (cell: píldora, aviso, barra, sparkline, enlace o botones de acción). En el ejemplo, useTableState ordena en el cliente.',
      en: 'Controlled data table on a native <table>: each column declares what its data is (field or value, and its format) and the table formats it with the locale. Sorting by column, selection, clickable rows, empty/loading/error states, a sticky header, pinned and resizable columns, cards in narrow containers and rich cells (cell: badge, alert, bar, sparkline, link or action buttons). In the example, useTableState sorts in the client.',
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
        name: 'update:columnWidths',
        payload: 'Record<string, number>',
        description: {
          es: 'Los anchos fijados, en px por id de columna, tras redimensionar una (v-model:column-widths).',
          en: 'The fixed widths, in px by column id, after resizing one (v-model:column-widths).',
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
      {
        name: 'row-action',
        payload: '[action: string, row: Row]',
        description: {
          es: "Se pulsó un botón de una columna de acciones (cell: { type: 'actions' }), sin pulsar ni seleccionar la fila. En el registro, la acción y el código.",
          en: "A button of an actions column was clicked (cell: { type: 'actions' }), without clicking or selecting the row. In the log, the action and the code.",
        },
      },
    ],
    toProps: withoutEmpty,
    toSnippet: tableSnippet,
    notes: {
      es: 'Prueba el teclado: Tab entra en la tabla, las flechas se mueven por las celdas (y entre los botones de Acciones), Inicio/Fin y Re Pág/Av Pág saltan, Intro pulsa la fila y espacio la selecciona. Los vacíos van siempre al final al ordenar, y los textos se comparan con el idioma ("Ávila" junto a "Avilés").',
      en: 'Try the keyboard: Tab enters the table, the arrows move between cells (and between the Actions buttons), Home/End and Page Up/Page Down jump, Enter clicks the row and Space selects it. Empty values always go last when sorting, and text is compared with the locale ("Ávila" next to "Avilés").',
    },
    component: TableDemo,
    bindings: (_values, log) => ({
      'onUpdate:sort': (sort) => log('update:sort', sort),
      'onUpdate:selection': (selection) => log('update:selection', selection),
      'onUpdate:columnWidths': (widths) => log('update:columnWidths', widths),
      onRowClicked: (row) => log('row-clicked', codeOf(row)),
      onRowHovered: (row) => log('row-hovered', codeOf(row)),
      onRowAction: (action, row) => log('row-action', [action, codeOf(row)]),
    }),
  },
  {
    id: 'gb-table-toolbar',
    name: 'GBTableToolbar',
    category: 'tables',
    description: {
      es: "Barra de herramientas controlada para una tabla: búsqueda sin mayúsculas ni acentos, un filtro múltiple por cada columna con filter: 'select' (con el recuento de cada valor), recuento de filas, quitar filtros, menú de columnas visibles y exportar. En el ejemplo, useTableState lo resuelve todo en el cliente.",
      en: "Controlled toolbar for a table: search ignoring case and accents, a multiple filter for each column with filter: 'select' (with the count of each value), row count, clear filters, a visible-columns menu and export. In the example, useTableState resolves everything in the client.",
    },
    propsSchema: TOOLBAR_SCHEMA,
    events: TOOLBAR_EVENTS,
    toProps: toolsProps,
    toSnippet: toolbarSnippet,
    notes: {
      es: 'Busca "avila" (encuentra "Ávila") o filtra por río: los recuentos de cada filtro tienen en cuenta la búsqueda y los demás filtros. Ocultar una columna quita su filtro y la saca de la búsqueda y del CSV.',
      en: 'Search "avila" (it finds "Ávila") or filter by river: the counts of each filter take the search and the other filters into account. Hiding a column removes its filter and takes it out of the search and the CSV.',
    },
    component: TableToolsDemo,
    bindings: (_values, log) => ({
      'onUpdate:search': (search) => log('update:search', search),
      'onUpdate:filters': (filters) => log('update:filters', filters),
      'onUpdate:hiddenColumns': (hidden) => log('update:hiddenColumns', hidden),
      onExport: () => log('export'),
    }),
  },
  {
    id: 'gb-table-pagination',
    name: 'GBTablePagination',
    category: 'tables',
    description: {
      es: 'Paginación controlada para una tabla: rango de filas ("1–5 de 12", anunciado al cambiar), primera, anterior, siguiente y última página, y filas por página. Con datos en un servidor, el proyecto pide la página que toque.',
      en: 'Controlled pagination for a table: row range ("1–5 of 12", announced when it changes), first, previous, next and last page, and rows per page. With data on a server, the project requests the right page.',
    },
    propsSchema: PAGINATION_SCHEMA,
    events: PAGINATION_EVENTS,
    toProps: toolsProps,
    toSnippet: paginationSnippet,
    notes: {
      es: 'Al buscar, filtrar, ordenar o cambiar las filas por página, useTableState vuelve a la página 1; si un filtro deja menos páginas, se queda en la última que existe.',
      en: 'On searching, filtering, sorting or changing the rows per page, useTableState goes back to page 1; if a filter leaves fewer pages, it stays on the last one that exists.',
    },
    component: TableToolsDemo,
    bindings: (_values, log) => ({
      'onUpdate:page': (page) => log('update:page', page),
      'onUpdate:pageSize': (size) => log('update:pageSize', size),
    }),
  },
]
