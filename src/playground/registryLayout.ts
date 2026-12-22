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
import { sectionOptions, SECTIONS_FIELD, toMaxHeight } from './utils/appShellExample'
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
  label: { es: 'Sección abierta', en: 'Open section' },
  type: 'select',
  options: [''],
  optionsFrom: sectionOptions,
  default: 'capas',
  docType: 'string | null',
  description: {
    es: 'Se elige entre las secciones del JSON.',
    en: 'Chosen from the sections in the JSON.',
  },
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
  {
    key: 'title',
    label: { es: 'Nombre de la app', en: 'App name' },
    type: 'string',
    default: 'Visor',
  },
  {
    key: 'subtitle',
    label: { es: 'Subtítulo', en: 'Subtitle' },
    type: 'string',
    default: 'Preproducción',
  },
  {
    key: 'compact',
    label: { es: 'Reducido (móvil)', en: 'Compact (mobile)' },
    type: 'boolean',
    default: false,
    description: {
      es: 'Dentro de GBAppShell se activa solo en móvil.',
      en: 'Inside GBAppShell it turns on by itself on mobile.',
    },
  },
]

const SEARCH_SCHEMA: PropField[] = [
  {
    key: 'placeholder',
    label: { es: 'Placeholder', en: 'Placeholder' },
    type: 'string',
    default: 'Estación, municipio o código',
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
    key: 'debounce',
    label: { es: 'Debounce (ms)', en: 'Debounce (ms)' },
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
    label: { es: 'Nombre del usuario', en: 'User name' },
    type: 'string',
    default: defined(DEMO_USER.name),
    playgroundOnly: true,
  },
  {
    key: 'userEmail',
    label: { es: 'Correo del usuario', en: 'User email' },
    type: 'string',
    default: defined(DEMO_USER.email),
    playgroundOnly: true,
  },
  {
    key: 'showTheme',
    label: { es: 'Interruptor de tema', en: 'Theme switch' },
    type: 'boolean',
    default: true,
    description: {
      es: 'Sin v-model:theme, cambia el tema del playground (provideTheme).',
      en: 'Without v-model:theme, it changes the playground theme (provideTheme).',
    },
  },
  {
    key: 'showLocale',
    label: { es: 'Selector de idioma', en: 'Language picker' },
    type: 'boolean',
    default: true,
    description: {
      es: 'Sin v-model:locale, cambia el idioma del playground (provideLocale).',
      en: 'Without v-model:locale, it changes the playground language (provideLocale).',
    },
  },
  {
    key: 'showLogout',
    label: { es: '"Cerrar sesión"', en: '"Sign out"' },
    type: 'boolean',
    default: true,
  },
  {
    key: 'label',
    label: { es: 'Nombre accesible', en: 'Accessible name' },
    type: 'string',
    default: '',
  },
]

const DRAWER_SCHEMA: PropField[] = [
  { key: 'open', label: { es: 'Abierto', en: 'Open' }, type: 'boolean', default: true },
  {
    key: 'width',
    label: { es: 'Ancho (px)', en: 'Width (px)' },
    type: 'number',
    default: 320,
    min: 200,
    max: 480,
    step: 20,
  },
  {
    key: 'mode',
    label: { es: 'Modo', en: 'Mode' },
    type: 'select',
    options: ['push', 'overlay'],
    docType: "'push' | 'overlay'",
    default: 'push',
    description: {
      es: 'push: empuja el contenido. overlay: lo tapa sin moverlo.',
      en: 'push: pushes the content. overlay: covers it without moving it.',
    },
  },
  {
    key: 'label',
    label: { es: 'Nombre accesible', en: 'Accessible name' },
    type: 'string',
    default: 'Capas',
  },
]

