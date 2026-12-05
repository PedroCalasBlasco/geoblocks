import { computed, onScopeDispose, reactive, ref, watch, type ComputedRef, type Ref } from 'vue'
import { useLocale } from '@/core/composables/useLocale'
import type { Geocoder } from '@/map/types/geocoding'
import type { LatLng, MapAdapter, MapPointerEvent, ScreenPoint } from '@/map/types/map'
import type { PointAddress, PointPopupContent } from '@/map/types/pointPopup'

/** Distancia máxima, en píxeles, entre el cursor y el centro del punto para "estar encima". */
const HIT_RADIUS_PX = 14
/** Decimales de la clave de la caché de direcciones: 4 ≈ 11 m, la misma dirección. */
const ADDRESS_KEY_DECIMALS = 4
/** Por encima de esta altura (px desde arriba) el popup no cabe sobre el punto y sale debajo. */
const FLIP_BELOW_PX = 140

/** Qué necesita {@link usePointPopup}. */
export interface PointPopupOptions {
  adapter: MapAdapter
  /** El punto pintado, o `null` si no hay. */
  point: () => LatLng | null
  /** Qué enseña el popup. */
  content: () => PointPopupContent
  /** Geocodificador para la dirección (el de `useGeocoder`). */
  geocoder: () => Geocoder
  /** Raíz del widget: el popup se coloca dentro de ella. */
  root: Ref<HTMLElement | null>
  /**
   * Si el popup pide la dirección por su cuenta. Con `false`, solo enseña la
   * que le pase el widget con `rememberAddress` (el widget ya la busca).
   * @default true
   */
  lookupAddress?: boolean
}

/** Dónde se pinta el popup, relativo a la raíz del widget. */
export interface PointPopupPlacement {
  x: number
  y: number
  /** Encima del punto o, si no cabe, debajo. */
  side: 'above' | 'below'
}

/** Lo que devuelve {@link usePointPopup}. */
export interface PointPopup {
  /** Si el popup está abierto. */
  isOpen: ComputedRef<boolean>
  /** Dónde pintarlo mientras está abierto. */
  placement: Ref<PointPopupPlacement | null>
  /** Si el popup enseña las coordenadas. */
  hasCoordinates: ComputedRef<boolean>
  /** Si el popup enseña la dirección. */
  hasAddress: ComputedRef<boolean>
  /** La dirección del punto actual. */
  address: ComputedRef<PointAddress>
  /** Pide la dirección del punto actual (para anunciarla al llegar). Usa la caché. */
  loadAddress(): Promise<void>
  /**
   * Guarda una dirección que el widget ya tiene (`null`: no la hay), para
   * que el popup no la vuelva a pedir.
   */
  rememberAddress(point: LatLng, label: string | null): void
}

/**
 * Popup del punto de un widget: se abre al pasar el ratón por encima del
 * punto o al tocarlo (en táctil no hay hover), y se cierra al salir o al
 * tocar fuera. La dirección se pide solo cuando hace falta (al abrir o con
 * `loadAddress`), se guarda en caché por posición y cancela la petición
 * anterior: con un punto que se mueve no se pide una por segundo.
 *
 * Habla con el mapa por el `MapAdapter` (`onPointer` y `project`): sin
 * ellos (un adaptador propio que no los tenga), no hay popup.
 *
 * @param options - Adaptador, punto, contenido, geocodificador y raíz del widget.
 * @returns El estado del popup y cómo pedir la dirección.
 */
