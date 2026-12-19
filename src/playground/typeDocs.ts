import type { TypeDoc } from './propTypes'

/*
 * Tipos auxiliares que se documentan en la sección "Tipos" de cada entrada
 * (los de las props complejas: arrays de secciones, logos, usuario...). Se
 * copian a mano del JSDoc de `src/<dominio>/types/`: si cambias un tipo, cámbialo aquí.
 */

export const ICON_VALUE_DOC: TypeDoc = {
  name: 'IconValue',
  union: true,
  description: {
    es: 'Lo que acepta cualquier prop de icono de la librería: un trazado SVG, un componente de cualquier librería o un nombre que traduce el resolvedor de provideIcons.',
    en: 'What any icon prop of the library accepts: an SVG path, a component from any library or a name that the provideIcons resolver translates.',
  },
  fields: [
    {
      key: 'string (trazado)',
      type: 'string',
      description: {
        es: "Atributo d de un <path> de 24 × 24, p. ej. mdiLayers de '@mdi/js'.",
        en: "The d attribute of a 24 × 24 <path>, e.g. mdiLayers from '@mdi/js'.",
      },
    },
    {
      key: 'string (nombre)',
      type: 'string',
      description: {
        es: "Cualquier otro texto ('mdi:layers', 'tabler:map', 'mdi-layers'): lo traduce provideIcons a un trazado, un componente o las clases de una fuente.",
        en: "Any other text ('mdi:layers', 'tabler:map', 'mdi-layers'): provideIcons translates it to a path, a component or the classes of an icon font.",
      },
    },
    {
      key: 'Component',
      type: 'Component',
      description: {
        es: 'Un componente de icono (Lucide, Font Awesome, Heroicons...): recibe width y height.',
        en: 'An icon component (Lucide, Font Awesome, Heroicons...): it receives width and height.',
      },
    },
    {
      key: '{ component, props }',
      type: 'IconComponentValue',
      description: {
        es: "Un componente con sus props, p. ej. { component: Icon, props: { icon: 'mdi:map' } } de Iconify.",
        en: "A component with its props, e.g. { component: Icon, props: { icon: 'mdi:map' } } from Iconify.",
      },
    },
  ],
}

export const APP_SECTION_DOC: TypeDoc = {
  name: 'AppSection',
  description: {
    es: 'Una sección de la aplicación: un icono en la barra lateral (y una línea del menú en móvil) que abre su panel. Las define cada proyecto: cuántas, cuáles y en qué orden.',
    en: 'A section of the application: an icon in the side bar (and a line of the mobile menu) that opens its panel. Each project defines them: how many, which ones and in what order.',
  },
  fields: [
    {
      key: 'id',
      type: 'string',
      required: true,
      description: {
        es: 'Id estable. Es el valor de v-model:active-section.',
        en: 'Stable id. It is the value of v-model:active-section.',
      },
    },
    {
      key: 'label',
      type: 'string',
      required: true,
      description: {
        es: 'Nombre accesible, tooltip y texto del menú en móvil.',
        en: 'Accessible name, tooltip and mobile menu text.',
      },
    },
    {
      key: 'icon',
      type: 'IconValue',
      required: true,
      description: {
        es: 'Trazado, componente o nombre (ver IconValue).',
        en: 'Path, component or name (see IconValue).',
      },
    },
    {
      key: 'position',
      type: "'top' | 'bottom'",
      default: "'top'",
      description: {
        es: 'Grupo de la barra: arriba o abajo del todo. En el menú móvil, las de abajo van al final.',
        en: 'Group in the bar: at the very top or bottom. In the mobile menu, the bottom ones go last.',
      },
    },
    {
      key: 'hidden',
      type: 'boolean',
      default: 'false',
      description: {
        es: 'Oculta la sección (p. ej. según el rol).',
        en: 'Hides the section (e.g. depending on the role).',
      },
    },
    {
      key: 'badge',
      type: 'number | string',
      description: {
        es: 'Contador sobre el icono (p. ej. avisos activos). 0 o vacío no se muestra.',
        en: 'Badge over the icon (e.g. active alerts). 0 or empty is not shown.',
      },
    },
    {
      key: 'disabled',
      type: 'boolean',
      default: 'false',
      description: {
        es: 'Se ve pero no se puede abrir (sigue enfocable, con aria-disabled).',
        en: 'Visible but cannot be opened (still focusable, with aria-disabled).',
      },
    },
    {
      key: 'disabledReason',
      type: 'string',
      description: {
        es: 'Por qué está deshabilitada: va al tooltip y al nombre accesible.',
        en: 'Why it is disabled: it goes to the tooltip and the accessible name.',
      },
    },
    {
      key: 'tooltip',
      type: 'string',
      default: 'label',
      description: { es: 'Tooltip propio.', en: 'Custom tooltip.' },
    },
  ],
}

