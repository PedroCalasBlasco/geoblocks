<template>
  <section class="gb-measure-panel" :aria-label="t('measure.panel')">
    <p v-if="props.tool" class="gb-measure-panel__hint">{{ t(`measure.hint.${props.tool}`) }}</p>
    <dl v-if="rows.length" class="gb-measure-panel__values">
      <div v-for="row in rows" :key="row.quantity" class="gb-measure-panel__row">
        <dt>{{ row.label }}</dt>
        <dd>{{ row.text }}</dd>
      </div>
    </dl>
    <div v-if="props.tool" class="gb-measure-panel__actions">
      <GBButton
        variant="ghost"
        size="sm"
        :icon="ICONS.imageFilterCenterFocus"
        :theme="props.theme"
        @click="emit('add-center')"
      >
        {{ t('measure.addCenter') }}
      </GBButton>
      <GBButton
        v-if="props.canUndo"
        variant="ghost"
        size="sm"
        :icon="ICONS.undo"
        :theme="props.theme"
        @click="emit('undo')"
      >
        {{ t('measure.undo') }}
      </GBButton>
      <GBButton
        v-if="props.canFinish"
        variant="ghost"
        size="sm"
        :icon="ICONS.check"
        :theme="props.theme"
        @click="emit('finish')"
      >
        {{ t('measure.finish') }}
      </GBButton>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import GBButton from '@/forms/components/GBButton.vue'
import { useLocale } from '@/core/composables/useLocale'
import type { UnitSystem } from '@/core/utils/format'
import type { MeasureResult, MeasureTool } from '@/map/types/MeasureProps'
import { ICONS } from '@/core/icons/icons'
import { measureQuantities } from '@/map/utils/measure'

/**
 * Panel de `GBMapMeasure` (interno, no se exporta): qué hacer con la
 * herramienta activa, las magnitudes de la medida y las acciones que no
 * dependen del ratón (añadir el centro del mapa, deshacer, terminar). Solo
 * pinta: el estado lo lleva el widget.
 */
const props = defineProps<{
  /** Herramienta activa, o `null` si solo se enseña la última medida. */
  tool: MeasureTool | null
  /** La medida a enseñar: la que está en curso o la última terminada. */
  result: MeasureResult | null
  units: UnitSystem
  /** Hay vértices que deshacer. */
  canUndo: boolean
  /** La línea o el polígono en curso se pueden terminar ya. */
  canFinish: boolean
  theme: 'light' | 'dark'
}>()

const emit = defineEmits<{
  'add-center': []
  undo: []
  finish: []
}>()

const { t, formatLength, formatArea } = useLocale()

const rows = computed(() => {
  if (!props.result) return []
  return measureQuantities(props.result).map(({ quantity, value }) => ({
    quantity,
    label: t(`measure.${quantity}`),
    text:
      quantity === 'area'
        ? formatArea(value, { units: props.units })
        : formatLength(value, { units: props.units }),
  }))
})
</script>

<style scoped lang="scss">
.gb-measure-panel {
  display: flex;
  flex-direction: column;
  gap: var(--gb-space-2, 8px);
  font-size: var(--gb-font-size-sm, 0.875rem);
  line-height: 1.4;

  &__hint {
    margin: 0;
    color: var(--gb-color-text-muted, light-dark(#475569, #cbd5e1));
  }

  &__values {
    display: grid;
    gap: var(--gb-space-1, 4px);
    margin: 0;
  }

  &__row {
    display: flex;
    justify-content: space-between;
    gap: var(--gb-space-3, 12px);

    dt {
      color: var(--gb-color-text-muted, light-dark(#475569, #cbd5e1));
    }

    dd {
      margin: 0;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
    }
  }

  &__actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--gb-space-1, 4px);
  }
}
</style>
