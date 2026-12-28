import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowRef,
  watch,
  type ComputedRef,
  type Ref,
} from 'vue'
import { useResolvedTheme } from '@/core/composables/useTheme'
import { useLocale } from '@/core/composables/useLocale'
import { readTokens } from '@/core/utils/readTokens'
import type { ThemeTokens } from '@/core/types/theme'
import { ENGINE_PACKAGES, loadChartEngine, type ChartEngineInstance } from '@/charts/engines'
import type {
  ChartCsvOptions,
  ChartEmits,
  ChartImageFormat,
  ChartProps,
  ChartX,
} from '@/charts/types/chart'
import { resolveSpec, type ResolvedChartSpec } from './resolveSpec'
import { chartToCsv } from './data'
import { joinSyncGroup } from './sync'

type Emit = <K extends keyof ChartEmits>(event: K, ...args: ChartEmits[K]) => void

/** Lo que devuelve {@link useChart}: el estado de la gráfica y las acciones que expone `GBChart`. */
export interface ChartController {
  /** Especificación resuelta, o `null` mientras no hay tokens. */
  spec: ComputedRef<ResolvedChartSpec | null>
  /** Tema forzado (prop o provideTheme), o `null` para heredar el de la página. */
  theme: ComputedRef<'light' | 'dark' | null>
  /** Mensaje de error si el motor no se pudo cargar. */
  loadError: Ref<string | null>
  /** Vuelve a leer los tokens (si el tema de la página cambió por una vía que no es provideTheme). */
  refresh: () => void
  exportImage: (format?: ChartImageFormat) => Promise<string>
  exportData: (options?: ChartCsvOptions) => string
  moveCursor: (x: number | string | null) => void
  /** Elige un valor normalizado del eje X (ms en ejes temporales). */
  selectX: (x: number | string) => void
  resetZoom: () => void
  /** Instancia nativa del motor (ECharts o Chart.js). */
  getInstance: () => unknown
}

/**
 * Ciclo de vida de una gráfica, común a todos los motores: lee los tokens
 * del tema sobre el propio componente, resuelve la especificación, carga el
 * motor elegido, y lo mantiene al día (datos, tema, idioma, tamaño).
 *
 * @param root     Elemento raíz del componente: de él se leen los tokens (su tema).
 * @param canvas   Contenedor donde dibuja el motor.
 */