export const APP_LOGO_DOC: TypeDoc = {
  name: 'AppLogo',
  description: { es: 'Un logo de la barra.', en: 'A logo in the bar.' },
  fields: [
    {
      key: 'src',
      type: 'string',
      required: true,
      description: { es: 'URL de la imagen.', en: 'Image URL.' },
    },
    {
      key: 'alt',
      type: 'string',
      required: true,
      description: {
        es: "Texto alternativo; '' si es decorativo.",
        en: "Alternative text; '' if decorative.",
      },
    },
    {
      key: 'href',
      type: 'string',
      description: {
        es: 'Enlace al pulsarlo (p. ej. la portada).',
        en: 'Link when clicked (e.g. the home page).',
      },
    },
    {
      key: 'height',
      type: 'number',
      default: '40',
      description: {
        es: 'Alto en px; el ancho sigue la proporción.',
        en: 'Height in px; the width keeps the aspect ratio.',
      },
    },
    {
      key: 'mobileHeight',
      type: 'number',
      default: '32',
      description: { es: 'Alto en móvil.', en: 'Height on mobile.' },
    },
    {
      key: 'hideOnMobile',
      type: 'boolean',
      default: 'false',
      description: { es: 'Se oculta en móvil.', en: 'Hidden on mobile.' },
    },
  ],
}

export const APP_USER_DOC: TypeDoc = {
  name: 'AppUser',
  description: { es: 'Usuario de la sesión.', en: "The session's user." },
  fields: [
    { key: 'name', type: 'string', description: { es: 'Nombre completo.', en: 'Full name.' } },
    { key: 'email', type: 'string', description: { es: 'Correo.', en: 'Email.' } },
    {
      key: 'avatar',
      type: 'string',
      description: {
        es: 'URL de la foto. Sin ella, las iniciales.',
        en: 'Photo URL. Without it, the initials.',
      },
    },
  ],
}

export const APP_LANGUAGE_DOC: TypeDoc = {
  name: 'AppLanguage',
  description: {
    es: 'Idioma que ofrece el menú de usuario.',
    en: 'A language offered by the user menu.',
  },
  fields: [
    {
      key: 'code',
      type: 'string',
      required: true,
      description: {
        es: "Código de provideLocale ('es', 'en', 'ca'...).",
        en: "provideLocale code ('es', 'en', 'ca'...).",
      },
    },
    {
      key: 'label',
      type: 'string',
      required: true,
      description: {
        es: 'Nombre en su propio idioma ("Català").',
        en: 'Name in its own language ("Català").',
      },
    },
  ],
}

