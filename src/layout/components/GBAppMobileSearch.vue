<template>
  <div class="gb-app-mobile-search">
    <div class="gb-app-mobile-search__field"><slot /></div>
    <GBAppBarButton :icon="ICONS.close" :label="t('layout.closeSearch')" @click="emit('close')" />
  </div>
</template>

<script setup lang="ts">
import GBAppBarButton from './GBAppBarButton.vue'
import { useLocale } from '@/core/composables/useLocale'
import type { AppMobileSearchEmits } from '@/layout/types/AppShellPartsProps'
import { ICONS } from '@/core/icons/icons'

/**
 * Buscador móvil de `GBAppShell`: tapa la barra (que en móvil va abajo) con
 * el campo del slot y un botón para cerrarlo. Pieza interna del shell; no se
 * exporta.
 *
 * @example
 * ```vue
 * <GBAppMobileSearch v-if="buscando" @close="buscando = false"><GBAppSearch /></GBAppMobileSearch>
 * ```
 */
const emit = defineEmits<AppMobileSearchEmits>()
const { t } = useLocale()
</script>

<style scoped lang="scss">
.gb-app-mobile-search {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 5;
  display: flex;
  align-items: center;
  gap: var(--gb-space-2, 8px);
  padding: var(--gb-space-2, 8px) var(--gb-space-3, 12px);
  background: var(--gb-app-chrome, #1d283a);

  &__field {
    flex: 1 1 auto;
    min-width: 0;
  }
}
</style>
