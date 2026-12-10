import { readonly, ref, unref } from 'vue'
import type { DeepReadonly, Ref } from 'vue'
import type * as L from 'leaflet'
import type { MapLibreMap } from 'maplibre-gl'
import { getLayerRegistry, toErrorInstance } from '@/map/layers'
import type { RenderedLayer } from '@/map/layers/types'
import type {
  FeatureSelectedEvent,
  GeoJsonFeature,
  LayerCapabilities,
  LayerConfig,
  LayerLoadedEvent,
} from '@/map/types/layers'
import type { MapLibraryOption, ScreenRect } from '@/map/types/map'
import type { AnimationClock } from '@/map/utils/animationClock'

/** Eventos que emite {@link useLayerManager}, con su payload tipado. */
export interface LayerManagerEvents {
  /** Una capa terminó de cargar (con éxito o con error: revisa `event.error`). */
  'layer-loaded': LayerLoadedEvent
  /** Fallo al cargar una capa (también se registra en `errors`). */
  'layer-error': { layerId: string; error: Error }
  /** Una capa se quitó del mapa. */
  'layer-unloaded': { layerId: string }
  /** Cambió la visibilidad de una capa ya cargada. */
  'layer-visibility-changed': { layerId: string; visible: boolean }
  /** El usuario seleccionó (click) un feature de alguna capa. */
  'feature-selected': FeatureSelectedEvent
  /**
   * El puntero entró en un elemento de alguna capa, o salió de todos (`null`).
   * Solo cuando cambia, no en cada movimiento.
   */
  'feature-hovered': FeatureSelectedEvent | null
  /** Una capa recién cargada tiene una capacidad relevante para mostrar un widget específico. */
  'capability-detected': {
    layerId: string
    capability: 'temporal' | 'editable' | 'filterable' | 'searchable'
  }
}

type LayerManagerEventName = keyof LayerManagerEvents
type LayerManagerListener<E extends LayerManagerEventName> = (
  payload: LayerManagerEvents[E],
) => void
/** Forma de almacenamiento interna: borra el tipo del payload a `unknown` para poder guardar listeners de distintos eventos en la misma colección (invocarlo con un payload concreto sigue siendo seguro). */
type AnyLayerManagerListener = (payload: unknown) => void
type BooleanCapabilityKey = Exclude<keyof LayerCapabilities, 'timeRange'>

/** Lo que devuelve {@link useLayerManager}. El estado se expone en solo lectura. */
export interface LayerManager {
  /** Capas cargadas, por id. */
  layers: DeepReadonly<Ref<Map<string, LayerConfig>>>
  /** Ids de las capas que están cargando. */
  loadingLayers: DeepReadonly<Ref<Set<string>>>
  /** Último error de carga de cada capa, por id. */
  errors: DeepReadonly<Ref<Map<string, Error>>>
  /** Carga una capa: detecta sus capacidades, la renderiza y aplica su visibilidad inicial. */
  loadLayer: (layerConfig: LayerConfig) => Promise<void>
  /** Quita una capa del mapa. */
  unloadLayer: (layerId: string) => void
  /**
   * Aplica una configuración nueva a una capa cargada sin recargarla, si su
   * renderer sabe hacerlo (`RenderedLayer.update`).
   *
   * @returns `false` si la capa no está cargada, es de otro tipo o el cambio necesita recargarla.
   */
  updateLayer: (layerConfig: LayerConfig) => boolean
  /** Quita todas las capas. */
  unloadAll: () => void
  /** Olvida el estado sin tocar el mapa (p. ej. cuando el mapa ya se ha destruido). */
  reset: () => void
  /** Alterna la visibilidad de una capa cargada. */
  toggleLayerVisibility: (layerId: string) => void
  /** Capas cargadas que tienen una capacidad. */
  getLayersWithCapability: (capability: BooleanCapabilityKey) => LayerConfig[]
  /**
   * Marca un elemento de una capa como seleccionado (y desmarca el que lo
   * estuviera, en esa u otra capa), o ninguno con `null`.
   */
  selectFeature: (selection: { layerId: string; feature: GeoJsonFeature } | null) => void
  /**
   * Señala un elemento de una capa con su estado `hover` (y quita el que lo
   * estuviera, en esa u otra capa), o ninguno con `null`. Lo mismo que hace
   * el puntero, pero desde fuera (p. ej. al pasar por una fila de una tabla).
   */
  hoverFeature: (selection: { layerId: string; feature: GeoJsonFeature } | null) => void
  /**
   * Recorta una capa a un rectángulo de la pantalla, o quita el recorte con
   * `null`. Se guarda por id y sobrevive a `reset` y a las recargas: una capa
   * que carga después (o se vuelve a cargar al recrear el mapa) sale ya recortada.
   */
  setLayerClip: (layerId: string, rect: ScreenRect | null) => void
  /**
   * Vuelve a pintar las capas con `LayerStyle`, resolviendo de nuevo sus
   * colores (p. ej. tras cambiar el tema), sin volver a pedir sus datos.
   */
  restyleLayers: () => void
  /** Se suscribe a un evento; devuelve la función para darse de baja. */
  on: <E extends LayerManagerEventName>(event: E, callback: LayerManagerListener<E>) => () => void
  /** Da de baja un listener. */
  off: <E extends LayerManagerEventName>(event: E, callback: LayerManagerListener<E>) => void
}

