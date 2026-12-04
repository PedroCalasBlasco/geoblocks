import { defineAsyncComponent } from 'vue'
import { defined } from '@/core/utils/defined'
import LayoutPieceDemo from './components/LayoutPieceDemo.vue'
import type { PropField } from './propTypes'
import type { RegistryEntry } from './registry'
import {
  APP_LANGUAGE_DOC,
  APP_LOGO_DOC,
  APP_SECTION_DOC,
  APP_USER_DOC,
  ICON_VALUE_DOC,
  RESOLVED_ICON_DOC,
} from './typeDocs'
import { sectionOptions, SECTIONS_FIELD } from './utils/appShellExample'
import { formsToSnippet } from './utils/formsExample'
import {
  appSearchSuggestions,
  DEMO_LOGOS,
  DEMO_USER,
  iconResolverExamples,
  sectionsExample,
} from './utils/layoutExample'

/**
 * Entradas de las piezas del layout (las que coordina `GBAppShell`, y las
 * de su barra). Cada una se ve en su sitio con `LayoutPieceDemo`.
 */

type Values = Record<string, unknown>

/** Valores del editor → props: `''` es "sin prop"; `piece` elige la pieza a mostrar. */
function withoutEmpty(values: Values): Values {
  return Object.fromEntries(Object.entries(values).filter(([, value]) => value !== ''))
}

const SECTION_FIELD: PropField = {
  key: 'activeSection',
  label: 'Sección abierta',
  type: 'select',
  options: [''],
  optionsFrom: sectionOptions,
  default: 'capas',
  docType: 'string | null',
  description: 'Se elige entre las secciones del JSON.',
}

/** Nombre del listener de Vue para un evento: `update:x` → `onUpdate:x`; `a-b` → `onAB`. */
function handlerName(event: string): string {
  if (event.startsWith('update:')) return `onUpdate:${event.slice('update:'.length)}`
  return `on${event
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('')}`
}

/** Listeners que registran en el log y, si se indica, sincronizan el valor en el editor (v-model). */
function logBindings(
  events: string[],
  sync: Record<string, string> = {},
): RegistryEntry['bindings'] {
  return (values, log) =>
    Object.fromEntries(
      events.map((event) => [
        handlerName(event),
        (payload: unknown) => {
          const key = sync[event]
          if (key) values[key] = payload ?? ''
          log(event, payload)
        },
      ]),
    )
}

const BRAND_SCHEMA: PropField[] = [
  { key: 'title', label: 'Nombre de la app', type: 'string', default: 'Visor' },
  { key: 'subtitle', label: 'Subtítulo', type: 'string', default: 'Preproducción' },
  {
    key: 'compact',
    label: 'Reducido (móvil)',
    type: 'boolean',
    default: false,
    description: 'Dentro de GBAppShell se activa solo en móvil.',
  },
]

const SEARCH_SCHEMA: PropField[] = [
  {
    key: 'placeholder',
    label: 'Placeholder',
    type: 'string',
    default: 'Estación, municipio o código',
  },
  { key: 'minChars', label: 'Caracteres mínimos', type: 'number', default: 2, min: 1, max: 5 },
  {
    key: 'debounce',
    label: 'Debounce (ms)',
    type: 'number',
    default: 300,
    min: 0,
    max: 2000,
    step: 50,
  },
]

const USER_MENU_SCHEMA: PropField[] = [
  {
    key: 'userName',
    label: 'Nombre del usuario',
    type: 'string',
    default: defined(DEMO_USER.name),
    playgroundOnly: true,
  },
  {
    key: 'userEmail',
    label: 'Correo del usuario',
    type: 'string',
    default: defined(DEMO_USER.email),
    playgroundOnly: true,
  },
  {
    key: 'showTheme',
    label: 'Interruptor de tema',
    type: 'boolean',
    default: true,
    description: 'Sin v-model:theme, cambia el tema del playground (provideTheme).',
  },
  {
    key: 'showLocale',
    label: 'Selector de idioma',
    type: 'boolean',
    default: true,
    description: 'Sin v-model:locale, cambia el idioma del playground (provideLocale).',
  },
  { key: 'showLogout', label: '"Cerrar sesión"', type: 'boolean', default: true },
  { key: 'label', label: 'Nombre accesible', type: 'string', default: '' },
]

