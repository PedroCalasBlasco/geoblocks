<template>
  <article class="viewer-station">
    <GBDetailHeader :title="station.code" :subtitle="station.name" :tags="tags" :closable="false" />
    <div class="viewer-station__body">
      <GBStatusBadge :level="station.alert" />
      <dl class="viewer-station__values">
        <div>
          <dt>{{ tx({ es: 'Caudal', en: 'Flow' }) }}</dt>
          <dd>{{ valueOf(station.flow, 'm³/s') }}</dd>
        </div>
        <div>
          <dt>{{ tx({ es: 'Nivel', en: 'Level' }) }}</dt>
          <dd>{{ valueOf(station.level, 'm') }}</dd>
        </div>
        <div>
          <dt>{{ tx({ es: 'Última lectura', en: 'Last reading' }) }}</dt>
          <dd>{{ formatDate(station.updated, 'datetime') }}</dd>
        </div>
      </dl>
      <h3 class="viewer-station__heading">{{ tx({ es: 'Últimas 24 h', en: 'Last 24 h' }) }}</h3>
      <GBSparkline
        class="viewer-station__series"
        :values="station.series"
        :width="SERIES_WIDTH"
        :height="SERIES_HEIGHT"
        :label="tx({ es: 'Caudal de las últimas 24 h', en: 'Flow over the last 24 h' })"
        :format="(value) => formatUnit(value, 'm³/s')"
        area
      />
    </div>
  </article>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { mdiWater } from '@mdi/js'
import GBSparkline from '@/charts/components/GBSparkline.vue'
import GBStatusBadge from '@/core/components/GBStatusBadge.vue'
import GBDetailHeader from '@/detail/components/GBDetailHeader.vue'
import { useLocale } from '@/core/composables/useLocale'
import { usePlaygroundText } from '../utils/text'
import type { DetailTag } from '@/detail/types/DetailHeaderProps'
import type { DemoStation } from '../utils/tableExample'

/**
 * Ficha compacta de una estación para el panel de detalle del visor de
 * ejemplo (`AppShellDemo`): cabecera, nivel de aviso, últimos valores y la
 * serie de las últimas 24 h. El cierre lo pone el propio panel del shell.
 *
 * @example
 * ```vue
 * <ViewerStationDetail :station="estacion" />
 * ```
 */

/** Tamaño de la serie: más grande que la de la tabla, a lo ancho del panel. */
const SERIES_WIDTH = 280
const SERIES_HEIGHT = 64

const props = defineProps<{
  /** Estación que se muestra. */
  station: DemoStation
}>()

const { formatUnit, formatDate } = useLocale()
const { tx } = usePlaygroundText()

const tags = computed<DetailTag[]>(() => [
  {
    label: tx({ es: 'Río {river}', en: 'River {river}' }, { river: props.station.river }),
    icon: mdiWater,
  },
])

function valueOf(value: number | null, unit: 'm³/s' | 'm'): string {
  return value === null ? '—' : formatUnit(value, unit)
}
</script>

<style scoped lang="scss">
.viewer-station__body {
  display: grid;
  gap: var(--gb-space-3, 12px);
  justify-items: start;
  padding: var(--gb-space-4, 16px);
}

.viewer-station__values {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(7rem, 1fr));
  gap: var(--gb-space-3, 12px);
  width: 100%;
  margin: 0;

  & dt {
    color: var(--gb-color-text-muted, light-dark(#64748b, #94a3b8));
    font-size: var(--gb-font-size-xs, 0.75rem);
  }

  & dd {
    margin: 0;
    font-size: var(--gb-font-size-lg, 1.125rem);
    font-variant-numeric: tabular-nums;
    font-weight: var(--gb-font-weight-semibold, 600);
  }
}

.viewer-station__heading {
  margin: 0;
  font-size: var(--gb-font-size-sm, 0.875rem);
  font-weight: var(--gb-font-weight-semibold, 600);
}

.viewer-station__series {
  max-inline-size: 100%;
}
</style>
