import { computed, shallowRef } from 'vue'
import { addCollection, Icon } from '@iconify/vue'
import type { IconResolver, ResolvedIcon } from '@/core/types/icon'

/*
 * Resolvedor de iconos del playground: el mismo que registraría un proyecto
 * con `provideIcons`. Con él, los iconos se pueden escribir por nombre (en el
 * editor JSON de `sections`, por ejemplo) en vez de pegar un trazado.
 *
 * Los dos juegos completos (MDI y Tabler) pesan varios MB: se cargan aparte,
 * después de la app. El resolvedor lee refs reactivas, así que GBIcon vuelve
 * a pintar el icono cuando llegan; mientras, un hueco del mismo tamaño.
 */

const mdiPaths = shallowRef<Record<string, string> | null>(null)
const tablerReady = shallowRef(false)

void import('@mdi/js').then(
  (module) => (mdiPaths.value = module as unknown as Record<string, string>),
)
// Tabler, sin conexión: Iconify no tiene que pedirlo a su API.
void import('@iconify-json/tabler').then(({ icons }) => {
  addCollection(icons)
  tablerReady.value = true
})

/** Hueco mientras carga el juego de iconos (sin aviso de "sin resolver"). */
const LOADING: ResolvedIcon = { path: '' }

/** `'map-marker'` → `'mdiMapMarker'` (el nombre del export de `@mdi/js`). */
function mdiExport(name: string): string {
  return `mdi${name
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('')}`
}

/**
 * `'mdiNumeric1Box'` → `'numeric-1-box'`: el nombre de MDI de un export de
 * `@mdi/js`. Es la inversa de `mdiExport`: `mdiExport(mdiName(x)) === x`.
 */
export function mdiName(exportName: string): string {
  return (
    exportName
      .slice('mdi'.length)
      // Cada mayúscula abre una palabra, también tras otra (`AlphaABox`); y
      // un número va aparte de la letra anterior (`Numeric1Box`).
      .replace(/([a-zA-Z0-9])(?=[A-Z])/g, '$1-')
      .replace(/([a-zA-Z])(?=[0-9])/g, '$1-')
      .toLowerCase()
  )
}

/** Nombres de todos los iconos de MDI (`'map-marker'`...), o `null` mientras cargan. */
export const mdiIconNames = computed(() => {
  const paths = mdiPaths.value
  if (!paths) return null
  return Object.keys(paths)
    .filter((key) => key.startsWith('mdi') && typeof paths[key] === 'string')
    .map(mdiName)
})

// Trazado → nombre, para reconocer los iconos que vienen como trazado de `@mdi/js`.
const mdiNamesByPath = computed(() => {
  const paths = mdiPaths.value
  if (!paths) return null
  return new Map(
    Object.entries(paths)
      .filter(([key, path]) => key.startsWith('mdi') && typeof path === 'string')
      .map(([key, path]) => [path, mdiName(key)]),
  )
})

/**
 * Nombre de MDI de un trazado de `@mdi/js` (`mdiWaves` → `'waves'`).
 *
 * @returns `undefined` si no es un icono de MDI o aún no han cargado.
 */
export function mdiNameOfPath(path: string): string | undefined {
  return mdiNamesByPath.value?.get(path)
}

/**
 * - `'mdi:map-marker'`: trazado de `@mdi/js` (sin conexión).
 * - `'mdi-map-marker'`: clase de la fuente `@mdi/font` (su CSS se importa en `main.ts`).
 * - `'tabler:map'`: componente `Icon` de Iconify, con la colección incluida.
 * - Cualquier otro `'prefijo:nombre'` (`'lucide:map'`...): `Icon` de Iconify, que
 *   lo descarga de su API.
 */
export const playgroundIcons: IconResolver = (name) => {
  if (name.startsWith('mdi:')) {
    if (!mdiPaths.value) return LOADING
    const path = mdiPaths.value[mdiExport(name.slice('mdi:'.length))]
    return path ? { path } : undefined
  }
  if (name.startsWith('mdi-')) return { class: `mdi ${name}` }
  if (name.startsWith('tabler:') && !tablerReady.value) return LOADING
  if (name.includes(':')) return { component: Icon, props: { icon: name } }
  return undefined
}