const DETAIL_SCHEMA: PropField[] = [
  { key: 'open', label: { es: 'Abierto', en: 'Open' }, type: 'boolean', default: true },
  {
    key: 'offset',
    label: { es: 'Desde la izquierda (px)', en: 'From the left (px)' },
    type: 'number',
    default: 120,
    min: 0,
    max: 600,
    step: 20,
    description: {
      es: 'En GBAppShell, el borde de los menús.',
      en: 'In GBAppShell, the edge of the menus.',
    },
  },
  {
    key: 'closeButton',
    label: { es: 'Botón de cerrar', en: 'Close button' },
    type: 'boolean',
    default: true,
  },
  {
    key: 'label',
    label: { es: 'Nombre accesible', en: 'Accessible name' },
    type: 'string',
    default: '',
  },
  {
    key: 'closeLabel',
    label: { es: 'Nombre del botón de cerrar', en: 'Close button name' },
    type: 'string',
    default: '',
  },
  {
    key: 'width',
    label: { es: 'Ancho (v-model)', en: 'Width (v-model)' },
    type: 'number',
    default: 0,
    min: 0,
    max: 900,
    step: 20,
    docType: 'number | undefined',
    description: {
      es: '0 = sin prop: ocupa todo desde offset.',
      en: '0 = no prop: fills everything from offset.',
    },
  },
  {
    key: 'resizable',
    label: { es: 'Redimensionable', en: 'Resizable' },
    type: 'boolean',
    default: false,
    description: {
      es: 'Asa en el borde izquierdo: arrastrar o flechas; doble clic o Inicio lo ocupa todo.',
      en: 'Handle on the left edge: drag or use the arrows; double-click or Home fills everything.',
    },
  },
  {
    key: 'minWidth',
    label: { es: 'Ancho mínimo', en: 'Minimum width' },
    type: 'number',
    default: 320,
    min: 200,
    max: 600,
    step: 20,
  },
]

const SHEET_SCHEMA: PropField[] = [
  { key: 'open', label: { es: 'Abierto', en: 'Open' }, type: 'boolean', default: true },
  {
    key: 'expanded',
    label: { es: 'Ampliado (v-model)', en: 'Expanded (v-model)' },
    type: 'boolean',
    default: false,
  },
  {
    key: 'height',
    label: { es: 'Altura sin ampliar', en: 'Collapsed height' },
    type: 'string',
    default: '60%',
  },
  {
    key: 'label',
    label: { es: 'Nombre accesible', en: 'Accessible name' },
    type: 'string',
    default: 'Capas',
  },
]

const BOTTOM_PANEL_SCHEMA: PropField[] = [
  {
    key: 'open',
    label: { es: 'Abierto (v-model)', en: 'Open (v-model)' },
    type: 'boolean',
    default: true,
  },
  {
    key: 'collapsed',
    label: { es: 'Plegado (v-model)', en: 'Collapsed (v-model)' },
    type: 'boolean',
    default: false,
    description: {
      es: 'Solo la cabecera, como una pestaña en el borde.',
      en: 'Only the header, like a tab on the edge.',
    },
  },
  {
    key: 'height',
    label: { es: 'Altura (v-model)', en: 'Height (v-model)' },
    type: 'number',
    default: 0,
    min: 0,
    max: 600,
    step: 20,
    docType: 'number | undefined',
    description: {
      es: '0 = sin prop: el 40 % del contenedor.',
      en: '0 = no prop: 40% of the container.',
    },
  },
  {
    key: 'resizable',
    label: { es: 'Redimensionable', en: 'Resizable' },
    type: 'boolean',
    default: false,
    description: {
      es: 'Asa en el borde superior: arrastrar o flechas; doble clic o Inicio vuelve a la altura por defecto.',
      en: 'Handle on the top edge: drag or use the arrows; double-click or Home goes back to the default height.',
    },
  },
  {
    key: 'minHeight',
    label: { es: 'Altura mínima', en: 'Minimum height' },
    type: 'number',
    default: 120,
    min: 48,
    max: 400,
    step: 20,
  },
  {
    key: 'maxHeight',
    label: { es: 'Altura máxima', en: 'Maximum height' },
    type: 'string',
    default: '70%',
    docType: 'number | `${number}%`',
    description: {
      es: "En porcentaje ('70%') o en px (un número).",
      en: "As a percentage ('70%') or in px (a number).",
    },
  },
  {
    key: 'mode',
    label: { es: 'Modo', en: 'Mode' },
    type: 'select',
    options: ['push', 'overlay'],
    docType: "'push' | 'overlay'",
    default: 'push',
    description: {
      es: 'push: el contenido se encoge. overlay: lo tapa sin cambiarlo de tamaño.',
      en: 'push: the content shrinks. overlay: covers it without resizing it.',
    },
  },
  {
    key: 'label',
    label: { es: 'Título', en: 'Title' },
    type: 'string',
    default: 'Estaciones',
  },
  {
    key: 'closeButton',
    label: { es: 'Botón de cerrar', en: 'Close button' },
    type: 'boolean',
    default: true,
  },
  {
    key: 'collapsible',
    label: { es: 'Botón de plegar', en: 'Collapse button' },
    type: 'boolean',
    default: true,
  },
]

