<template>
  <form class="demo-form" novalidate @submit.prevent="submit">
    <div class="demo-form__row">
      <GBSearchInput
        v-model="form.search"
        class="demo-form__wide"
        :label="tx(TEXT.search)"
        :placeholder="tx(TEXT.searchPlaceholder)"
        :fetch-suggestions="fetchSuggestions"
        :size="props.size"
        :disabled="props.disabled"
        :theme="props.theme"
      />
      <GBIconButton
        :icon="DEMO_ICONS.filtro!.path"
        :label="tx(TEXT.showFilters)"
        :pressed="areFiltersShown"
        :size="props.size"
        :disabled="props.disabled"
        :theme="props.theme"
        @update:pressed="areFiltersShown = $event"
      />
    </div>

    <div class="demo-form__grid">
      <GBDateRangePicker
        v-model="form.period"
        class="demo-form__wide"
        :label="tx(TEXT.period)"
        :max="new Date()"
        clearable
        :size="props.size"
        :disabled="props.disabled"
        :theme="props.theme"
      />
      <GBSelect
        v-model="form.basin"
        :label="tx(TEXT.basin)"
        :options="BASINS"
        searchable
        required
        :error="errors.basin && tx(errors.basin)"
        :size="props.size"
        :disabled="props.disabled"
        :theme="props.theme"
      />
      <GBSelect
        v-model="form.types"
        :label="tx(TEXT.types)"
        :options="types"
        multiple
        :max-chips="2"
        :size="props.size"
        :disabled="props.disabled"
        :theme="props.theme"
      />
      <GBSelect
        v-model="form.stations"
        class="demo-form__wide"
        :label="tx(TEXT.stations)"
        :hint="tx(TEXT.stationsHint)"
        :options="DEMO_STATIONS"
        multiple
        searchable
        clearable
        :size="props.size"
        :disabled="props.disabled"
        :theme="props.theme"
      />
      <GBInput
        v-model="form.threshold"
        type="number"
        :label="tx(TEXT.threshold)"
        unit="m³/s"
        :min="0"
        :step="10"
        required
        :error="errors.threshold && tx(errors.threshold)"
        :hint="tx(TEXT.thresholdHint)"
        :size="props.size"
        :disabled="props.disabled"
        :theme="props.theme"
      />
      <GBRadioGroup
        v-model="form.source"
        :label="tx(TEXT.source)"
        :options="DEMO_SOURCES"
        :size="props.size"
        :disabled="props.disabled"
        :theme="props.theme"
      />
    </div>

    <div class="demo-form__toggles">
      <GBCheckbox
        v-model="form.onlyAlerts"
        :label="tx(TEXT.onlyAlerts)"
        :size="props.size"
        :disabled="props.disabled"
        :theme="props.theme"
      />
      <GBSwitch
        v-model="form.autoRefresh"
        :label="tx(TEXT.autoRefresh)"
        :size="props.size"
        :disabled="props.disabled"
        :theme="props.theme"
      />
    </div>

    <div class="demo-form__actions">
      <GBButton
        variant="ghost"
        :icon="DEMO_ICONS.borrar!.path"
        :size="props.size"
        :disabled="props.disabled"
        :theme="props.theme"
        @click="reset"
      >
        {{ tx(TEXT.reset) }}
      </GBButton>
      <GBButton
        type="submit"
        variant="primary"
        :icon="DEMO_ICONS.filtro!.path"
        :size="props.size"
        :disabled="props.disabled"
        :theme="props.theme"
      >
        {{ tx(TEXT.apply) }}
      </GBButton>
    </div>
  </form>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import GBButton from '@/forms/components/GBButton.vue'
import GBIconButton from '@/forms/components/GBIconButton.vue'
import GBInput from '@/forms/components/GBInput.vue'
import GBSelect from '@/forms/components/GBSelect.vue'
import GBCheckbox from '@/forms/components/GBCheckbox.vue'
import GBSwitch from '@/forms/components/GBSwitch.vue'
import GBRadioGroup from '@/forms/components/GBRadioGroup.vue'
import GBSearchInput from '@/forms/components/GBSearchInput.vue'
import GBDateRangePicker from '@/forms/components/GBDateRangePicker.vue'
import type { DateRange } from '@/forms/types/DateRangePickerProps'
import type { ControlSize, SelectValue } from '@/forms/types/common'
import {
  DEMO_ICONS,
  DEMO_SOURCES,
  DEMO_STATIONS,
  demoFetchSuggestions,
} from '../utils/formsExample'
import { usePlaygroundText } from '../utils/text'
import type { LocalizedText } from '../types'

/**
 * Formulario de ejemplo para el playground: un filtro de estaciones con
 * todas las primitivas juntas, para ver cómo casan en claro y oscuro y en
 * cada tamaño. Valida al enviar y emite el filtro aplicado.
 */
