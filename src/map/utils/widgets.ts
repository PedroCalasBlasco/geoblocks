import type { FlyToOptions, MapNavigation } from '@/map/types/map'
import { readTokenColor } from '@/core/utils/readTokens'

/**
 * Utilidades comunes de los widgets que mueven el mapa o pintan sobre él
 * (`GBMapLocateButton`, `GBMapGoToCoordinates`...).
 */

/** Color de los gráficos si el tema no define `--gb-color-primary`. */
const FALLBACK_ACCENT = '#2563eb'

/**
 * Opciones de vuelo para una {@link MapNavigation}: `'goTo'` salta sin
 * animar; `'flyTo'` vuela en `duration` ms (sin ella, los motores tardan
 * 4-5 s en bajar de un zoom regional al de calle).
 *
 * @param navigation Volar o saltar.
 * @param duration Duración del vuelo, en ms.
 * @returns Las opciones para `MapAdapter.flyTo`.
 */
export function flyOptionsFor(navigation: MapNavigation, duration: number): FlyToOptions {
  return navigation === 'goTo' ? { animate: false } : { duration }
}

/**
 * Color concreto para pintar en el mapa: el motor no entiende `var()`, así
 * que, sin un `accent` propio, se resuelve el primario del tema de `element`.
 *
 * @param element Elemento del widget, para leer su tema (claro u oscuro).
 * @param accent Color propio del widget (prop `accentColor`), si lo hay.
 * @returns Un color CSS concreto.
 */
export function resolveAccentColor(element: Element | null, accent?: string): string {
  if (accent) return accent
  const fromTheme = element ? readTokenColor(element, 'color-primary') : ''
  return fromTheme || FALLBACK_ACCENT
}

/**
 * Si el foco está en un campo donde se escribe: los atajos de teclado de un
 * widget de dibujo (Intro, Esc, Retroceso) no deben pisarlo.
 *
 * @param target El destino del evento de teclado.
 * @returns `true` en un `input`, `textarea`, `select` o elemento editable.
 */
export function isEditable(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
}
