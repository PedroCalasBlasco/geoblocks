<template>
  <div class="gb-elevation-chart" :style="{ height: `${props.height}px` }">
    <div class="gb-elevation-chart__y" aria-hidden="true">
      <span>{{ maxLabel }}</span>
      <span>{{ minLabel }}</span>
    </div>
    <div
      ref="plotEl"
      class="gb-elevation-chart__plot"
      role="slider"
      tabindex="0"
      :aria-label="t('elevationProfile.chart')"
      aria-valuemin="0"
      :aria-valuemax="lastIndex"
      :aria-valuenow="props.activeIndex ?? 0"
      :aria-valuetext="activeText"
      @pointermove="handlePointerMove"
      @pointerleave="setActive(null)"
      @keydown="handleKeydown"
      @blur="setActive(null)"
    >
      <svg
        class="gb-elevation-chart__svg"
        :viewBox="`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path class="gb-elevation-chart__area" :d="paths.area" />
        <path class="gb-elevation-chart__line" :d="paths.line" vector-effect="non-scaling-stroke" />
      </svg>
      <template v-if="active">
        <span class="gb-elevation-chart__cursor" :style="{ left: `${active.x}%` }" />
        <span
          v-if="active.y !== null"
          class="gb-elevation-chart__dot"
          :style="{ left: `${active.x}%`, top: `${active.y}%` }"
        />
        <span
          class="gb-elevation-chart__tooltip"
          :class="{ 'gb-elevation-chart__tooltip--flip': active.x > TOOLTIP_FLIP_AT }"
          :style="{ left: `${active.x}%` }"
          aria-hidden="true"
        >
          {{ activeText }}
        </span>
      </template>
    </div>
    <div class="gb-elevation-chart__x" aria-hidden="true">
      <span>{{ formatLength(0, { units: props.units }) }}</span>
      <span>{{ formatLength(props.profile.stats.length, { units: props.units }) }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useLocale } from '@/core/composables/useLocale'
import type { UnitSystem } from '@/core/utils/format'
import type { ElevationProfile } from '@/map/types/ElevationProfileProps'
import {
  elevationDomain,
  elevationInUnits,
  nearestPointIndex,
  profileChartPaths,
} from '@/map/utils/elevation'

/**
 * Gráfica propia de `GBMapElevationProfile`: el área del perfil en SVG, con
 * la altura mínima y máxima y la longitud en los ejes. Al pasar el puntero,
 * o con las flechas, marca un punto y avisa con `update:activeIndex` (el
 * widget lo señala en el mapa). Es interna: el proyecto la sustituye por el
 * slot `chart` del widget.
 */

/** Caja del SVG: se estira al tamaño de la gráfica (`preserveAspectRatio="none"`). */
const VIEW_WIDTH = 1000
const VIEW_HEIGHT = 100
/** A partir de aquí (en %), el tooltip se abre hacia la izquierda para no salirse. */
const TOOLTIP_FLIP_AT = 60
/** Puntos que salta RePág/AvPág. */
const PAGE_POINTS = 10

const props = defineProps<{
  profile: ElevationProfile
  activeIndex: number | null
  units: UnitSystem
  height: number
}>()

const emit = defineEmits<{ 'update:activeIndex': [value: number | null] }>()

const { t, formatLength, formatUnit } = useLocale()

const plotEl = ref<HTMLElement | null>(null)

const lastIndex = computed(() => Math.max(0, props.profile.points.length - 1))
const paths = computed(() => profileChartPaths(props.profile, VIEW_WIDTH, VIEW_HEIGHT))
const domain = computed(() => elevationDomain(props.profile.stats))
const maxLabel = computed(() => formatElevation(props.profile.stats.max))
const minLabel = computed(() => formatElevation(props.profile.stats.min))
/** El punto marcado, en % de la gráfica (la y, `null` sin altura). */
const active = computed(() => {
  const point = props.activeIndex === null ? undefined : props.profile.points[props.activeIndex]
  const length = props.profile.stats.length
  if (!point || length === 0) return null
  const [low, high] = domain.value ?? [0, 0]
  const y =
    point.elevation === null || high === low
      ? null
      : 100 - ((point.elevation - low) / (high - low)) * 100
  return { point, x: (point.distance / length) * 100, y }
})
const activeText = computed(() => {
  if (!active.value) return ''
  return t('elevationProfile.point', {
    distance: formatLength(active.value.point.distance, { units: props.units }),
    elevation: formatElevation(active.value.point.elevation),
  })
})

