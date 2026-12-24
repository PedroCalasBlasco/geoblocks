<template>
  <svg
    class="gb-sparkline"
    :class="props.theme && `gb-sparkline--${props.theme}`"
    role="img"
    :aria-label="accessibleName"
    :width="props.width"
    :height="props.height"
    :viewBox="`0 0 ${props.width} ${props.height}`"
    :style="props.color ? { color: props.color } : undefined"
  >
    <path v-if="props.area && geometry.area" class="gb-sparkline__area" :d="geometry.area" />
    <path v-if="geometry.line" class="gb-sparkline__line" :d="geometry.line" />
    <circle
      v-if="props.showLast && geometry.last"
      class="gb-sparkline__last"
      :cx="geometry.last.x"
      :cy="geometry.last.y"
      :r="LAST_RADIUS"
    />
  </svg>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useLocale } from '@/core/composables/useLocale'
import type { SparklineProps } from '@/charts/types/SparklineProps'
import { sparklineGeometry, sparklineTrend } from '@/charts/core/sparkline'

/**
 * Sparkline: una serie pequeña sin ejes, para ver de un vistazo cómo va un
 * valor (los caudales de las últimas 24 h en una fila de la tabla, en una
 * tarjeta). SVG puro, sin motor de gráficas: cabe en cada celda de una
 * tabla larga. Para lectores de pantalla es una imagen con un resumen (el
 * último valor, el mínimo, el máximo y la tendencia).
 *
 * Es controlada y no emite eventos: pinta los `values` que recibe.
 *
 * @example
 * ```vue
 * <GBSparkline :values="[12.4, 13.1, null, 15.8, 14.2]" :min="0" :max="50" area />
 * ```
 */
/** Margen interior: el trazo y el punto final no se cortan en el borde. */
const INSET = 2
/** Radio del punto del último valor, en px. */
const LAST_RADIUS = 2

const props = withDefaults(defineProps<SparklineProps>(), {
  width: 96,
  height: 24,
  min: undefined,
  max: undefined,
  color: undefined,
  area: false,
  showLast: true,
  label: undefined,
  format: undefined,
  theme: undefined,
})

const { t, formatNumber } = useLocale()

const geometry = computed(() =>
  sparklineGeometry(props.values, {
    width: props.width,
    height: props.height,
    inset: INSET,
    min: props.min,
    max: props.max,
  }),
)
const accessibleName = computed(() => props.label ?? summary())

/** "Último valor 14,2; mínimo 12,4, máximo 15,8; al alza", o "Sin datos". */
function summary(): string {
  const valid = props.values.filter(
    (value): value is number => typeof value === 'number' && Number.isFinite(value),
  )
  const last = valid.at(-1)
  if (last === undefined) return t('sparkline.empty')
  const format = props.format ?? ((value: number) => formatNumber(value))
  return t('sparkline.summary', {
    last: format(last),
    min: format(Math.min(...valid)),
    max: format(Math.max(...valid)),
    trend: t(`sparkline.trend.${sparklineTrend(props.values)}`),
  })
}
</script>

<style scoped lang="scss">
.gb-sparkline {
  display: inline-block;
  flex: none;
  overflow: visible;
  color: var(--gb-data-cat-1, light-dark(#2a78d6, #3987e5));
  vertical-align: middle;

  &--dark {
    color-scheme: dark;
  }
  &--light {
    color-scheme: light;
  }

  &__line {
    fill: none;
    stroke: currentColor;
    stroke-width: 1.5;
    /* Un tramo de un solo valor es un trazo de largo cero: con remate redondo se ve como un punto. */
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  &__area {
    fill: currentColor;
    opacity: 0.16;
  }

  &__last {
    fill: currentColor;
  }
}
</style>