export const RESOLVED_ICON_DOC: TypeDoc = {
  name: 'ResolvedIcon',
  description: {
    es: 'Lo que devuelve el resolvedor de provideIcons para un nombre (o undefined si no lo conoce: se pinta un hueco y avisa una vez en consola).',
    en: 'What the provideIcons resolver returns for a name (or undefined if it does not know it: an empty slot is drawn and a console warning is shown once).',
  },
  union: true,
  fields: [
    {
      key: '{ path }',
      type: '{ path: string }',
      description: { es: 'Un trazado SVG de 24 × 24.', en: 'A 24 × 24 SVG path.' },
    },
    {
      key: '{ component, props? }',
      type: '{ component: Component; props?: object }',
      description: {
        es: 'Un componente, p. ej. { component: Icon, props: { icon: name } } de Iconify.',
        en: 'A component, e.g. { component: Icon, props: { icon: name } } from Iconify.',
      },
    },
    {
      key: '{ class }',
      type: '{ class: string }',
      description: {
        es: "Clases de una fuente de iconos, p. ej. { class: 'mdi mdi-layers' } de @mdi/font.",
        en: "Classes of an icon font, e.g. { class: 'mdi mdi-layers' } from @mdi/font.",
      },
    },
  ],
}

export const TREE_NODE_DOC: TypeDoc = {
  name: 'TreeNode',
  description: {
    es: 'Un nodo de GBTreeList: una hoja (lo que se selecciona: una capa, una estación...) o un grupo, si tiene children.',
    en: 'A GBTreeList node: a leaf (what gets selected: a layer, a station...) or a group, if it has children.',
  },
  fields: [
    {
      key: 'id',
      type: 'string',
      required: true,
      description: {
        es: 'Único en todo el árbol. En las hojas, es lo que va en v-model.',
        en: 'Unique across the whole tree. For leaves, it is what goes in v-model.',
      },
    },
    {
      key: 'label',
      type: 'string',
      required: true,
      description: {
        es: 'Texto de la fila y su nombre accesible.',
        en: 'Row text and its accessible name.',
      },
    },
    {
      key: 'description',
      type: 'string',
      description: { es: 'Segunda línea, más pequeña.', en: 'Second, smaller line.' },
    },
    {
      key: 'icon',
      type: 'IconValue',
      description: { es: 'Icono delante del texto.', en: 'Icon before the text.' },
    },
    {
      key: 'swatch',
      type: 'string',
      description: {
        es: 'Muestra de color (CSS), como en una leyenda.',
        en: 'Color swatch (CSS), as in a legend.',
      },
    },
    {
      key: 'children',
      type: 'TreeNode[]',
      description: {
        es: 'Lo convierte en grupo. [] = grupo vacío.',
        en: 'Makes it a group. [] = empty group.',
      },
    },
    {
      key: 'emptyText',
      type: 'string',
      description: {
        es: 'Texto de un grupo vacío al desplegarlo.',
        en: 'Text of an empty group when expanded.',
      },
    },
    {
      key: 'defaultExpanded',
      type: 'boolean',
      default: 'false',
      description: {
        es: 'Desplegado al montar (si expanded no se controla).',
        en: 'Expanded on mount (if expanded is not controlled).',
      },
    },
    {
      key: 'disabled',
      type: 'boolean',
      default: 'false',
      description: {
        es: 'Se ve y se enfoca, pero no se selecciona.',
        en: 'Visible and focusable, but not selectable.',
      },
    },
    {
      key: 'disabledReason',
      type: 'string',
      description: {
        es: 'Motivo: tooltip, segunda línea y se anuncia.',
        en: 'Reason: tooltip, second line, and it is announced.',
      },
    },
    {
      key: 'badge',
      type: 'number | string',
      description: {
        es: 'Contador al final de la fila. 0 o vacío no se muestra.',
        en: 'Badge at the end of the row. 0 or empty is not shown.',
      },
    },
    {
      key: 'loading',
      type: 'boolean',
      default: 'false',
      description: {
        es: 'Indicador de carga en lugar de la casilla; no se selecciona.',
        en: 'Loading indicator instead of the checkbox; not selectable.',
      },
    },
    {
      key: 'opacity',
      type: 'boolean',
      default: 'false',
      description: {
        es: 'Slider de opacidad bajo la hoja mientras está seleccionada.',
        en: 'Opacity slider under the leaf while it is selected.',
      },
    },
    {
      key: 'actions',
      type: 'TreeNodeAction[]',
      description: {
        es: 'Botones de la fila: emiten node-action.',
        en: 'Row buttons: they emit node-action.',
      },
    },
  ],
}

