<template>
  <GBSearchInput
    v-bind="inputProps"
    class="gb-app-search"
    @update:model-value="emit('update:modelValue', $event)"
    @select="emit('select', $event)"
    @submit="emit('submit', $event)"
    @error="emit('error', $event)"
    @suggestion-action="emit('suggestion-action', $event)"
  />
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useLocale } from '@/core/composables/useLocale'
import GBSearchInput from '@/forms/components/GBSearchInput.vue'
import type { SearchInputEmits, SearchInputProps } from '@/forms/types/SearchInputProps'

/**
 * Buscador de la barra corporativa (el autocompletado de la `TopBar` de los
 * visores SAIH): un `GBSearchInput` con forma de píldora, la etiqueta oculta
 * a la vista y el texto "Buscar" por defecto. Acepta todo lo de
 * `GBSearchInput`: sugerencias asíncronas, grupos, etiquetas (tipo de
 * estación, origen), acciones ("Centrar en el mapa") y avisos de no disponible.
 *
 * Va en el slot `search` de `GBAppShell`, que en móvil lo muestra tras un
 * botón de la barra.
 *
 * @example
 * ```vue
 * <GBAppShell :sections="secciones">
 *   <template #search>
 *     <GBAppSearch
 *       placeholder="Estación, municipio o código"
 *       :fetch-suggestions="buscar"
 *       @select="abrirFicha($event.data)"
 *       @suggestion-action="({ suggestion }) => centrarEn(suggestion.data)"
 *     />
 *   </template>
 * </GBAppShell>
 * ```
 */
const props = withDefaults(defineProps<SearchInputProps>(), {
  label: undefined,
  hint: undefined,
  error: undefined,
  size: 'md',
  id: undefined,
  theme: undefined,
  modelValue: '',
  debounce: 300,
  minChars: 2,
  placeholder: undefined,
  clearable: true,
  noResultsText: undefined,
  hideLabel: true,
})

const emit = defineEmits<SearchInputEmits>()
const { t } = useLocale()
const inputProps = computed(() => ({ ...props, label: props.label ?? t('layout.search') }))
</script>

<style scoped lang="scss">
.gb-app-search {
  width: 100%;
  max-width: 560px;
}

/* Píldora sobre el color corporativo, como en los visores SAIH. */
.gb-app-search :deep(.gb-control-box) {
  height: 40px;
  border-color: transparent;
  border-radius: var(--gb-radius-full, 9999px);
}
</style>