/** Opciones de {@link useLayerManager}. */
export interface LayerManagerOptions {
  /**
   * Convierte los colores CSS del estilo de las capas (también `var(--gb-*)`)
   * en colores que entienda el motor, con el tema del mapa. `GBMap` lo resuelve
   * con su contenedor. Sin él, los colores pasan tal cual.
   */
  resolveColor?: (color: string) => string
  /**
   * Convierte el icono de los marcadores (trazado o nombre) en un trazado SVG.
   * `GBMap` usa el resolvedor de `provideIcons`. Sin él, solo valen los trazados.
   */
  resolveIcon?: (icon: string) => string
  /**
   * Idioma de `Intl` de los números de las etiquetas. `GBMap` pasa el de
   * `provideLocale` y repinta las capas cuando cambia. Sin él, español.
   */
  locale?: () => string
  /** Reloj de las animaciones de las capas. `GBMap` pasa el suyo. Sin él, quietas. */
  clock?: AnimationClock
}

/**
 * Gestiona el ciclo de vida de capas dinámicas (GeoJSON, TopoJSON, KML, WMS,
 * WFS, Tiles, WMTS, COG, MVT) sobre un mapa de `GBMap`: carga, descarga, visibilidad y
 * detección de capacidades — apoyándose en `src/map/layers/` (`getLayerRegistry`)
 * para el renderizado real por motor.
 *
 * Es agnóstico de componentes Vue: no emite eventos de un `<template>`, expone
 * un pequeño pub/sub tipado (`on`/`off`) para que quien lo use decida qué
 * hacer con cada evento (p. ej. reenviarlo como `emit` de su propio componente).
 *
 * @param mapInstance - Normalmente `gbMapRef.value?.mapInstanceRef` (ver `GBMap.vue`).
 * @param mapLibrary - El mismo motor con el que se creó ese mapa (`GBMap`'s `mapLibrary`).
 * @param options - Cómo resolver los colores del estilo de las capas.
 *
 * @example
 * ```vue
 * <script setup lang="ts">
 * const mapRef = ref<InstanceType<typeof GBMap>>()
 * const manager = useLayerManager(
 *   computed(() => mapRef.value?.mapInstanceRef.value ?? null),
 *   'leaflet',
 * )
 * manager.on('feature-selected', (event) => console.log(event.properties))
 * await manager.loadLayer({ id: 'rios', name: 'Ríos', type: 'geojson', visible: true, options: { data: url } })
 * </script>
 * ```
 */