export const TREE_NODE_ACTION_DOC: TypeDoc = {
  name: 'TreeNodeAction',
  description: {
    es: 'Botón de una fila de GBTreeList (borrar, zoom a la capa, descargar...).',
    en: 'A GBTreeList row button (delete, zoom to layer, download...).',
  },
  fields: [
    {
      key: 'id',
      type: 'string',
      required: true,
      description: { es: 'Llega en node-action.', en: 'Arrives in node-action.' },
    },
    {
      key: 'label',
      type: 'string',
      required: true,
      description: { es: 'Nombre accesible y tooltip.', en: 'Accessible name and tooltip.' },
    },
    {
      key: 'icon',
      type: 'IconValue',
      required: true,
      description: { es: 'Icono del botón.', en: 'Button icon.' },
    },
    {
      key: 'danger',
      type: 'boolean',
      default: 'false',
      description: {
        es: 'Acción destructiva: color de peligro.',
        en: 'Destructive action: danger color.',
      },
    },
  ],
}

export const TREE_SELECTION_DOC: TypeDoc = {
  name: 'TreeSelection',
  description: { es: 'Modo de selección de GBTreeList.', en: 'GBTreeList selection mode.' },
  union: true,
  fields: [
    {
      key: "'multiple'",
      type: 'string',
      description: {
        es: 'Casillas. La de un grupo marca o desmarca sus hojas y queda a medias (mixed) si solo hay algunas.',
        en: "Checkboxes. A group's box checks or unchecks its leaves and is half-checked (mixed) if only some are.",
      },
    },
    {
      key: "'single'",
      type: 'string',
      description: {
        es: 'Una hoja a la vez (radios). Los grupos solo se despliegan.',
        en: 'One leaf at a time (radios). Groups only expand.',
      },
    },
    {
      key: "'none'",
      type: 'string',
      description: {
        es: 'Solo lista: las hojas emiten node-click.',
        en: 'List only: leaves emit node-click.',
      },
    },
  ],
}

export const TREE_SLOT_DOC: TypeDoc = {
  name: 'TreeNodeSlotProps',
  description: {
    es: 'Props del slot #node de GBTreeList (el texto de cada fila).',
    en: 'Props of the GBTreeList #node slot (the text of each row).',
  },
  fields: [
    {
      key: 'node',
      type: 'TreeNode',
      required: true,
      description: { es: 'El nodo.', en: 'The node.' },
    },
    {
      key: 'level',
      type: 'number',
      required: true,
      description: { es: 'Profundidad, desde 1.', en: 'Depth, from 1.' },
    },
    {
      key: 'state',
      type: "'checked' | 'unchecked' | 'mixed'",
      required: true,
      description: { es: 'Estado de su casilla.', en: 'State of its checkbox.' },
    },
    {
      key: 'expanded',
      type: 'boolean',
      required: true,
      description: { es: 'Si es un grupo desplegado.', en: 'Whether it is an expanded group.' },
    },
  ],
}

