<template>
  <div
    ref="rootEl"
    class="gb-map-export"
    :class="[
      `gb-map-export--${props.position}`,
      `gb-map-export--${props.size}`,
      `gb-map-export--${resolvedTheme}`,
    ]"
    :style="rootStyle"
  >
    <button
      type="button"
      class="gb-map-export__button"
      :aria-label="label"
      :title="label"
      :aria-busy="isBusy"
      :aria-disabled="isBusy"
      @click="download"
    >
      <GBIcon :icon="ICONS.download" :size="MAP_BUTTON_ICON_SIZES[props.size]" />
    </button>
    <span class="gb-map-export__status" role="status">{{ status }}</span>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import GBIcon from '@/core/components/GBIcon.vue'
import { useLocale } from '@/core/composables/useLocale'
import { useResolvedTheme } from '@/core/composables/useTheme'
import { useMapAdapter } from '@/map/composables/useMapAdapter'
import type { ExportEmits, ExportProps } from '@/map/types/ExportProps'
import type { LayerConfig } from '@/map/types/layers'
import { ICONS } from '@/core/icons/icons'
import { MAP_BUTTON_ICON_SIZES } from '@/map/utils/mapButton'
import { readTokens } from '@/core/utils/readTokens'
import { generateLegend, getLegendCapabilities } from '@/map/legend'
import {
  canvasToPng,
  composeMapExport,
  exportColors,
  exportFont,
  scaleForView,
  toExportEntries,
  type ExportLegendSection,
  type ExportScale,
} from '@/map/utils/exportImage'

/**
 * Botón que descarga la vista del mapa como PNG: las capas y los gráficos
 * tal como se ven, con la leyenda de `layers`, una escala gráfica, la
 * atribución de las capas y, si se indica, un título. Funciona con los dos
 * motores (`MapAdapter.captureImage`); en Leaflet, que no pinta en un único
 * canvas, la vista se recompone a partir de sus teselas, sus SVG y sus
 * marcadores.
 *
 * Es un componente **controlado**: no guarda nada; avisa con `exported`
 * (con el PNG) o `export-error`, y expone `exportImage()` para obtener el
 * PNG sin descargarlo (p. ej. para adjuntarlo a un informe).
 *
 * Las capas de otro origen tienen que servirse con CORS: el navegador no
 * deja leer sus imágenes desde un canvas.
 *
 * @example
 * ```vue
 * <GBMap :layers="layers">
 *   <GBMapExport :layers="layers" title="Crecida del Ebro" @exported="onExported" />
 * </GBMap>
 * ```
 */

/** Ancho máximo de la regla de la escala en la imagen, en px. */
const SCALE_WIDTH = 120

const props = withDefaults(defineProps<ExportProps>(), {
  layers: () => [],
  title: undefined,
  fileName: undefined,
  showLegend: true,
  showScale: true,
  showAttribution: true,
  units: 'metric',
  mapAdapter: undefined,
  iconColor: undefined,
  size: 'md',
  position: 'top-right',
  offset: 20,
  theme: undefined,
})

const emit = defineEmits<ExportEmits>()

const resolvedTheme = useResolvedTheme(() => props.theme)
const { t, formatLength } = useLocale()
const adapter = useMapAdapter(props.mapAdapter)

const rootEl = ref<HTMLElement | null>(null)
const isBusy = ref(false)
/** Lo que anuncia el lector de pantalla: preparando, descargada o el fallo. */
const status = ref('')

const label = computed(() => t('mapExport.label'))
const rootStyle = computed(() => {
  const resolved = typeof props.offset === 'number' ? `${props.offset}px` : props.offset
  const [vertical, horizontal] = props.position.split('-') as ['top' | 'bottom', 'left' | 'right']
  const style: Record<string, string> = { [vertical]: resolved, [horizontal]: resolved }
  if (props.iconColor) style['--gb-map-export-icon'] = props.iconColor
  return style
})

defineExpose({ exportImage, download })

/**
 * Genera el PNG de la vista sin descargarlo.
 *
 * @returns El PNG.
 */
async function exportImage(): Promise<Blob> {
  if (!adapter.captureImage) throw new Error('El mapa no permite exportar su vista')
  const [map, legend] = await Promise.all([adapter.captureImage(), legendSections()])
  const tokens = readTokens(rootEl.value ?? document.documentElement)
  const canvas = composeMapExport(
    {
      map,
      title: props.title,
      legendTitle: t('legend.title'),
      legend,
      scale: scaleBar(),
      attribution: props.showAttribution ? map.attribution : '',
      colors: exportColors(tokens, resolvedTheme.value),
      fontFamily: exportFont(tokens),
    },
    document.createElement('canvas'),
  )
  return canvasToPng(canvas)
}

