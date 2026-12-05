import { onBeforeUnmount, readonly, ref, type Ref } from 'vue'
import type { LatLng } from '@/map/types/map'
import { formatCoordinates } from '@/map/utils/coordinates'

/** Cómo fue la última copia: el texto del botón y el anuncio dependen de ello. */
export type CopyState = 'idle' | 'copied' | 'failed'

/** Lo que devuelve {@link useCopyCoordinates}. */
export interface CoordinatesCopier {
  /** `'copied'` o `'failed'` durante unos segundos tras copiar; si no, `'idle'`. */
  state: Readonly<Ref<CopyState>>
  /** Copia el punto al portapapeles como `lat, lng` en decimales con signo. */
  copy(point: LatLng): Promise<void>
  /** Vuelve a `'idle'` (p. ej. al cambiar de punto). */
  reset(): void
}

/** Lo que dura el «Coordenadas copiadas» del botón. */
const FEEDBACK_MS = 2000
/** Decimales al copiar: 6 ≈ 10 cm, más que de sobra. */
const COPY_DECIMALS = 6
/** Locale de lo copiado: punto decimal y signo, lo que entiende cualquier herramienta. */
const COPY_LOCALE = 'en-US'

/**
 * Copiar coordenadas al portapapeles, compartido por los widgets que
 * enseñan un punto. Lo copiado no depende del idioma (`40.416800, -3.703800`)
 * para que se pueda pegar en cualquier herramienta.
 *
 * @returns El estado de la última copia, cómo copiar y cómo reiniciarlo.
 */
export function useCopyCoordinates(): CoordinatesCopier {
  const state = ref<CopyState>('idle')
  let timer: ReturnType<typeof setTimeout> | undefined

  onBeforeUnmount(reset)

  async function copy(point: LatLng): Promise<void> {
    const { lat, lng } = formatCoordinates(point, {
      format: 'signed',
      precision: COPY_DECIMALS,
      locale: COPY_LOCALE,
    })
    try {
      await navigator.clipboard.writeText(`${lat}, ${lng}`)
      show('copied')
    } catch {
      // Sin permiso o sin API de portapapeles (página no segura).
      show('failed')
    }
  }

  function show(value: 'copied' | 'failed'): void {
    state.value = value
    clearTimeout(timer)
    timer = setTimeout(reset, FEEDBACK_MS)
  }

  function reset(): void {
    clearTimeout(timer)
    state.value = 'idle'
  }

  return { state: readonly(state), copy, reset }
}