export function usePointPopup(options: PointPopupOptions): PointPopup {
  const { adapter } = options
  const { intlLocale } = useLocale()

  const isHovering = ref(false)
  /** Abierto con un toque o un clic: no se cierra al mover el cursor. */
  const isPinned = ref(false)
  const placement = ref<PointPopupPlacement | null>(null)
  /** Direcciones ya buscadas por clave de posición (`null`: no la hay). */
  const addresses = reactive(new Map<string, string | null>())
  const pendingKey = ref<string | null>(null)
  let controller: AbortController | null = null

  const hasCoordinates = computed(() => ['coordinates', 'both'].includes(options.content()))
  const hasAddress = computed(() => ['address', 'both'].includes(options.content()))
  const isEnabled = computed(() => options.content() !== 'none' && options.point() !== null)
  const isOpen = computed(() => isEnabled.value && (isHovering.value || isPinned.value))
  const pointKey = computed(() => keyOf(options.point()))
  const address = computed<PointAddress>(() => addressFor(pointKey.value))

  const stopListening = [
    adapter.onPointer?.('pointermove', handleMove),
    adapter.onPointer?.('pointerleave', () => (isHovering.value = false)),
    adapter.onPointer?.('click', handleClick),
  ]
  adapter.on('move', updatePlacement)
  adapter.on('zoom', updatePlacement)

  watch(isEnabled, (enabled) => {
    if (enabled) return
    isHovering.value = false
    isPinned.value = false
  })
  watch([isOpen, () => options.point()], ([open]) => {
    if (!open) return
    updatePlacement()
    if (hasAddress.value) void loadAddress()
  })

  onScopeDispose(() => {
    for (const stop of stopListening) stop?.()
    adapter.off('move', updatePlacement)
    adapter.off('zoom', updatePlacement)
    controller?.abort()
  })

  function handleMove(event: MapPointerEvent): void {
    isHovering.value = isEnabled.value && isOverPoint(event.latlng)
  }

  function handleClick(event: MapPointerEvent): void {
    isPinned.value = isEnabled.value && isOverPoint(event.latlng) && !isPinned.value
  }

  function isOverPoint(latlng: LatLng): boolean {
    const point = options.point()
    const target = point && adapter.project?.(point)
    const cursor = adapter.project?.(latlng)
    if (!target || !cursor) return false
    return Math.hypot(target.x - cursor.x, target.y - cursor.y) <= HIT_RADIUS_PX
  }

  function updatePlacement(): void {
    const point = options.point()
    const screen = isOpen.value && point ? adapter.project?.(point) : null
    placement.value = screen ? relativeToRoot(screen, options.root.value) : null
  }

  function addressFor(key: string | null): PointAddress {
    if (key === null) return { status: 'idle' }
    if (addresses.has(key)) {
      const label = addresses.get(key)
      return label ? { status: 'ready', label } : { status: 'missing' }
    }
    return pendingKey.value === key ? { status: 'loading' } : { status: 'idle' }
  }

  async function loadAddress(): Promise<void> {
    const point = options.point()
    const key = keyOf(point)
    if (options.lookupAddress === false) return
    if (!point || key === null || addresses.has(key) || pendingKey.value === key) return
    controller?.abort()
    const current = new AbortController()
    controller = current
    pendingKey.value = key
    const label = await reverse(point, current.signal)
    // Cancelada porque el punto se movió: no se guarda como "sin dirección".
    if (current.signal.aborted) return
    addresses.set(key, label)
    pendingKey.value = null
  }

  async function reverse(point: LatLng, signal: AbortSignal): Promise<string | null> {
    try {
      const result = await options.geocoder().reverse(point, { language: intlLocale.value, signal })
      return result?.label ?? null
    } catch {
      // Sin red, servidor caído o petición cancelada: el popup dice que no la hay.
      return null
    }
  }

  function rememberAddress(point: LatLng, label: string | null): void {
    const key = keyOf(point)
    if (key !== null) addresses.set(key, label)
  }

  return { isOpen, placement, hasCoordinates, hasAddress, address, loadAddress, rememberAddress }
}

/** Clave de la caché de direcciones: la posición redondeada (unos metros dan la misma). */
function keyOf(point: LatLng | null): string | null {
  if (!point) return null
  return `${point.lat.toFixed(ADDRESS_KEY_DECIMALS)},${point.lng.toFixed(ADDRESS_KEY_DECIMALS)}`
}

/**
 * Pasa un punto del mapa a coordenadas de la raíz del widget: el popup va
 * dentro de ella, y la raíz está colocada en una esquina del mapa.
 */
function relativeToRoot(screen: ScreenPoint, root: HTMLElement | null): PointPopupPlacement {
  const x = screen.x - (root?.offsetLeft ?? 0)
  const y = screen.y - (root?.offsetTop ?? 0)
  return { x, y, side: screen.y < FLIP_BELOW_PX ? 'below' : 'above' }
}