const MOBILE_MENU_SCHEMA: PropField[] = [
  SECTIONS_FIELD,
  {
    key: 'open',
    label: { es: 'Desplegado (v-model)', en: 'Open (v-model)' },
    type: 'boolean',
    default: true,
  },
  SECTION_FIELD,
]

const TOP_BAR_SCHEMA: PropField[] = [
  {
    key: 'position',
    label: { es: 'Posición', en: 'Position' },
    type: 'select',
    options: ['top', 'bottom'],
    default: 'top',
  },
  {
    key: 'height',
    label: { es: 'Alto (px)', en: 'Height (px)' },
    type: 'number',
    default: 64,
    min: 48,
    max: 96,
    step: 4,
  },
]

const RAIL_SCHEMA: PropField[] = [
  SECTIONS_FIELD,
  SECTION_FIELD,
  {
    key: 'width',
    label: { es: 'Ancho (px)', en: 'Width (px)' },
    type: 'number',
    default: 56,
    min: 40,
    max: 96,
    step: 4,
  },
]

const ICON_SCHEMA: PropField[] = [
  {
    key: 'icon',
    label: { es: 'Icono', en: 'Icon' },
    type: 'string',
    default: 'mdi:layers',
    docType: 'IconValue',
    description: {
      es: "Prueba 'tabler:map', 'mdi-map' o pega un trazado SVG.",
      en: "Try 'tabler:map', 'mdi-map' or paste an SVG path.",
    },
  },
  {
    key: 'size',
    label: { es: 'Tamaño (px)', en: 'Size (px)' },
    type: 'number',
    default: 24,
    min: 12,
    max: 96,
    step: 4,
  },
  {
    key: 'label',
    label: { es: 'Nombre accesible', en: 'Accessible name' },
    type: 'string',
    default: '',
    description: {
      es: 'Sin él, el icono es decorativo (aria-hidden).',
      en: 'Without it, the icon is decorative (aria-hidden).',
    },
  },
]