export function useChart(
  props: ChartProps,
  root: Ref<HTMLElement | null>,
  canvas: Ref<HTMLElement | null>,
  emit: Emit,
): ChartController {
  const locale = useLocale()
  /** Tema forzado (prop o provideTheme), o `null` para heredar el de la página. */
  const theme = useResolvedTheme(() => props.theme, null)
  const tokens = shallowRef<ThemeTokens | null>(null)
  const instance = shallowRef<ChartEngineInstance | null>(null)
  const loadError = ref<string | null>(null)

  const spec = computed(() => (tokens.value ? resolveSpec(props, tokens.value, locale) : null))

  // ── Grupo de sincronización ──
  // Lo que llega de otra gráfica del grupo se aplica con `remote` activo: el
  // motor puede reaccionar emitiendo a su vez hover/zoom, y eso no debe
  // reenviarse al grupo (rebotaría sin fin).
  let remote = false
  function applyRemote(action: () => void): void {
    remote = true
    try {
      action()
    } finally {
      // Algunos motores emiten sus eventos en el siguiente frame.
      requestAnimationFrame(() => (remote = false))
    }
  }
  function normalize(x: ChartX): number | string {
    return x instanceof Date ? x.getTime() : x
  }
  let sync: ReturnType<typeof joinSyncGroup> | null = null
  function joinGroup(group: string | undefined): void {
    sync?.leave()
    sync = group
      ? joinSyncGroup(group, {
          showCursor: (x) => applyRemote(() => instance.value?.showCursor(x)),
          zoomTo: (range) =>
            applyRemote(() =>
              range ? instance.value?.zoomTo(range) : instance.value?.resetZoom(),
            ),
        })
      : null
  }

  function refreshTokens(): void {
    if (root.value) tokens.value = readTokens(root.value)
  }

  let mountId = 0
  async function mount(): Promise<void> {
    const current = ++mountId
    instance.value?.dispose()
    instance.value = null
    loadError.value = null
    const library = props.chartLibrary ?? 'echarts'
    if (!canvas.value || !spec.value) return
    try {
      const engine = await loadChartEngine(library)
      if (current !== mountId || !canvas.value || !spec.value) return
      const created = await engine.mount(
        canvas.value,
        spec.value,
        {
          onPointClick: (event) => emit('point-click', event),
          onXClick: selectX,
          onRangeChange: (event) => {
            emit('range-change', event)
            if (!remote) sync?.zoom({ start: normalize(event.start), end: normalize(event.end) })
          },
          onHover: (x) => {
            if (!remote) sync?.cursor(x === null ? null : normalize(x))
          },
        },
        props.nativeOptions,
      )
      // Si mientras cargaba se pidió otro motor, este ya no vale.
      if (current !== mountId) {
        created.dispose()
        return
      }
      instance.value = created
      emit('ready', { library, instance: created.native })
    } catch (error) {
      if (current !== mountId) return
      loadError.value = locale.t('chart.loadError', {
        library,
        packages: ENGINE_PACKAGES[library].join(' '),
      })
      console.error('[GeoBlocks] GBChart:', error)
    }
  }

  /** Elige el valor `x` del eje X: como un clic en la gráfica (también desde el teclado). */
  function selectX(x: ChartX): void {
    emit('x-click', { x })
    if (x instanceof Date) {
      emit('time-select', { time: x })
      emit('update:currentTime', x)
    }
  }

  /**
   * Cursor en `x` (valor normalizado) o fuera (`null`), movido desde fuera del
   * motor (el teclado): se muestra en esta gráfica y en las de su grupo.
   */
  function moveCursor(x: number | string | null): void {
    applyRemote(() => instance.value?.showCursor(x))
    sync?.cursor(x)
  }

  let observer: ResizeObserver | undefined
  let frame = 0
  onMounted(() => {
    refreshTokens()
    joinGroup(props.syncGroup)
    void mount()
    if (canvas.value && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => {
        cancelAnimationFrame(frame)
        frame = requestAnimationFrame(() => instance.value?.resize())
      })
      observer.observe(canvas.value)
    }
  })
  onBeforeUnmount(() => {
    mountId++
    sync?.leave()
    observer?.disconnect()
    cancelAnimationFrame(frame)
    instance.value?.dispose()
    instance.value = null
  })

  // Otro motor, o pasar de cartesianas a polares o a calendario (cada motor monta un lienzo distinto): se monta de nuevo.
  watch(
    [() => props.chartLibrary, () => Boolean(props.polar), () => Boolean(props.calendar)],
    () => void mount(),
  )
  watch(
    () => props.syncGroup,
    (group) => joinGroup(group),
  )
  watch(spec, (next) => {
    if (next) instance.value?.update(next)
  })
  // La clase de tema se aplica en el render que sigue al cambio: leer después.
  watch(theme, () => nextTick(refreshTokens))

  return {
    spec,
    theme,
    loadError,
    /** Vuelve a leer los tokens (si el tema de la página cambió por una vía que no es provideTheme). */
    refresh: refreshTokens,
    exportImage: (format: ChartImageFormat = 'png') =>
      instance.value?.exportImage(format) ?? Promise.resolve(''),
    exportData: (options?: ChartCsvOptions) =>
      spec.value ? chartToCsv(spec.value, locale.t, options) : '',
    moveCursor,
    /** Elige un valor normalizado del eje X (ms en ejes temporales). */
    selectX: (x: number | string) =>
      selectX(spec.value?.xAxis.type === 'time' && typeof x === 'number' ? new Date(x) : x),
    resetZoom: () => {
      instance.value?.resetZoom()
      sync?.zoom(null)
    },
    getInstance: () => instance.value?.native,
  }
}