export const HYDRO_VARIABLE_DOC: TypeDoc = {
  name: 'HydroVariable',
  description:
    'Una variable del hidrograma (discharge, inflow, outflow, volume, level o precipitation): sus series observadas y sus previsiones, cada una con su nombre y su estilo.',
  fields: [
    {
      key: 'observed',
      type: 'HydroObserved[]',
      description:
        'Series observadas (una o varias, p. ej. SAIH y aforos manuales), cada una con su id, nombre, valores y estilo.',
    },
    {
      key: 'forecasts',
      type: 'HydroForecast[]',
      description: 'Previsiones: discontinuas por defecto, con bandas de percentiles.',
    },
    {
      key: 'unit',
      type: 'string',
      default: "'m³/s', 'hm³', 'm', 'mm'",
      description:
        "Unidad del eje ('msnm' para cotas; 'mm/h' para intensidad de lluvia). Entrada y salida usan la del caudal.",
    },
    { key: 'label', type: 'string', description: 'Título del eje y nombre de la variable.' },
  ],
}

export const HYDRO_OBSERVED_DOC: TypeDoc = {
  name: 'HydroObserved',
  description:
    'Una serie observada de una variable. Su serie es <variable>-observed-<id> (para seriesOverrides).',
  fields: [
    {
      key: 'id',
      type: 'string',
      required: true,
      description: "Id estable dentro de la variable (p. ej. 'saih').",
    },
    {
      key: 'name',
      type: 'string',
      required: true,
      description: 'Nombre en la leyenda, el tooltip, la tabla y el CSV.',
    },
    {
      key: 'values',
      type: 'HydroPoint[]',
      required: true,
      description: 'Puntos [instante, valor]; null deja un hueco.',
    },
    {
      key: 'style',
      type: 'HydroLineStyle',
      default: "{ width: 2, type: 'solid' }",
      description:
        'Color, grosor y trazo. El 1.º observado lleva el color de la variable; los siguientes, otros de la paleta (mejor darles color). En la lluvia, solo el color.',
    },
  ],
}

export const HYDRO_FORECAST_DOC: TypeDoc = {
  name: 'HydroForecast',
  description:
    'Una fuente de previsión (Harmonie, EPS...). El mismo id en varias variables es la misma fuente (selector de previsiones).',
  fields: [
    { key: 'id', type: 'string', required: true, description: 'Id estable de la fuente.' },
    {
      key: 'name',
      type: 'string',
      required: true,
      description: 'Nombre visible. Fuera del caudal, "Variable · Fuente".',
    },
    {
      key: 'style',
      type: 'HydroLineStyle',
      default: "{ width: 2, type: 'dashed' }",
      description:
        'Color, grosor y trazo de su línea; el color también tiñe sus bandas y sus barras de lluvia. Color por defecto: en caudal y lluvia, por fuente; en el resto, el de la variable.',
    },
    { key: 'values', type: 'HydroPoint[]', description: 'Serie determinista o mediana (p50).' },
    {
      key: 'percentiles',
      type: '{ p10?, p25?, p75?, p90?: HydroPoint[] }',
      description:
        'Datos de las bandas de incertidumbre: p10 y p90 forman la banda p10–p90; p25 y p75, la p25–p75. Cada par en los mismos instantes. Cuáles se dibujan lo decide la prop bands (o su botón de la barra).',
    },
    {
      key: 'bandStyle',
      type: "Partial<Record<'p10-p90' | 'p25-p75', HydroBandStyle>>",
      description:
        'Aspecto de cada banda: color, opacidad, nombre y si sale en la leyenda. Por defecto, el color de la previsión, opacidad 0,15 / 0,3 y en la leyenda.',
    },
  ],
}

export const HYDRO_THRESHOLD_DOC: TypeDoc = {
  name: 'HydroThreshold',
  description: 'Umbral de aviso: una línea horizontal en el eje de su variable.',
  fields: [
    { key: 'value', type: 'number', required: true, description: 'Valor, en la unidad de su eje.' },
    {
      key: 'level',
      type: "'normal' | 'amarillo' | 'naranja' | 'rojo' | string",
      required: true,
      description: 'Nivel de aviso: da el color.',
    },
    { key: 'label', type: 'string', default: "'Umbral <nivel>'", description: 'Etiqueta.' },
    {
      key: 'variable',
      type: "'discharge' | 'volume' | 'level'",
      default: "'discharge'",
      description: 'Eje del umbral. Si esa variable no está, va al eje principal.',
    },
  ],
}