function formatElevation(meters: number | null): string {
  if (meters === null) return formatUnit(null, 'm')
  const { value, unit } = elevationInUnits(meters, props.units)
  return formatUnit(value, unit, { maximumFractionDigits: 0 })
}

function setActive(index: number | null): void {
  if (index !== props.activeIndex) emit('update:activeIndex', index)
}

function handlePointerMove(event: PointerEvent): void {
  const box = plotEl.value?.getBoundingClientRect()
  if (!box || box.width === 0) return
  const fraction = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width))
  setActive(nearestPointIndex(props.profile.points, fraction * props.profile.stats.length))
}

function handleKeydown(event: KeyboardEvent): void {
  const current = props.activeIndex ?? -1
  const targets: Record<string, number> = {
    ArrowRight: current + 1,
    ArrowUp: current + 1,
    ArrowLeft: current - 1,
    ArrowDown: current - 1,
    PageUp: current + PAGE_POINTS,
    PageDown: current - PAGE_POINTS,
    Home: 0,
    End: lastIndex.value,
  }
  if (event.key === 'Escape' && props.activeIndex !== null) {
    event.stopPropagation()
    setActive(null)
    return
  }
  const target = targets[event.key]
  if (target === undefined) return
  event.preventDefault()
  setActive(Math.min(lastIndex.value, Math.max(0, target)))
}
</script>

<style scoped lang="scss">
.gb-elevation-chart {
  display: grid;
  grid-template-columns: auto 1fr;
  grid-template-rows: 1fr auto;
  column-gap: var(--gb-space-2, 8px);
  font-size: var(--gb-font-size-xs, 0.75rem);
  color: var(--gb-color-text-muted, light-dark(#475569, #a1a1aa));

  &__y {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    text-align: right;
  }

  &__x {
    display: flex;
    grid-column: 2;
    justify-content: space-between;
  }

  &__plot {
    position: relative;
    min-height: 0;
    cursor: crosshair;
    border-bottom: 1px solid var(--gb-color-border, light-dark(#cbd5e1, rgba(255, 255, 255, 0.3)));
    border-left: 1px solid var(--gb-color-border, light-dark(#cbd5e1, rgba(255, 255, 255, 0.3)));
    touch-action: none;

    &:focus-visible {
      outline: none;
      box-shadow: var(--gb-focus-ring, 0 0 0 2px #2563eb);
    }
  }

  &__svg {
    display: block;
    width: 100%;
    height: 100%;
  }

  &__area {
    fill: var(--gb-elevation-accent, #2563eb);
    fill-opacity: 0.25;
  }

  &__line {
    fill: none;
    stroke: var(--gb-elevation-accent, #2563eb);
    stroke-width: 2;
  }

  &__cursor {
    position: absolute;
    top: 0;
    bottom: 0;
    width: 1px;
    pointer-events: none;
    background-color: var(--gb-color-text, light-dark(#0f172a, #ffffff));
    opacity: 0.6;
  }

  &__dot {
    position: absolute;
    width: 10px;
    height: 10px;
    pointer-events: none;
    background-color: var(--gb-elevation-accent, #2563eb);
    border: 2px solid var(--gb-color-surface, light-dark(#ffffff, #18181b));
    border-radius: var(--gb-radius-full, 9999px);
    transform: translate(-50%, -50%);
  }

  &__tooltip {
    position: absolute;
    top: 0;
    padding: 2px var(--gb-space-1, 4px);
    margin-left: var(--gb-space-1, 4px);
    font-weight: var(--gb-font-weight-semibold, 600);
    color: var(--gb-color-text, light-dark(#0f172a, #ffffff));
    white-space: nowrap;
    pointer-events: none;
    background-color: var(--gb-color-surface, light-dark(#ffffff, #18181b));
    border-radius: var(--gb-radius-sm, 4px);

    &--flip {
      margin-left: 0;
      transform: translateX(calc(-100% - var(--gb-space-1, 4px)));
    }
  }
}
</style>
