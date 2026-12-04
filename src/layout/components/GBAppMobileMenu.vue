<template>
  <div v-if="props.open" class="gb-app-mobile-menu__backdrop" @click="emit('update:open', false)" />
  <nav
    :id="props.id"
    class="gb-app-mobile-menu"
    :class="{ 'gb-app-mobile-menu--open': props.open }"
    :aria-label="t('layout.sections')"
    :inert="!props.open || undefined"
  >
    <ul class="gb-app-mobile-menu__list">
      <li v-for="section in visibleSections" :key="section.id">
        <button
          type="button"
          class="gb-app-mobile-menu__item"
          :class="{
            'gb-app-mobile-menu__item--active': section.id === props.activeSection,
            'gb-app-mobile-menu__item--disabled': section.disabled,
          }"
          :aria-label="sectionLabel(section, t)"
          :title="section.tooltip"
          :aria-pressed="section.id === props.activeSection"
          :aria-disabled="section.disabled || undefined"
          @click="!section.disabled && emit('select', section.id)"
        >
          <GBIcon :icon="section.icon" />
          <span class="gb-app-mobile-menu__text">
            {{ section.label }}
            <small
              v-if="section.disabled && section.disabledReason"
              class="gb-app-mobile-menu__reason"
            >
              {{ section.disabledReason }}
            </small>
          </span>
          <span v-if="hasBadge(section)" class="gb-app-mobile-menu__badge" aria-hidden="true">
            {{ section.badge }}
          </span>
        </button>
      </li>
    </ul>
  </nav>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import GBIcon from '@/core/components/GBIcon.vue'
import { hasBadge, orderedSections, sectionLabel } from '@/layout/utils/sections'
import { useLocale } from '@/core/composables/useLocale'
import type { AppMobileMenuEmits, AppMobileMenuProps } from '@/layout/types/AppPanelsProps'

/**
 * Menú de secciones del móvil (el `mobile-navigation-menu` de los visores
 * SAIH): sube desde abajo, encima de la barra, con el color corporativo, y
 * un fondo transparente que lo cierra al tocar fuera (`v-model:open`).
 * Cada sección es un botón con `aria-pressed` si es la abierta.
 *
 * Emite `select` con la sección elegida; quien lo usa decide si se cierra
 * (`GBAppShell` lo cierra y abre la sección). Cerrado, es inerte.
 *
 * @example
 * ```vue
 * <GBAppMobileMenu
 *   v-model:open="menu"
 *   :sections="secciones"
 *   :active-section="seccion"
 *   @select="(id) => { menu = false; seccion = id }"
 * />
 * ```
 */
const props = withDefaults(defineProps<AppMobileMenuProps>(), {
  activeSection: null,
  id: undefined,
})

const emit = defineEmits<AppMobileMenuEmits>()
const { t } = useLocale()
/** Visibles, con las de abajo (ajustes, mapas base...) al final, como en la barra de iconos. */
const visibleSections = computed(() => orderedSections(props.sections))
</script>

<style scoped lang="scss">
.gb-app-mobile-menu__backdrop {
  position: absolute;
  inset: 0;
  z-index: 3;
}

.gb-app-mobile-menu {
  --gb-app-menu-transition: var(--gb-app-transition, 0.2s cubic-bezier(0.4, 0, 0.2, 1));
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 4;
  max-height: 100%;
  overflow-y: auto;
  background: var(--gb-app-chrome, #1d283a);
  color: var(--gb-app-chrome-text, #ffffff);
  box-shadow: var(--gb-shadow-md, 0 4px 12px rgba(0, 0, 0, 0.2));
  transform: translateY(100%);
  visibility: hidden;
  transition:
    transform var(--gb-app-menu-transition),
    visibility 0s linear 0.2s;
}

.gb-app-mobile-menu--open {
  transform: none;
  visibility: visible;
  transition: transform var(--gb-app-menu-transition);
}

.gb-app-mobile-menu__list {
  margin: 0;
  padding: var(--gb-space-2, 8px);
  list-style: none;
}

.gb-app-mobile-menu__item {
  display: flex;
  gap: var(--gb-space-4, 16px);
  align-items: center;
  width: 100%;
  min-height: 48px;
  padding: 0 var(--gb-space-3, 12px);
  border: none;
  border-radius: var(--gb-radius-sm, 4px);
  background: transparent;
  color: inherit;
  font: inherit;
  font-weight: var(--gb-font-weight-semibold, 600);
  text-align: left;
  cursor: pointer;
}

.gb-app-mobile-menu__item:not(.gb-app-mobile-menu__item--disabled):hover,
.gb-app-mobile-menu__item--active {
  background: var(--gb-app-chrome-active, rgba(255, 255, 255, 0.16));
}

.gb-app-mobile-menu__item--disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.gb-app-mobile-menu__text {
  display: flex;
  flex: 1;
  flex-direction: column;
}

.gb-app-mobile-menu__reason {
  font-size: var(--gb-font-size-xs, 0.75rem);
  font-weight: var(--gb-font-weight-regular, 400);
  color: var(--gb-app-chrome-text-muted, rgba(255, 255, 255, 0.72));
}

.gb-app-mobile-menu__badge {
  min-width: 20px;
  height: 20px;
  padding: 0 6px;
  box-sizing: border-box;
  border-radius: var(--gb-radius-full, 9999px);
  background: var(--gb-color-danger, light-dark(#dc2626, #f87171));
  color: var(--gb-color-danger-contrast, light-dark(#ffffff, #0f172a));
  font-size: var(--gb-font-size-xs, 0.75rem);
  font-weight: var(--gb-font-weight-bold, 700);
  line-height: 20px;
  text-align: center;
}

.gb-app-mobile-menu__item:focus-visible {
  outline: 2px solid var(--gb-app-chrome-text, #ffffff);
  outline-offset: -2px;
}

@media (prefers-reduced-motion: reduce) {
  .gb-app-mobile-menu {
    --gb-app-menu-transition: 0s;
  }
}
</style>
