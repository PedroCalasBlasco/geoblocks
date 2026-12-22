<template>
  <button
    type="button"
    class="gb-app-bar-button"
    :aria-label="props.label"
    :title="props.label"
    :aria-expanded="props.expanded"
    :aria-controls="props.controls"
  >
    <GBIcon :icon="props.icon" />
  </button>
</template>

<script setup lang="ts">
import GBIcon from '@/core/components/GBIcon.vue'
import type { AppBarButtonProps } from '@/layout/types/AppShellPartsProps'

/**
 * Botón redondo de icono para la barra corporativa de `GBAppShell` (menú,
 * buscador móvil): los colores salen de `--gb-app-chrome*`, iguales en los
 * dos temas. Pieza interna del shell; no se exporta.
 *
 * @example
 * ```vue
 * <GBAppBarButton :icon="ICONS.menu" :label="t('layout.menu')" :expanded="abierto" @click="..." />
 * ```
 */
const props = withDefaults(defineProps<AppBarButtonProps>(), {
  expanded: undefined,
  controls: undefined,
})
</script>

<style scoped lang="scss">
.gb-app-bar-button {
  display: grid;
  flex: none;
  place-items: center;
  width: 40px;
  height: 40px;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: transparent;
  color: var(--gb-app-chrome-text, #ffffff);
  cursor: pointer;

  &:hover {
    background: var(--gb-app-chrome-active, rgba(255, 255, 255, 0.16));
  }

  &:focus-visible {
    outline: 2px solid var(--gb-app-chrome-text, #ffffff);
    outline-offset: 2px;
  }
}
</style>
