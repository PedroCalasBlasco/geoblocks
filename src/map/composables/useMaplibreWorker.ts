import { computed, inject, provide, type ComputedRef, type InjectionKey } from 'vue'

const MAPLIBRE_WORKER_KEY: InjectionKey<string> = Symbol('gb-maplibre-worker')

/**
 * Indica a los `GBMap` descendientes dónde está el Web Worker de MapLibre.
 * Llámalo una vez en el `setup` del componente raíz si usas
 * `map-library="maplibre"`: es un `provide`, así que en `main.ts` no llegaría a ningún mapa.
 *
 * MapLibre procesa las capas en un worker que busca junto a su propio archivo,
 * y cuando un bundler lo empaqueta, ese archivo ya no está ahí. Solo el bundler
 * del proyecto puede generar el worker con lo que importa, así que la URL la
 * aporta el proyecto: la librería no la importa por su cuenta, porque un
 * import de worker dentro de una dependencia rompe el preempaquetado de Vite.
 *
 * @param url - URL del worker, ya preparada por el bundler del proyecto.
 *
 * @example
 * ```ts
 * // App.vue, en <script setup> (Vite): `?worker&url` empaqueta el worker con lo que importa.
 * import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
 * provideMaplibreWorker(workerUrl)
 * ```
 */
export function provideMaplibreWorker(url: string): void {
  provide(MAPLIBRE_WORKER_KEY, url)
}

/**
 * La URL del worker de MapLibre que debe usar un `GBMap`: la de su prop
 * `maplibreWorkerUrl` si la tiene (y no está vacía); si no, la de {@link provideMaplibreWorker}.
 *
 * @param explicit - Getter de la prop `maplibreWorkerUrl`.
 * @returns La URL resuelta, o `undefined` si nadie la dio (MapLibre usará la suya).
 */
export function useMaplibreWorker(
  explicit: () => string | undefined,
): ComputedRef<string | undefined> {
  const provided = inject(MAPLIBRE_WORKER_KEY, undefined)
  // Una cadena vacía (un campo de formulario sin rellenar) cuenta como "sin URL".
  return computed(() => explicit() || provided || undefined)
}

/** Ya se avisó de la falta de worker: un aviso por página, no uno por mapa. */
let hasWarnedMissingWorker = false

/**
 * Avisa una vez en consola de que un `GBMap` usa MapLibre sin URL de worker.
 * Sin ella el worker no arranca dentro de un bundler y las capas no cargan,
 * sin ningún error visible que lo explique.
 */
export function warnMissingMaplibreWorker(): void {
  if (hasWarnedMissingWorker) return
  hasWarnedMissingWorker = true
  console.warn(
    '[GBMap] map-library="maplibre" sin URL del worker de MapLibre. Con un bundler, el worker no ' +
      'arranca y las capas no cargan. Pásala con provideMaplibreWorker(url) o la prop ' +
      "maplibreWorkerUrl; con Vite: import url from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'.",
  )
}
