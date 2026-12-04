<template>
  <header
    class="gb-app-top-bar"
    :class="`gb-app-top-bar--${props.position}`"
    :style="{ height: `${props.height}px` }"
  >
    <slot name="start" />
    <div v-if="$slots.brand" class="gb-app-top-bar__brand"><slot name="brand" /></div>
    <div v-if="$slots.search" class="gb-app-top-bar__search"><slot name="search" /></div>
    <div class="gb-app-top-bar__spacer" />
    <div v-if="$slots.actions" class="gb-app-top-bar__actions"><slot name="actions" /></div>
  </header>
</template>

<script setup lang="ts">
import type { AppTopBarProps } from '@/layout/types/AppTopBarProps'

/**
 * Barra superior de la aplicación con el color corporativo
 * (`--gb-app-chrome`): marca a la izquierda, buscador, y acciones (p. ej.
 * el menú de usuario) a la derecha. En móvil, `GBAppShell` la coloca abajo.
 *
 * Solo pone el marco: su contenido llega por slots.
 *
 * @example
 * ```vue
 * <GBAppTopBar>
 *   <template #brand><img src="/logo.svg" alt="Mi visor" /></template>
 *   <template #search><MiBuscador /></template>
 *   <template #actions><MiMenuUsuario /></template>
 * </GBAppTopBar>
 * ```
 */
const props = withDefaults(defineProps<AppTopBarProps>(), {
  position: 'top',
  height: 64,
})

defineSlots<{
  /** Antes de la marca (p. ej. el botón de menú en móvil). */
  start?: () => unknown
  /** Logos o nombre de la aplicación. */
  brand?: () => unknown
  /** Buscador. */
  search?: () => unknown
  /** A la derecha: menú de usuario, logos secundarios... */
  actions?: () => unknown
}>()
</script>

<style scoped lang="scss">
.gb-app-top-bar {
  display: flex;
  align-items: center;
  gap: var(--gb-space-4, 16px);
  flex: none;
  box-sizing: border-box;
  padding: 0 var(--gb-space-4, 16px);
  background: var(--gb-app-chrome, #1d283a);
  color: var(--gb-app-chrome-text, #ffffff);
  min-width: 0;
}

.gb-app-top-bar--bottom {
  /* En móvil, encima de la barra del sistema (iPhone con "home indicator"). */
  padding-bottom: env(safe-area-inset-bottom, 0px);
  box-sizing: content-box;
}

.gb-app-top-bar__brand,
.gb-app-top-bar__actions {
  display: flex;
  align-items: center;
  gap: var(--gb-space-3, 12px);
  flex: none;
}

.gb-app-top-bar__search {
  flex: 0 1 480px;
  min-width: 0;
}

.gb-app-top-bar__spacer {
  flex: 1 1 0;
}
</style>