export const HYDROGRAPH_TOOLBAR_DOC: TypeDoc = {
  name: 'HydrographToolbarConfig',
  description: 'La barra de GBChart (png, svg, csv, items...) más tres acciones propias.',
  fields: [
    {
      key: 'forecastSelector',
      type: 'boolean',
      default: 'true',
      description: 'Selector de previsiones visibles (todas las variables).',
    },
    {
      key: 'bandsToggle',
      type: 'boolean',
      default: 'true',
      description: 'Muestra u oculta los percentiles.',
    },
    {
      key: 'focusThreshold',
      type: 'boolean',
      default: 'true',
      description: 'Enfoca los umbrales uno a uno.',
    },
  ],
}

export const HYDRO_LINE_STYLE_DOC: TypeDoc = {
  name: 'HydroLineStyle',
  description:
    'Estilo de una serie del hidrograma: el style de cada observado y el de cada previsión.',
  fields: [
    {
      key: 'color',
      type: 'string',
      description:
        "Color CSS, o 'var(--gb-data-cat-N)' para un color del tema que respete claro y oscuro.",
    },
    {
      key: 'width',
      type: 'number',
      default: '2',
      description: 'Grosor de la línea en px (no se usa en las barras de lluvia).',
    },
    {
      key: 'type',
      type: "'solid' | 'dashed' | 'dotted' | 'dashdot'",
      default: "'solid' / 'dashed'",
      description:
        'Trazo: continua, discontinua, puntos o punto y raya. Por defecto, continua en el observado y discontinua en las previsiones.',
    },
  ],
}

export const HYDRO_BAND_STYLE_DOC: TypeDoc = {
  name: 'HydroBandStyle',
  description:
    "Aspecto de una banda de percentiles, en bandStyle de la previsión: { 'p10-p90': {...}, 'p25-p75': {...} }.",
  fields: [
    {
      key: 'color',
      type: 'string',
      default: 'el de la previsión',
      description: 'Color del relleno.',
    },
    {
      key: 'opacity',
      type: 'number',
      default: '0.15 / 0.3',
      description: 'Opacidad del relleno (0–1): 0,15 en p10–p90 y 0,3 en p25–p75.',
    },
    {
      key: 'name',
      type: 'string',
      default: "'<previsión> p10–p90'",
      description: 'Nombre en la leyenda, el tooltip, la tabla y el CSV.',
    },
    { key: 'legend', type: 'boolean', default: 'true', description: 'Aparece en la leyenda.' },
  ],
}

export const PRECIPITATION_SERIES_DOC: TypeDoc = {
  name: 'PrecipitationSeries',
  description:
    'Una serie de precipitación: observada (telemetría, P. areal...) o prevista (WRF, ECMWF...).',
  fields: [
    {
      key: 'id',
      type: 'string',
      required: true,
      description: "Id estable: sus series son 'precipitation-<id>' y 'cumulative-<id>'.",
    },
    {
      key: 'name',
      type: 'string',
      required: true,
      description: 'Nombre en la leyenda, el tooltip, la tabla y el CSV.',
    },
    {
      key: 'values',
      type: 'HydroPoint[]',
      required: true,
      description: 'Puntos [instante, valor]; null deja un hueco. Se ordenan por fecha.',
    },
    {
      key: 'input',
      type: "'depth' | 'intensity'",
      default: "'depth'",
      description:
        "Cómo llegan: mm caídos en el intervalo que termina en cada instante ('depth') o mm/h ('intensity'). Se convierten a lo que muestra rate.",
    },
    {
      key: 'intervalMinutes',
      type: 'number',
      description:
        'Duración fija de cada intervalo (sin ella, la distancia al punto anterior; el primero, la mediana).',
    },
    {
      key: 'kind',
      type: "'observed' | 'forecast'",
      default: "'observed'",
      description: 'Cambia el dibujo por defecto y de qué serie continúa el acumulado.',
    },
    {
      key: 'display',
      type: "'line' | 'area' | 'bar'",
      default: "'bar'",
      description:
        'En columnas que ocupan su intervalo (cada serie con su ancho), en línea o en área.',
    },
    {
      key: 'style',
      type: 'HydroLineStyle',
      default: "{ width: 2, type: 'solid' / 'dashed' }",
      description: 'Color, grosor y trazo.',
    },
    {
      key: 'opacity',
      type: 'number',
      default: '0.85 / 0.5',
      description: 'Opacidad del relleno: observadas casi opacas y previstas semitransparentes.',
    },
    {
      key: 'gradient',
      type: 'boolean | ChartGradient',
      default: 'true en previsto',
      description: 'Relleno en degradado (solo en área).',
    },
    {
      key: 'cumulative',
      type: 'boolean | PrecipitationCumulative',
      description: 'Su acumulado en el eje derecho (mm). Sin él, no tiene.',
    },
  ],
}