const BASINS = [
  { value: 'tajo', label: 'Tajo' },
  { value: 'jarama', label: 'Jarama' },
  { value: 'alberche', label: 'Alberche' },
  { value: 'tietar', label: 'Tiétar' },
]
const TYPES: { value: string; label: LocalizedText }[] = [
  { value: 'aforo', label: { es: 'Aforo', en: 'Gauge' } },
  { value: 'embalse', label: { es: 'Embalse', en: 'Reservoir' } },
  { value: 'pluviometro', label: { es: 'Pluviómetro', en: 'Rain gauge' } },
  { value: 'piezometro', label: { es: 'Piezómetro', en: 'Piezometer' } },
]
const TEXT = {
  search: { es: 'Buscar', en: 'Search' },
  searchPlaceholder: { es: 'Estación o municipio', en: 'Station or municipality' },
  showFilters: { es: 'Mostrar filtros avanzados', en: 'Show advanced filters' },
  period: { es: 'Periodo', en: 'Period' },
  basin: { es: 'Cuenca', en: 'Basin' },
  types: { es: 'Tipos de estación', en: 'Station types' },
  stations: { es: 'Estaciones', en: 'Stations' },
  stationsHint: {
    es: 'Agrupadas por río; escribe para filtrar',
    en: 'Grouped by river; type to filter',
  },
  threshold: { es: 'Umbral de caudal', en: 'Discharge threshold' },
  thresholdHint: { es: '↑/↓ suman o restan 10', en: '↑/↓ add or subtract 10' },
  source: { es: 'Fuente de datos', en: 'Data source' },
  onlyAlerts: { es: 'Solo estaciones con aviso activo', en: 'Only stations with an active alert' },
  autoRefresh: { es: 'Actualizar cada 5 minutos', en: 'Refresh every 5 minutes' },
  reset: { es: 'Restablecer', en: 'Reset' },
  apply: { es: 'Aplicar filtro', en: 'Apply filter' },
  basinRequired: { es: 'Elige una cuenca', en: 'Choose a basin' },
  thresholdInvalid: {
    es: 'Indica un caudal mayor o igual que 0',
    en: 'Enter a discharge greater than or equal to 0',
  },
} satisfies Record<string, LocalizedText>

interface FilterState {
  search: string
  period: DateRange | null
  basin: SelectValue | null
  types: SelectValue[]
  stations: SelectValue[]
  threshold: number | null
  source: SelectValue | null
  onlyAlerts: boolean
  autoRefresh: boolean
}
const fetchSuggestions = demoFetchSuggestions(400, false)

const props = defineProps<{
  size?: ControlSize
  disabled?: boolean
  theme?: 'light' | 'dark'
}>()

const emit = defineEmits<{ submit: [filter: Record<string, unknown>]; reset: [] }>()

const { tx } = usePlaygroundText()

const form = reactive(initial())
const errors = reactive<{ basin?: LocalizedText; threshold?: LocalizedText }>({})
const areFiltersShown = ref(true)

const types = computed(() => TYPES.map((type) => ({ ...type, label: tx(type.label) })))

function initial(): FilterState {
  return {
    search: '',
    period: null,
    basin: null,
    types: ['aforo'],
    stations: [],
    threshold: 150,
    source: 'observado',
    onlyAlerts: false,
    autoRefresh: true,
  }
}

function submit(): void {
  errors.basin = form.basin ? undefined : TEXT.basinRequired
  errors.threshold =
    form.threshold === null || form.threshold < 0 ? TEXT.thresholdInvalid : undefined
  if (!errors.basin && !errors.threshold) emit('submit', { ...form })
}

function reset(): void {
  Object.assign(form, initial())
  errors.basin = undefined
  errors.threshold = undefined
  emit('reset')
}
</script>

<style scoped lang="scss">
.demo-form {
  display: flex;
  flex-direction: column;
  gap: var(--gb-space-5, 20px);
  max-width: 760px;
  padding: var(--gb-space-4, 16px);
  &__row {
    display: flex;
    gap: var(--gb-space-2, 8px);
    align-items: flex-end;

    & .demo-form__wide {
      flex: 1;
    }
  }
  &__grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
    gap: var(--gb-space-4, 16px);
    align-items: start;

    & .demo-form__wide {
      grid-column: 1 / -1;
    }
  }

  &__toggles {
    display: flex;
    flex-wrap: wrap;
    gap: var(--gb-space-3, 12px) var(--gb-space-8, 32px);
  }

  &__actions {
    display: flex;
    gap: var(--gb-space-2, 8px);
    justify-content: flex-end;
  }
}
</style>
