<template>
  <form class="demo-form" novalidate @submit.prevent="submit">
    <div class="demo-form__row">
      <GBSearchInput
        v-model="form.search"
        class="demo-form__wide"
        label="Buscar"
        placeholder="Estación o municipio"
        :fetch-suggestions="fetchSuggestions"
        :size="props.size"
        :disabled="props.disabled"
        :theme="props.theme"
      />
      <GBIconButton
        :icon="DEMO_ICONS.filtro!.path"
        label="Mostrar filtros avanzados"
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
        label="Periodo"
        :max="new Date()"
        clearable
        :size="props.size"
        :disabled="props.disabled"
        :theme="props.theme"
      />
      <GBSelect
        v-model="form.basin"
        label="Cuenca"
        :options="BASINS"
        searchable
        required
        :error="errors.basin"
        :size="props.size"
        :disabled="props.disabled"
        :theme="props.theme"
      />
      <GBSelect
        v-model="form.types"
        label="Tipos de estación"
        :options="TYPES"
        multiple
        :max-chips="2"
        :size="props.size"
        :disabled="props.disabled"
        :theme="props.theme"
      />
      <GBSelect
        v-model="form.stations"
        class="demo-form__wide"
        label="Estaciones"
        hint="Agrupadas por río; escribe para filtrar"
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
        label="Umbral de caudal"
        unit="m³/s"
        :min="0"
        :step="10"
        required
        :error="errors.threshold"
        hint="↑/↓ suman o restan 10"
        :size="props.size"
        :disabled="props.disabled"
        :theme="props.theme"
      />
      <GBRadioGroup
        v-model="form.source"
        label="Fuente de datos"
        :options="DEMO_SOURCES"
        :size="props.size"
        :disabled="props.disabled"
        :theme="props.theme"
      />
    </div>

    <div class="demo-form__toggles">
      <GBCheckbox
        v-model="form.onlyAlerts"
        label="Solo estaciones con aviso activo"
        :size="props.size"
        :disabled="props.disabled"
        :theme="props.theme"
      />
      <GBSwitch
        v-model="form.autoRefresh"
        label="Actualizar cada 5 minutos"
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
        Restablecer
      </GBButton>
      <GBButton
        type="submit"
        variant="primary"
        :icon="DEMO_ICONS.filtro!.path"
        :size="props.size"
        :disabled="props.disabled"
        :theme="props.theme"
      >
        Aplicar filtro
      </GBButton>
    </div>
  </form>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue'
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
const TYPES = [
  { value: 'aforo', label: 'Aforo' },
  { value: 'embalse', label: 'Embalse' },
  { value: 'pluviometro', label: 'Pluviómetro' },
  { value: 'piezometro', label: 'Piezómetro' },
]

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

const form = reactive(initial())
const errors = reactive<{ basin?: string; threshold?: string }>({})
const areFiltersShown = ref(true)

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
  errors.basin = form.basin ? undefined : 'Elige una cuenca'
  errors.threshold =
    form.threshold === null || form.threshold < 0
      ? 'Indica un caudal mayor o igual que 0'
      : undefined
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
}

.demo-form__row {
  display: flex;
  gap: var(--gb-space-2, 8px);
  align-items: flex-end;
}

.demo-form__row .demo-form__wide {
  flex: 1;
}

.demo-form__grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: var(--gb-space-4, 16px);
  align-items: start;
}

.demo-form__grid .demo-form__wide {
  grid-column: 1 / -1;
}

.demo-form__toggles {
  display: flex;
  flex-wrap: wrap;
  gap: var(--gb-space-3, 12px) var(--gb-space-8, 32px);
}

.demo-form__actions {
  display: flex;
  gap: var(--gb-space-2, 8px);
  justify-content: flex-end;
}
</style>