/** Genera el PNG y lo descarga. */
async function download(): Promise<void> {
  if (isBusy.value) return
  isBusy.value = true
  status.value = t('mapExport.busy')
  try {
    const image = await exportImage()
    saveFile(image)
    status.value = t('mapExport.done')
    emit('exported', image)
  } catch (error) {
    status.value = t('mapExport.error')
    emit('export-error', error)
  } finally {
    isBusy.value = false
  }
}

function scaleBar(): ExportScale | null {
  if (!props.showScale) return null
  if (!adapter.project) return null
  const bar = scaleForView(
    adapter.getCenter(),
    (latlng) => adapter.project?.(latlng) ?? null,
    SCALE_WIDTH,
    props.units,
  )
  if (!bar) return null
  return { widthPx: bar.widthPx, label: formatLength(bar.meters, { units: props.units }) }
}

/** La leyenda de las capas visibles que la tienen, como en `GBMapLegend`. */
async function legendSections(): Promise<ExportLegendSection[]> {
  if (!props.showLegend) return []
  const layers = props.layers.filter(
    (layer) => layer.visible && getLegendCapabilities(layer).canGenerateLegend,
  )
  const sections = await Promise.all(layers.map((layer) => legendSection(layer)))
  return sections.filter((section) => section.entries.length > 0)
}

/** La leyenda de una capa; si no se puede generar, la imagen sale sin ella. */
async function legendSection(layer: LayerConfig): Promise<ExportLegendSection> {
  try {
    const entries = await toExportEntries(await generateLegend(layer), loadImage)
    return { title: layer.name, entries }
  } catch {
    return { title: layer.name, entries: [] }
  }
}

/** Carga una imagen de leyenda con CORS, o `null` si no se puede leer desde un canvas. */
async function loadImage(url: string): Promise<HTMLImageElement | null> {
  const image = new Image()
  image.crossOrigin = 'anonymous'
  try {
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve()
      image.onerror = () => reject(new Error(url))
      image.src = url
    })
    return image
  } catch {
    return null
  }
}

function saveFile(image: Blob): void {
  const url = URL.createObjectURL(image)
  const link = document.createElement('a')
  link.href = url
  // Un nombre vacío daría «.png»: vale lo mismo que no darlo.
  link.download = `${props.fileName || t('mapExport.fileName')}.png`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url))
}
</script>

<style scoped lang="scss">
@use '../styles/map-button';

.gb-map-export {
  /* Colores de overlay sobre el mapa: tokens --gb-overlay-* (con su valor
     por defecto como fallback). El modo claro/oscuro lo elige color-scheme,
     que fijan las clases --light/--dark según la prop theme. */
  --gb-color-text: var(--gb-overlay-text, light-dark(#0f172a, #ffffff));
  --gb-color-border: var(--gb-overlay-border, light-dark(#cbd5e1, rgba(255, 255, 255, 0.45)));
  --gb-map-export-bg: var(
    --gb-overlay-bg,
    light-dark(rgba(255, 255, 255, 0.92), rgba(24, 24, 27, 0.85))
  );
  --gb-map-export-icon: var(--gb-color-text);
  position: absolute;
  z-index: var(--gb-z-map-control, 1000);

  @include map-button.sizes;

  &--dark {
    color-scheme: dark;
  }

  &--light {
    color-scheme: light;
  }

  &__button {
    display: flex;
    align-items: center;
    justify-content: center;
    width: var(--gb-map-button-size);
    height: var(--gb-map-button-size);
    padding: 0;
    color: var(--gb-map-export-icon);
    background-color: var(--gb-map-export-bg);
    border: 1px solid var(--gb-color-border);
    border-radius: var(--gb-radius, 10px);
    backdrop-filter: blur(10px);
    box-shadow: var(--gb-shadow, 0 2px 8px rgba(15, 23, 42, 0.16));
    cursor: pointer;

    &:hover {
      background-color: var(--gb-color-surface-muted, light-dark(#f1f5f9, rgba(39, 39, 42, 0.95)));
    }

    &:focus-visible {
      outline: none;
      box-shadow: var(--gb-focus-ring, 0 0 0 2px #2563eb);
    }

    &[aria-busy='true'] {
      cursor: progress;
      opacity: 0.6;
    }
  }

  /* Solo para lectores de pantalla. */
  &__status {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
}
</style>