export const PRECIPITATION_CUMULATIVE_DOC: TypeDoc = {
  name: 'PrecipitationCumulative',
  description:
    'Acumulado de una serie: una línea en el eje derecho (mm), en la línea "Acumulado" de la leyenda.',
  fields: [
    {
      key: 'name',
      type: 'string',
      default: "'<serie> (acumulado)'",
      description: 'Nombre en el tooltip, la tabla y el CSV.',
    },
    {
      key: 'style',
      type: 'HydroLineStyle',
      default: 'color de su serie, 3 px',
      description: 'Continuo en observado y discontinuo en previsto, por defecto.',
    },
    {
      key: 'from',
      type: 'Date',
      default: 'el primer punto',
      description: 'Empieza a sumar en este instante.',
    },
    {
      key: 'continueFrom',
      type: 'string | false',
      default: 'en previsto, el primer observado con acumulado',
      description:
        'Id de la serie cuyo total continúa (el total del episodio en una sola curva); false, desde 0.',
    },
  ],
}

export const PRECIPITATION_THRESHOLD_DOC: TypeDoc = {
  name: 'PrecipitationThreshold',
  description: 'Umbral de intensidad (eje izquierdo) o de acumulado (derecho).',
  fields: [
    { key: 'value', type: 'number', required: true, description: 'Valor, en la unidad de su eje.' },
    {
      key: 'level',
      type: "'normal' | 'amarillo' | 'naranja' | 'rojo' | string",
      required: true,
      description: 'Nivel de aviso: da el color.',
    },
    { key: 'label', type: 'string', default: "'Umbral <nivel>'", description: 'Etiqueta.' },
    {
      key: 'axis',
      type: "'rate' | 'cumulative'",
      default: "'rate'",
      description: 'Eje del umbral (el de acumulado, solo si hay acumulados).',
    },
  ],
}

export const CHART_GRADIENT_DOC: TypeDoc = {
  name: 'ChartGradient',
  description: 'Degradado vertical del relleno de un área (gradient), igual en los dos motores.',
  fields: [
    {
      key: 'from',
      type: 'number',
      default: 'la opacidad de la serie o 0,5',
      description: 'Opacidad junto a la línea.',
    },
    { key: 'to', type: 'number', default: '0.05', description: 'Opacidad en la base del área.' },
  ],
}

export const PRECIPITATION_TOOLBAR_DOC: TypeDoc = {
  name: 'PrecipitationToolbarConfig',
  description: 'La barra de GBChart (png, svg, csv, items...) más el botón de los acumulados.',
  fields: [
    {
      key: 'cumulativeToggle',
      type: 'boolean',
      default: 'true',
      description: 'Muestra u oculta todos los acumulados (solo si alguna serie lo tiene).',
    },
  ],
}