const DRAWER_SCHEMA: PropField[] = [
  { key: 'open', label: 'Abierto', type: 'boolean', default: true },
  { key: 'width', label: 'Ancho (px)', type: 'number', default: 320, min: 200, max: 480, step: 20 },
  {
    key: 'mode',
    label: 'Modo',
    type: 'select',
    options: ['push', 'overlay'],
    docType: "'push' | 'overlay'",
    default: 'push',
    description: 'push: empuja el contenido. overlay: lo tapa sin moverlo.',
  },
  { key: 'label', label: 'Nombre accesible', type: 'string', default: 'Capas' },
]

const DETAIL_SCHEMA: PropField[] = [
  { key: 'open', label: 'Abierto', type: 'boolean', default: true },
  {
    key: 'offset',
    label: 'Desde la izquierda (px)',
    type: 'number',
    default: 120,
    min: 0,
    max: 600,
    step: 20,
    description: 'En GBAppShell, el borde de los menús.',
  },
  { key: 'closeButton', label: 'Botón de cerrar', type: 'boolean', default: true },
  { key: 'label', label: 'Nombre accesible', type: 'string', default: '' },
  { key: 'closeLabel', label: 'Nombre del botón de cerrar', type: 'string', default: '' },
  {
    key: 'width',
    label: 'Ancho (v-model)',
    type: 'number',
    default: 0,
    min: 0,
    max: 900,
    step: 20,
    docType: 'number | undefined',
    description: '0 = sin prop: ocupa todo desde offset.',
  },
  {
    key: 'resizable',
    label: 'Redimensionable',
    type: 'boolean',
    default: false,
    description:
      'Asa en el borde izquierdo: arrastrar o flechas; doble clic o Inicio lo ocupa todo.',
  },
  {
    key: 'minWidth',
    label: 'Ancho mínimo',
    type: 'number',
    default: 320,
    min: 200,
    max: 600,
    step: 20,
  },
]

const SHEET_SCHEMA: PropField[] = [
  { key: 'open', label: 'Abierto', type: 'boolean', default: true },
  { key: 'expanded', label: 'Ampliado (v-model)', type: 'boolean', default: false },
  { key: 'height', label: 'Altura sin ampliar', type: 'string', default: '60%' },
  { key: 'label', label: 'Nombre accesible', type: 'string', default: 'Capas' },
]

const MOBILE_MENU_SCHEMA: PropField[] = [
  SECTIONS_FIELD,
  { key: 'open', label: 'Desplegado (v-model)', type: 'boolean', default: true },
  SECTION_FIELD,
]

const TOP_BAR_SCHEMA: PropField[] = [
  {
    key: 'position',
    label: 'Posición',
    type: 'select',
    options: ['top', 'bottom'],
    default: 'top',
  },
  { key: 'height', label: 'Alto (px)', type: 'number', default: 64, min: 48, max: 96, step: 4 },
]

const RAIL_SCHEMA: PropField[] = [
  SECTIONS_FIELD,
  SECTION_FIELD,
  { key: 'width', label: 'Ancho (px)', type: 'number', default: 56, min: 40, max: 96, step: 4 },
]

const ICON_SCHEMA: PropField[] = [
  {
    key: 'icon',
    label: 'Icono',
    type: 'string',
    default: 'mdi:layers',
    docType: 'IconValue',
    description: "Prueba 'tabler:map', 'mdi-map' o pega un trazado SVG.",
  },
  { key: 'size', label: 'Tamaño (px)', type: 'number', default: 24, min: 12, max: 96, step: 4 },
  {
    key: 'label',
    label: 'Nombre accesible',
    type: 'string',
    default: '',
    description: 'Sin él, el icono es decorativo (aria-hidden).',
  },
]