export function useLayerManager(
  mapInstance: Ref<L.Map | MapLibreMap | null>,
  mapLibrary: MapLibraryOption | Ref<MapLibraryOption>,
  options: LayerManagerOptions = {},
): LayerManager {
  const layers = ref(new Map<string, LayerConfig>()) as Ref<Map<string, LayerConfig>>
  const loadingLayers = ref(new Set<string>())
  const errors = ref(new Map<string, Error>())

  /** Cómo quitar/ocultar cada capa cargada. No se expone: es un detalle de implementación. */
  const rendered = new Map<
    string,
    Pick<
      RenderedLayer,
      'remove' | 'setVisible' | 'setSelected' | 'setHovered' | 'setClip' | 'restyle' | 'update'
    >
  >()
  /** Recorte de cada capa, por id (también de las que aún no han cargado). */
  const clips = new Map<string, ScreenRect>()
  /** Capa con un elemento seleccionado, para desmarcarlo al seleccionar otro. */
  let selectedLayerId: string | null = null
  /** Capa con un elemento señalado (por el puntero o con `hoverFeature`). */
  let hoveredLayerId: string | null = null

  const listeners = new Map<LayerManagerEventName, Set<AnyLayerManagerListener>>()

  function on<E extends LayerManagerEventName>(
    event: E,
    callback: LayerManagerListener<E>,
  ): () => void {
    if (!listeners.has(event)) listeners.set(event, new Set())
    listeners.get(event)?.add(callback as AnyLayerManagerListener)
    return () => off(event, callback)
  }

  function off<E extends LayerManagerEventName>(event: E, callback: LayerManagerListener<E>): void {
    listeners.get(event)?.delete(callback as AnyLayerManagerListener)
  }

  function emit<E extends LayerManagerEventName>(event: E, payload: LayerManagerEvents[E]): void {
    listeners.get(event)?.forEach((callback) => callback(payload))
  }

  function emitCapabilityEvents(layerId: string, capabilities: LayerCapabilities): void {
    if (capabilities.isTemporal) emit('capability-detected', { layerId, capability: 'temporal' })
    if (capabilities.isEditable) emit('capability-detected', { layerId, capability: 'editable' })
    if (capabilities.hasFilters) emit('capability-detected', { layerId, capability: 'filterable' })
    if (capabilities.hasSearch) emit('capability-detected', { layerId, capability: 'searchable' })
  }

  /** Carga una capa: detecta sus capacidades, la renderiza y aplica su visibilidad inicial. */
  async function loadLayer(layerConfig: LayerConfig): Promise<void> {
    const map = mapInstance.value
    if (!map) {
      const error = new Error('El mapa todavía no está inicializado: no se puede cargar la capa.')
      errors.value.set(layerConfig.id, error)
      emit('layer-error', { layerId: layerConfig.id, error })
      return
    }

    loadingLayers.value.add(layerConfig.id)
    errors.value.delete(layerConfig.id)

    try {
      const registry = getLayerRegistry(unref(mapLibrary))
      const renderer = registry[layerConfig.type]
      const capabilities = renderer.detectCapabilities(layerConfig)
      // Copia propia: no mutamos el objeto que nos pasó quien llama.
      const resolvedConfig: LayerConfig = { ...layerConfig, capabilities }

      const result = await renderer.render(map, resolvedConfig, {
        onFeatureSelected: (event) => emit('feature-selected', event),
        onFeatureHovered: (event) => handleFeatureHovered(layerConfig.id, event),
        resolveColor: options.resolveColor,
        resolveIcon: options.resolveIcon,
        locale: options.locale,
        clock: options.clock,
      })

      if (result.event.error) {
        throw result.event.error
      }

      result.setVisible(resolvedConfig.visible)
      const clip = clips.get(layerConfig.id)
      if (clip) result.setClip?.(clip)
      rendered.set(layerConfig.id, result)
      layers.value.set(layerConfig.id, resolvedConfig)

      emit('layer-loaded', result.event)
      emitCapabilityEvents(layerConfig.id, capabilities)
    } catch (error) {
      const errorInstance = toErrorInstance(error)
      errors.value.set(layerConfig.id, errorInstance)
      emit('layer-error', { layerId: layerConfig.id, error: errorInstance })
    } finally {
      loadingLayers.value.delete(layerConfig.id)
    }
  }

  /** Quita una capa del mapa y libera sus recursos. No hace nada si no está cargada. */
  function unloadLayer(layerId: string): void {
    if (selectedLayerId === layerId) selectedLayerId = null
    rendered.get(layerId)?.remove()
    rendered.delete(layerId)
    // Una capa que se va con el puntero encima no avisa de que sale.
    if (hoveredLayerId === layerId) {
      hoveredLayerId = null
      emit('feature-hovered', null)
    }
    if (layers.value.delete(layerId)) {
      emit('layer-unloaded', { layerId })
    }
  }

  function updateLayer(layerConfig: LayerConfig): boolean {
    const current = layers.value.get(layerConfig.id)
    const update = rendered.get(layerConfig.id)?.update
    if (!current || !update || current.type !== layerConfig.type) return false
    // Las capacidades no cambian sin recargar: se conservan las detectadas al cargar.
    const resolvedConfig: LayerConfig = { ...layerConfig, capabilities: current.capabilities }
    if (!update(resolvedConfig)) return false
    if (resolvedConfig.visible !== current.visible) {
      rendered.get(layerConfig.id)?.setVisible(resolvedConfig.visible)
    }
    layers.value.set(layerConfig.id, resolvedConfig)
    return true
  }

  /** Quita todas las capas cargadas, dejando el mapa intacto (llama a `remove()` de cada una). */
  function unloadAll(): void {
    for (const layerId of Array.from(layers.value.keys())) {
      unloadLayer(layerId)
    }
  }

  /**
   * Limpia el estado interno del manager (capas, cargas en curso, errores)
   * **sin** invocar `remove()` de cada capa. Pensado únicamente para cuando
   * el propio mapa va a destruirse de todas formas (p. ej. `GBMap` recreando
   * el mapa al cambiar `mapLibrary`, o al desmontarse): `map.remove()` ya
   * desmonta paneles/capas/renderers de forma atómica, y desmontar cada capa
   * a mano justo antes deja renderers SVG/Canvas de Leaflet en un estado
   * inconsistente que el propio `map.remove()` no espera (lanza al intentar
   * limpiarlos por segunda vez). Si el mapa sigue vivo, usa `unloadAll()`.
   */
  function reset(): void {
    selectedLayerId = null
    hoveredLayerId = null
    rendered.clear()
    layers.value.clear()
    loadingLayers.value.clear()
    errors.value.clear()
  }

  /** Alterna la visibilidad de una capa ya cargada (sin volver a pedirla/reconstruirla). */
  function toggleLayerVisibility(layerId: string): void {
    const layer = layers.value.get(layerId)
    if (!layer) return
    const visible = !layer.visible
    layer.visible = visible
    rendered.get(layerId)?.setVisible(visible)
    emit('layer-visibility-changed', { layerId, visible })
  }

  /** Devuelve las capas cargadas que tengan una capacidad concreta activa. */
  function getLayersWithCapability(capability: BooleanCapabilityKey): LayerConfig[] {
    return Array.from(layers.value.values()).filter((layer) =>
      Boolean(layer.capabilities?.[capability]),
    )
  }

  function selectFeature(selection: { layerId: string; feature: GeoJsonFeature } | null): void {
    if (selectedLayerId && selectedLayerId !== selection?.layerId) {
      rendered.get(selectedLayerId)?.setSelected?.(null)
    }
    selectedLayerId = selection?.layerId ?? null
    if (selection) rendered.get(selection.layerId)?.setSelected?.(selection.feature)
  }

  function hoverFeature(selection: { layerId: string; feature: GeoJsonFeature } | null): void {
    if (hoveredLayerId && hoveredLayerId !== selection?.layerId) {
      rendered.get(hoveredLayerId)?.setHovered?.(null)
    }
    hoveredLayerId = selection?.layerId ?? null
    if (selection) rendered.get(selection.layerId)?.setHovered?.(selection.feature)
  }

  /**
   * El puntero entró en un elemento de una capa o salió de ella. La salida de
   * una capa que ya no tiene el elemento señalado no cuenta: el puntero ha
   * pasado a otra que avisó antes.
   */
  function handleFeatureHovered(layerId: string, event: FeatureSelectedEvent | null): void {
    if (!event && hoveredLayerId !== layerId) return
    hoverFeature(event)
    emit('feature-hovered', event)
  }

  function setLayerClip(layerId: string, rect: ScreenRect | null): void {
    if (rect) clips.set(layerId, rect)
    else clips.delete(layerId)
    rendered.get(layerId)?.setClip?.(rect)
  }

  function restyleLayers(): void {
    rendered.forEach((layer) => layer.restyle?.())
  }

  return {
    layers: readonly(layers),
    loadingLayers: readonly(loadingLayers),
    errors: readonly(errors),
    loadLayer,
    unloadLayer,
    updateLayer,
    unloadAll,
    reset,
    toggleLayerVisibility,
    getLayersWithCapability,
    selectFeature,
    hoverFeature,
    setLayerClip,
    restyleLayers,
    on,
    off,
  }
}