const PANEL_HEADER_SCHEMA: PropField[] = [
  { key: 'title', label: { es: 'Título', en: 'Title' }, type: 'string', default: 'Capas' },
  {
    key: 'direction',
    label: { es: 'Flecha', en: 'Arrow' },
    type: 'select',
    options: ['left', 'down'],
    default: 'left',
    description: {
      es: 'left en escritorio (el panel sale por la izquierda), down en móvil.',
      en: 'left on desktop (the panel comes from the left), down on mobile.',
    },
  },
  {
    key: 'closeLabel',
    label: { es: 'Nombre del botón', en: 'Button name' },
    type: 'string',
    default: '',
  },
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
    description: {
      es: 'Logos, nombre y subtítulo de la aplicación en la barra. Dentro de GBAppShell en móvil se reduce sola.',
      en: 'Logos, name and subtitle of the application in the bar. Inside GBAppShell it shrinks by itself on mobile.',
    },
    propsSchema: BRAND_SCHEMA,
    events: [],
    staticProps: { logos: DEMO_LOGOS },
    types: [APP_LOGO_DOC],
    toSnippet: formsToSnippet('GBAppBrand', BRAND_SCHEMA, { extra: [':logos="logos"'] }),
    notes: {
      es: 'Cada logo: { src, alt, href?, height?, mobileHeight?, hideOnMobile? }. Con "Reducido" se ve como en móvil: sin el logo del ministerio (hideOnMobile) ni el subtítulo.',
      en: 'Each logo: { src, alt, href?, height?, mobileHeight?, hideOnMobile? }. With "Compact" it looks as on mobile: without the ministry logo (hideOnMobile) or the subtitle.',
    },
  }),
  pieceEntry({
    id: 'gb-app-search',
    name: 'GBAppSearch',
    piece: 'search',
    description: {
      es: 'Buscador de la barra: GBSearchInput en forma de píldora, con etiquetas, acciones y avisos de no disponible por sugerencia.',
      en: "The bar's search box: a pill-shaped GBSearchInput, with tags, actions and unavailability notices per suggestion.",
    },
    propsSchema: SEARCH_SCHEMA,
    events: [
      {
        name: 'update:modelValue',
        payload: 'string',
        description: { es: 'Texto del campo.', en: 'Field text.' },
      },
      {
        name: 'select',
        payload: 'SearchSuggestion',
        description: { es: 'Sugerencia elegida.', en: 'Chosen suggestion.' },
      },
      {
        name: 'suggestion-action',
        payload: '{ actionId, suggestion }',
        description: {
          es: 'Acción de una sugerencia (aquí, "Centrar en el mapa"). Con el teclado, Mayús + Intro.',
          en: 'A suggestion\'s action (here, "Centrar en el mapa"). With the keyboard, Shift + Enter.',
        },
      },
      {
        name: 'submit',
        payload: 'string',
        description: { es: 'Intro sin sugerencia activa.', en: 'Enter with no active suggestion.' },
      },
    ],
    staticProps: { fetchSuggestions: appSearchSuggestions() },
    toSnippet: formsToSnippet('GBAppSearch', SEARCH_SCHEMA, {
      extra: [
        ':fetch-suggestions="buscar"',
        '@select="abrirFicha"',
        '@suggestion-action="centrar"',
      ],
    }),
    notes: {
      es: 'Escribe "ara" o "emb": las estaciones traen su tipo (Aforo, Embalse) y su origen como etiquetas, un botón "Centrar en el mapa", y el Embalse de San Juan sale como no visible en el mapa.',
      en: 'Type "ara" or "emb": stations come with their type (Aforo, Embalse) and source as tags and a "Centrar en el mapa" button, and Embalse de San Juan shows as not visible on the map.',
    },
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
    description: {
      es: 'Avatar con el menú del usuario: nombre y correo, tema oscuro, idioma, opciones propias y cerrar sesión.',
      en: 'Avatar with the user menu: name and email, dark theme, language, custom items and sign out.',
    },
    propsSchema: USER_MENU_SCHEMA,
    types: [APP_USER_DOC, APP_LANGUAGE_DOC],
    events: [
      {
        name: 'update:theme',
        payload: "'light' | 'dark'",
        description: { es: 'Interruptor de tema.', en: 'Theme switch.' },
      },
      {
        name: 'update:locale',
        payload: 'string',
        description: { es: 'Idioma elegido.', en: 'Chosen language.' },
      },
      {
        name: 'select',
        payload: 'MenuItem',
        description: { es: 'Opción propia (items).', en: 'Custom item (items).' },
      },
      {
        name: 'logout',
        description: {
          es: 'Cerrar sesión: el proyecto borra la sesión y redirige.',
          en: 'Sign out: the project clears the session and redirects.',
        },
      },
    ],
    toSnippet: formsToSnippet('GBAppUserMenu', USER_MENU_SCHEMA, {
      extra: [':user="{ name, email }"', '@logout="cerrarSesion"'],
    }),
    notes: {
      es: 'Sin v-model, el tema y el idioma cambian los del playground: pruébalo. Se maneja con el teclado como GBMenu.',
      en: "Without v-model, the theme and language change the playground's: try it. It is keyboard-operated like GBMenu.",
    },
    bindings: logBindings(['update:theme', 'update:locale', 'select', 'logout']),
  }),
  pieceEntry({
    id: 'gb-app-top-bar',
    name: 'GBAppTopBar',
    piece: 'top-bar',
    description: {
      es: 'Barra corporativa: marco con los slots brand, search y actions (y start). GBAppShell la pone arriba en escritorio y abajo en móvil.',
      en: 'Corporate bar: a frame with the brand, search and actions slots (and start). GBAppShell puts it at the top on desktop and at the bottom on mobile.',
    },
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
    description: {
      es: 'Barra vertical de iconos de sección.',
      en: 'Vertical bar of section icons.',
    },
    propsSchema: RAIL_SCHEMA,
    events: [
      {
        name: 'toggle',
        payload: 'string',
        description: { es: 'Sección pulsada.', en: 'Section pressed.' },
      },
    ],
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
    description: {
      es: 'Panel de sección de escritorio: se abre ensanchándose y empuja el contenido.',
      en: 'Desktop section panel: it opens by widening and pushes the content.',
    },
    propsSchema: DRAWER_SCHEMA,
    events: [],
    toSnippet: formsToSnippet('GBAppDrawer', DRAWER_SCHEMA, { slot: () => '<PanelCapas />' }),
    notes: {
      es: 'Cerrado mide 0 y es inerte, pero conserva su contenido mientras sale.',
      en: 'Closed it measures 0 and is inert, but it keeps its content while leaving.',
    },
  }),
  pieceEntry({
    id: 'gb-app-detail-panel',
    name: 'GBAppDetailPanel',
    piece: 'detail',
    description: {
      es: 'Panel de detalle: entra por la derecha y tapa el contenido desde offset.',
      en: 'Detail panel: it comes in from the right and covers the content from offset.',
    },
    propsSchema: DETAIL_SCHEMA,
    events: [
      { name: 'close', description: { es: 'Botón de cerrar.', en: 'Close button.' } },
      {
        name: 'update:width',
        payload: 'number | undefined',
        description: {
          es: 'Se arrastró el asa (o undefined al ocuparlo todo): para v-model:width.',
          en: 'The handle was dragged (or undefined when filling everything): for v-model:width.',
        },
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
    id: 'gb-app-bottom-panel',
    name: 'GBAppBottomPanel',
    piece: 'bottom-panel',
    description: {
      es: 'Panel inferior: sube desde abajo del contenido (una tabla, una serie larga, un perfil). Abierto, plegado o cerrado.',
      en: 'Bottom panel: it rises from the bottom of the content (a table, a long series, a profile). Open, collapsed or closed.',
    },
    propsSchema: BOTTOM_PANEL_SCHEMA,
    events: [
      {
        name: 'update:open',
        payload: 'boolean',
        description: {
          es: 'Botón de cerrar o Escape con el foco dentro (v-model:open).',
          en: 'Close button or Escape with the focus inside (v-model:open).',
        },
      },
      {
        name: 'update:collapsed',
        payload: 'boolean',
        description: {
          es: 'Botón de plegar o desplegar (v-model:collapsed).',
          en: 'Collapse or expand button (v-model:collapsed).',
        },
      },
      {
        name: 'update:height',
        payload: 'number | undefined',
        description: {
          es: 'Se arrastró el asa (o undefined al volver a la altura por defecto): para v-model:height.',
          en: 'The handle was dragged (or undefined when going back to the default height): for v-model:height.',
        },
      },
    ],
    map: (values) => ({
      ...values,
      height: values.height || undefined,
      maxHeight: toMaxHeight(values.maxHeight),
    }),
    toSnippet: formsToSnippet('GBAppBottomPanel', BOTTOM_PANEL_SCHEMA, {
      slot: () => '<TablaEstaciones />',
    }),
    notes: {
      es: 'En GBAppShell va con las props bottom* y los slots bottom y bottom-header.',
      en: 'In GBAppShell it comes with the bottom* props and the bottom and bottom-header slots.',
    },
    bindings: (values, log) => ({
      'onUpdate:open': (open) => {
        values.open = open
        log('update:open', open)
      },
      'onUpdate:collapsed': (collapsed) => {
        values.collapsed = collapsed
        log('update:collapsed', collapsed)
      },
      'onUpdate:height': (height) => {
        values.height = height ?? 0
        log('update:height', height)
      },
    }),
  }),
  pieceEntry({
    id: 'gb-app-bottom-sheet',
    name: 'GBAppBottomSheet',
    piece: 'sheet',
    description: {
      es: 'Panel móvil que sube desde abajo, con un asa para ampliarlo a toda la altura.',
      en: 'Mobile panel that rises from the bottom, with a handle to expand it to full height.',
    },
    propsSchema: SHEET_SCHEMA,
    events: [
      {
        name: 'update:expanded',
        payload: 'boolean',
        description: {
          es: 'Asa pulsada (v-model:expanded).',
          en: 'Handle pressed (v-model:expanded).',
        },
      },
    ],
    toSnippet: formsToSnippet('GBAppBottomSheet', SHEET_SCHEMA, { slot: () => '<PanelCapas />' }),
    bindings: logBindings(['update:expanded'], { 'update:expanded': 'expanded' }),
  }),
  pieceEntry({
    id: 'gb-app-mobile-menu',
    name: 'GBAppMobileMenu',
    piece: 'mobile-menu',
    description: {
      es: 'Menú de secciones del móvil: sube encima de la barra, con un fondo que lo cierra al tocar fuera.',
      en: 'Mobile section menu: it rises above the bar, with a backdrop that closes it when tapping outside.',
    },
    propsSchema: MOBILE_MENU_SCHEMA,
    events: [
      {
        name: 'update:open',
        payload: 'boolean',
        description: { es: 'Se cerró tocando fuera.', en: 'Closed by tapping outside.' },
      },
      {
        name: 'select',
        payload: 'string',
        description: { es: 'Sección elegida.', en: 'Chosen section.' },
      },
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
    description: {
      es: 'Cabecera de un panel de sección: título y botón de cerrar con flecha.',
      en: 'Header of a section panel: title and a close button with an arrow.',
    },
    propsSchema: PANEL_HEADER_SCHEMA,
    events: [
      { name: 'close', description: { es: 'Botón de cerrar.', en: 'Close button.' } },
      {
        name: 'update:width',
        payload: 'number | undefined',
        description: {
          es: 'Se arrastró el asa (o undefined al ocuparlo todo): para v-model:width.',
          en: 'The handle was dragged (or undefined when filling everything): for v-model:width.',
        },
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
    description: {
      es: 'Iconos de cualquier librería. Todas las props de icono (secciones, botones, menús, sugerencias...) aceptan lo mismo: un trazado de @mdi/js, un componente (Lucide, Font Awesome...) o un nombre que traduce provideIcons (Iconify, una fuente de iconos o un mapa propio). Abajo, la misma barra con cada origen.',
      en: 'Icons from any library. Every icon prop (sections, buttons, menus, suggestions...) accepts the same: an @mdi/js path, a component (Lucide, Font Awesome...) or a name that provideIcons translates (Iconify, an icon font or a custom map). Below, the same bar with each source.',
    },
    propsSchema: ICON_SCHEMA,
    events: [],
    types: [ICON_VALUE_DOC, RESOLVED_ICON_DOC],
    examples: iconResolverExamples,
    // Aparte: importa @mdi/js, que entero (lo usa el resolvedor del playground) pesa ~3 MB.
    component: defineAsyncComponent(() => import('./components/IconsDemo.vue')),
    toProps: withoutEmpty,
    toSnippet: formsToSnippet('GBIcon', ICON_SCHEMA),
    notes: {
      es: "El playground registra provideIcons con: 'mdi:…' → @mdi/js, 'mdi-…' → @mdi/font y cualquier otro 'prefijo:nombre' → Iconify (tabler incluido sin conexión). Escribe otro nombre en icon para probarlo.",
      en: "The playground registers provideIcons with: 'mdi:…' → @mdi/js, 'mdi-…' → @mdi/font and any other 'prefix:name' → Iconify (tabler bundled for offline use). Type another name in icon to try it.",
    },
  },
]
