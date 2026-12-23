import type { AppSection } from '@/layout/types/AppShellProps'
import type { PropField } from '../propTypes'

/**
 * Secciones de ejemplo de `GBAppShell` (las de un visor SAIH). Los iconos van
 * por nombre: los traduce el `provideIcons` del playground (`utils/icons.ts`),
 * `mdi:` con `@mdi/js` y `tabler:` con Iconify. Son JSON puro para que se
 * puedan editar en el playground.
 */
export const DEMO_SECTIONS: AppSection[] = [
  { id: 'capas', label: 'Capas', icon: 'mdi:layers' },
  { id: 'avisos', label: 'Avisos', icon: 'mdi:alert', badge: 3, tooltip: 'Avisos activos' },
  { id: 'informes', label: 'Informes', icon: 'mdi:file-document' },
  {
    id: 'simulaciones',
    label: 'Simulaciones',
    icon: 'tabler:chart-dots',
    disabled: true,
    disabledReason: 'Solo para administradores',
  },
  { id: 'mapasbase', label: 'Mapas base', icon: 'mdi:map', position: 'bottom' },
  { id: 'ajustes', label: 'Ajustes', icon: 'mdi:tune', position: 'bottom' },
]

/** Campo JSON de `sections` (el array lo decide cada proyecto: cuántas, cuáles y dónde). */
export const SECTIONS_FIELD: PropField = {
  key: 'sections',
  label: { es: 'Secciones (JSON)', en: 'Sections (JSON)' },
  type: 'json',
  default: DEMO_SECTIONS,
  docType: 'AppSection[]',
  snippetVar: 'secciones',
  description: {
    es: "Edítalas: añade o quita, position 'top' | 'bottom', badge, disabled... Iconos: trazado o nombre ('mdi:…', 'tabler:…').",
    en: "Edit them: add or remove, position 'top' | 'bottom', badge, disabled... Icons: a path or a name ('mdi:…', 'tabler:…').",
  },
}

/** Ids de las secciones visibles que haya en el editor, para elegir la abierta. */
export function sectionOptions(values: Record<string, unknown>): string[] {
  const sections = Array.isArray(values.sections) ? (values.sections as AppSection[]) : []
  return [
    '',
    ...sections
      .filter((section) => section && typeof section.id === 'string' && !section.hidden)
      .map((section) => section.id),
  ]
}

type Values = Record<string, unknown>

/**
 * El formulario usa `''` para "ninguna sección" (el shell espera `null`) y
 * `0` para "sin ancho de detalle" (`undefined`: ocupa todo).
 */
export function appShellToProps(values: Values): Values {
  return {
    ...values,
    activeSection: values.activeSection || null,
    detailWidth: values.detailWidth || undefined,
    bottomHeight: values.bottomHeight || undefined,
    bottomMaxHeight: toMaxHeight(values.bottomMaxHeight),
  }
}

/** `'70%'` se queda como está; un número escrito en el campo de texto pasa a px. */
export function toMaxHeight(value: unknown): string | number {
  const text = String(value ?? '').trim()
  return /^\d+(\.\d+)?$/.test(text) ? Number(text) : text || '70%'
}

export function appShellToSnippet(values: Values): string {
  const attributes = [
    ':sections="secciones"',
    'v-model:active-section="seccion"',
    'v-model:detail-open="detalle"',
  ]
  if (values.breakpoint !== 960) attributes.push(`:breakpoint="${values.breakpoint}"`)
  if (values.railWidth !== 56) attributes.push(`:rail-width="${values.railWidth}"`)
  if (values.drawerWidth !== 320) attributes.push(`:drawer-width="${values.drawerWidth}"`)
  if (values.drawerMode === 'overlay') attributes.push('drawer-mode="overlay"')
  if (values.switchDelay !== 280) attributes.push(`:switch-delay="${values.switchDelay}"`)
  if (values.detailCloseButton === false) attributes.push(':detail-close-button="false"')
  if (values.detailResizable || values.detailWidth)
    attributes.push('v-model:detail-width="anchoDetalle"')
  if (values.detailResizable) attributes.push('detail-resizable')
  if (values.detailMinWidth !== 320) attributes.push(`:detail-min-width="${values.detailMinWidth}"`)
  attributes.push(...bottomAttributes(values))
  if (values.theme) attributes.push(`theme="${values.theme}"`)
  return [
    '<GBAppShell',
    ...attributes.map((attribute) => `  ${attribute}`),
    '>',
    '  <template #brand><img src="/logo.svg" alt="Mi visor" /></template>',
    '  <template #search><MiBuscador /></template>',
    '  <template #actions><MiMenuUsuario /></template>',
    '',
    '  <template #section="{ section, close, mobile }">',
    `    <GBAppPanelHeader :title="section.label" :direction="mobile ? 'down' : 'left'" @close="close" />`,
    `    <PanelCapas v-if="section.id === 'capas'" />`,
    '  </template>',
    '',
    '  <template #detail><!-- ficha de la estación, gráficas... --></template>',
    '  <template #bottom><TablaEstaciones /></template>',
    '',
    '  <GBMap :layers="capas" @map-click="detalle = true" />',
    '</GBAppShell>',
  ].join('\n')
}

/** Atributos del panel inferior que se apartan de los valores por defecto. */
function bottomAttributes(values: Values): string[] {
  const attributes = ['v-model:bottom-open="tabla"']
  if (values.bottomCollapsed) attributes.push('v-model:bottom-collapsed="tablaPlegada"')
  if (values.bottomResizable || values.bottomHeight)
    attributes.push('v-model:bottom-height="alturaTabla"')
  if (values.bottomResizable) attributes.push('bottom-resizable')
  if (values.bottomMinHeight !== 120)
    attributes.push(`:bottom-min-height="${values.bottomMinHeight}"`)
  const maxHeight = toMaxHeight(values.bottomMaxHeight)
  if (typeof maxHeight === 'number') attributes.push(`:bottom-max-height="${maxHeight}"`)
  else if (maxHeight !== '70%') attributes.push(`bottom-max-height="${maxHeight}"`)
  if (values.bottomMode === 'overlay') attributes.push('bottom-mode="overlay"')
  if (values.bottomSpan === 'full') attributes.push('bottom-span="full"')
  if (values.bottomLabel) attributes.push(`bottom-label="${values.bottomLabel}"`)
  if (values.bottomCloseButton === false) attributes.push(':bottom-close-button="false"')
  if (values.bottomCollapsible === false) attributes.push(':bottom-collapsible="false"')
  return attributes
}
