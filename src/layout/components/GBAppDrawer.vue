<template>
  <div
    class="gb-app-drawer"
    :class="[`gb-app-drawer--${props.mode}`, { 'gb-app-drawer--open': props.open }]"
    :style="{ '--gb-app-drawer-width': `${props.width}px` }"
  >
    <aside
      :id="props.id"
      class="gb-app-drawer__panel"
      :aria-label="props.label"
      :inert="!props.open || undefined"
    >
      <slot />
    </aside>
  </div>
</template>

<script setup lang="ts">
import type { AppDrawerProps } from '@/layout/types/AppPanelsProps'

/**
 * Panel de sección de escritorio (el `SecondaryDrawer` de los visores
 * SAIH): junto a la barra de iconos, se abre ensanchándose y **empuja** el
 * contenido en vez de taparlo. Con `mode="overlay"` entra igual pero
 * **encima** del contenido, que no se mueve. Cerrado, es inerte, pero
 * mantiene su contenido para que no desaparezca de golpe mientras sale.
 *
 * Es una pieza de `GBAppShell`, que la abre y la cierra; se puede usar
 * sola en un layout propio (dentro de una fila flex).
 *
 * @example
 * ```vue
 * <div style="display: flex">
 *   <GBAppRail :sections="secciones" :active-section="seccion" @toggle="alternar" />
 *   <GBAppDrawer :open="seccion !== null" label="Capas"><PanelCapas /></GBAppDrawer>
 *   <main style="flex: 1"><GBMap ... /></main>
 * </div>
 * ```
 */
const props = withDefaults(defineProps<AppDrawerProps>(), {
  width: 320,
  mode: 'push',
  label: undefined,
  id: undefined,
})
</script>

<style scoped lang="scss">
.gb-app-drawer {
  position: relative;
  flex: none;
  width: 0;
  overflow: hidden;
  transition: width var(--gb-app-transition, 0.2s cubic-bezier(0.4, 0, 0.2, 1));

  &--open {
    width: var(--gb-app-drawer-width);
  }

  /* El contenido mide siempre lo mismo y se descubre al ensancharse el marco. */
  &__panel {
    position: absolute;
    top: 0;
    right: 0;
    bottom: 0;
    width: var(--gb-app-drawer-width);
    overflow-y: auto;
    background: var(--gb-app-panel-bg, light-dark(#e7e7e7, #212121));
    color: var(--gb-app-panel-text, light-dark(#0f172a, #f1f5f9));
  }

  /*
   * Encima del contenido: el marco no ocupa sitio (ancho 0) y el panel sale de
   * él hacia la derecha. Se desliza igual que al empujar: se desplaza y a la vez
   * se recorta por el borde del marco, así no asoma por debajo de la barra de
   * iconos. El recorte deja ver la sombra a la derecha.
   */

  &--overlay {
    z-index: 1;
    overflow: visible;
    transition: none;

    &.gb-app-drawer--open {
      width: 0;
    }

    & .gb-app-drawer__panel {
      right: auto;
      left: 0;
      box-shadow: var(--gb-shadow-lg, 0 10px 30px rgba(0, 0, 0, 0.2));
      transform: translateX(-100%);
      clip-path: inset(0 0 0 100%);
      transition:
        transform var(--gb-app-transition, 0.2s cubic-bezier(0.4, 0, 0.2, 1)),
        clip-path var(--gb-app-transition, 0.2s cubic-bezier(0.4, 0, 0.2, 1));
    }

    &.gb-app-drawer--open .gb-app-drawer__panel {
      transform: none;
      clip-path: inset(0 -40px 0 0);
    }
  }
}

@media (prefers-reduced-motion: reduce) {
  .gb-app-drawer,
  .gb-app-drawer--overlay .gb-app-drawer__panel {
    transition: none;
  }
}
</style>