const PANEL_HEADER_SCHEMA: PropField[] = [
  { key: 'title', label: 'Título', type: 'string', default: 'Capas' },
  {
    key: 'direction',
    label: 'Flecha',
    type: 'select',
    options: ['left', 'down'],
    default: 'left',
    description: 'left en escritorio (el panel sale por la izquierda), down en móvil.',
  },
  { key: 'closeLabel', label: 'Nombre del botón', type: 'string', default: '' },
]

/**
 * Entrada de una pieza: se muestra con `LayoutPieceDemo` (`piece`), y
 * `map` adapta los valores del editor a props si hace falta.
 */
function pieceEntry(
  entry: Omit<RegistryEntry, 'category' | 'component' | 'toProps'> & {
    piece: string
    map?: (values: Values) => Values
  },
): RegistryEntry {
  const { piece, map, ...rest } = entry
  return {
    ...rest,
    category: 'layout',
    component: LayoutPieceDemo,
    toProps: (values) => {
      const props = withoutEmpty(values)
      return { ...(map ? map(props) : props), piece }
    },
  }
}

export const layoutEntries: RegistryEntry[] = [
  pieceEntry({
    id: 'gb-app-brand',
    name: 'GBAppBrand',
    piece: 'brand',
    description:
      'Logos, nombre y subtítulo de la aplicación en la barra. Dentro de GBAppShell en móvil se reduce sola.',
    propsSchema: BRAND_SCHEMA,
    events: [],
    staticProps: { logos: DEMO_LOGOS },
    types: [APP_LOGO_DOC],
    toSnippet: formsToSnippet('GBAppBrand', BRAND_SCHEMA, { extra: [':logos="logos"'] }),
    notes:
      'Cada logo: { src, alt, href?, height?, mobileHeight?, hideOnMobile? }. Con "Reducido" se ve como en móvil: sin el logo del ministerio (hideOnMobile) ni el subtítulo.',
  }),
  pieceEntry({
    id: 'gb-app-search',
    name: 'GBAppSearch',
    piece: 'search',
    description:
      'Buscador de la barra: GBSearchInput en forma de píldora, con etiquetas, acciones y avisos de no disponible por sugerencia.',
    propsSchema: SEARCH_SCHEMA,
    events: [
      { name: 'update:modelValue', payload: 'string', description: 'Texto del campo.' },
      { name: 'select', payload: 'SearchSuggestion', description: 'Sugerencia elegida.' },
      {
        name: 'suggestion-action',
        payload: '{ actionId, suggestion }',
        description:
          'Acción de una sugerencia (aquí, "Centrar en el mapa"). Con el teclado, Mayús + Intro.',
      },
      { name: 'submit', payload: 'string', description: 'Intro sin sugerencia activa.' },
    ],
    staticProps: { fetchSuggestions: appSearchSuggestions() },
    toSnippet: formsToSnippet('GBAppSearch', SEARCH_SCHEMA, {
      extra: [
        ':fetch-suggestions="buscar"',
        '@select="abrirFicha"',
        '@suggestion-action="centrar"',
      ],
    }),
    notes:
      'Escribe "ara" o "emb": las estaciones traen su tipo (Aforo, Embalse) y su origen como etiquetas, un botón "Centrar en el mapa", y el Embalse de San Juan sale como no visible en el mapa.',
    bindings: logBindings(['update:modelValue', 'select', 'suggestion-action', 'submit']),
  }),
  pieceEntry({
    id: 'gb-app-user-menu',
    name: 'GBAppUserMenu',
    piece: 'user-menu',
    map: ({ userName, userEmail, ...props }) => ({
      ...props,
      user: { name: userName, email: userEmail },
    }),
    description:
      'Avatar con el menú del usuario: nombre y correo, tema oscuro, idioma, opciones propias y cerrar sesión.',
    propsSchema: USER_MENU_SCHEMA,
    types: [APP_USER_DOC, APP_LANGUAGE_DOC],
    events: [
      { name: 'update:theme', payload: "'light' | 'dark'", description: 'Interruptor de tema.' },
      { name: 'update:locale', payload: 'string', description: 'Idioma elegido.' },
      { name: 'select', payload: 'MenuItem', description: 'Opción propia (items).' },
      { name: 'logout', description: 'Cerrar sesión: el proyecto borra la sesión y redirige.' },
    ],
    toSnippet: formsToSnippet('GBAppUserMenu', USER_MENU_SCHEMA, {
      extra: [':user="{ name, email }"', '@logout="cerrarSesion"'],
    }),
    notes:
      'Sin v-model, el tema y el idioma cambian los del playground: pruébalo. Se maneja con el teclado como GBMenu.',
    bindings: logBindings(['update:theme', 'update:locale', 'select', 'logout']),
  }),
  pieceEntry({
    id: 'gb-app-top-bar',
    name: 'GBAppTopBar',
    piece: 'top-bar',
    description:
      'Barra corporativa: marco con los slots brand, search y actions (y start). GBAppShell la pone arriba en escritorio y abajo en móvil.',
    propsSchema: TOP_BAR_SCHEMA,
    events: [],
    toSnippet: formsToSnippet('GBAppTopBar', TOP_BAR_SCHEMA, {
      slot: () =>
        '\n  <template #brand><GBAppBrand :logos="logos" /></template>\n  <template #search><GBAppSearch :fetch-suggestions="buscar" /></template>\n  <template #actions><GBAppUserMenu :user="usuario" /></template>\n',
    }),
  }),
  pieceEntry({
    id: 'gb-app-rail',
    name: 'GBAppRail',
    piece: 'rail',
    description: 'Barra vertical de iconos de sección.',
    propsSchema: RAIL_SCHEMA,
    events: [{ name: 'toggle', payload: 'string', description: 'Sección pulsada.' }],
    types: [APP_SECTION_DOC, ICON_VALUE_DOC],
    examples: [sectionsExample],
    toSnippet: formsToSnippet('GBAppRail', RAIL_SCHEMA, { extra: ['@toggle="alternar"'] }),
    bindings: (values, log) => ({
      onToggle: (id) => {
        values.activeSection = values.activeSection === id ? '' : id
        log('toggle', id)
      },
    }),
  }),
  pieceEntry({
    id: 'gb-app-drawer',
    name: 'GBAppDrawer',
    piece: 'drawer',
    description: 'Panel de sección de escritorio: se abre ensanchándose y empuja el contenido.',
    propsSchema: DRAWER_SCHEMA,
    events: [],
    toSnippet: formsToSnippet('GBAppDrawer', DRAWER_SCHEMA, { slot: () => '<PanelCapas />' }),
    notes: 'Cerrado mide 0 y es inerte, pero conserva su contenido mientras sale.',
  }),
  pieceEntry({
    id: 'gb-app-detail-panel',
    name: 'GBAppDetailPanel',
    piece: 'detail',
    description: 'Panel de detalle: entra por la derecha y tapa el contenido desde offset.',
    propsSchema: DETAIL_SCHEMA,
    events: [
      { name: 'close', description: 'Botón de cerrar.' },
      {
        name: 'update:width',
        payload: 'number | undefined',
        description: 'Se arrastró el asa (o undefined al ocuparlo todo): para v-model:width.',
      },
    ],
    map: (values) => ({ ...values, width: values.width || undefined }),
    toSnippet: formsToSnippet('GBAppDetailPanel', DETAIL_SCHEMA, {
      extra: ['@close="detalle = false"'],
      slot: () => '<FichaEstacion />',
    }),
    bindings: (values, log) => ({
      onClose: () => {
        values.open = false
        log('close')
      },
      'onUpdate:width': (width) => {
        values.width = width ?? 0
        log('update:width', width)
      },
    }),
  }),
  pieceEntry({
    id: 'gb-app-bottom-sheet',
    name: 'GBAppBottomSheet',
    piece: 'sheet',
    description: 'Panel móvil que sube desde abajo, con un asa para ampliarlo a toda la altura.',
    propsSchema: SHEET_SCHEMA,
    events: [
      {
        name: 'update:expanded',
        payload: 'boolean',
        description: 'Asa pulsada (v-model:expanded).',
      },
    ],
    toSnippet: formsToSnippet('GBAppBottomSheet', SHEET_SCHEMA, { slot: () => '<PanelCapas />' }),
    bindings: logBindings(['update:expanded'], { 'update:expanded': 'expanded' }),
  }),
  pieceEntry({
    id: 'gb-app-mobile-menu',
    name: 'GBAppMobileMenu',
    piece: 'mobile-menu',
    description:
      'Menú de secciones del móvil: sube encima de la barra, con un fondo que lo cierra al tocar fuera.',
    propsSchema: MOBILE_MENU_SCHEMA,
    events: [
      { name: 'update:open', payload: 'boolean', description: 'Se cerró tocando fuera.' },
      { name: 'select', payload: 'string', description: 'Sección elegida.' },
    ],
    types: [APP_SECTION_DOC, ICON_VALUE_DOC],
    toSnippet: formsToSnippet('GBAppMobileMenu', MOBILE_MENU_SCHEMA, {
      extra: ['v-model:open="menu"', '@select="abrir"'],
    }),
    bindings: logBindings(['update:open', 'select'], {
      'update:open': 'open',
      select: 'activeSection',
    }),
  }),
  pieceEntry({
    id: 'gb-app-panel-header',
    name: 'GBAppPanelHeader',
    piece: 'panel-header',
    description: 'Cabecera de un panel de sección: título y botón de cerrar con flecha.',
    propsSchema: PANEL_HEADER_SCHEMA,
    events: [
      { name: 'close', description: 'Botón de cerrar.' },
      {
        name: 'update:width',
        payload: 'number | undefined',
        description: 'Se arrastró el asa (o undefined al ocuparlo todo): para v-model:width.',
      },
    ],
    map: (values) => ({ ...values, width: values.width || undefined }),
    toSnippet: formsToSnippet('GBAppPanelHeader', PANEL_HEADER_SCHEMA, {
      extra: ['@close="cerrarPanel"'],
    }),
    bindings: logBindings(['close']),
  }),
  {
    id: 'gb-icon',
    name: 'GBIcon',
    category: 'layout',
    description:
      'Iconos de cualquier librería. Todas las props de icono (secciones, botones, menús, sugerencias...) aceptan lo mismo: un trazado de @mdi/js, un componente (Lucide, Font Awesome...) o un nombre que traduce provideIcons (Iconify, una fuente de iconos o un mapa propio). Abajo, la misma barra con cada origen.',
    propsSchema: ICON_SCHEMA,
    events: [],
    types: [ICON_VALUE_DOC, RESOLVED_ICON_DOC],
    examples: iconResolverExamples,
    // Aparte: importa @mdi/js, que entero (lo usa el resolvedor del playground) pesa ~3 MB.
    component: defineAsyncComponent(() => import('./components/IconsDemo.vue')),
    toProps: withoutEmpty,
    toSnippet: formsToSnippet('GBIcon', ICON_SCHEMA),
    notes:
      "El playground registra provideIcons con: 'mdi:…' → @mdi/js, 'mdi-…' → @mdi/font y cualquier otro 'prefijo:nombre' → Iconify (tabler incluido sin conexión). Escribe otro nombre en icon para probarlo.",
  },
]
