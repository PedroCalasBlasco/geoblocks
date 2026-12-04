<template>
  <nav
    class="gb-app-rail"
    :style="{ width: `${props.width}px` }"
    :aria-label="t('layout.sections')"
  >
    <ul
      v-for="group in groups"
      :key="group.id"
      class="gb-app-rail__group"
      :class="{ 'gb-app-rail__group--bottom': group.id === 'bottom' }"
    >
      <li v-for="section in group.sections" :key="section.id">
        <!-- Deshabilitada con aria-disabled (no disabled): sigue enfocable y con su tooltip. -->
        <button
          type="button"
          class="gb-app-rail__item"
          :class="{
            'gb-app-rail__item--active': section.id === props.activeSection,
            'gb-app-rail__item--disabled': section.disabled,
          }"
          :aria-label="sectionLabel(section, t)"
          :title="sectionTooltip(section)"
          :aria-pressed="section.id === props.activeSection"
          :aria-disabled="section.disabled || undefined"
          :aria-controls="props.controls"
          @click="!section.disabled && emit('toggle', section.id)"
        >
          <GBIcon :icon="section.icon" />
          <span v-if="hasBadge(section)" class="gb-app-rail__badge" aria-hidden="true">
            {{ section.badge }}
          </span>
        </button>
      </li>
    </ul>
  </nav>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useLocale } from '@/core/composables/useLocale'
import type { AppRailEmits, AppRailProps } from '@/layout/types/AppRailProps'
import GBIcon from '@/core/components/GBIcon.vue'
import { hasBadge, sectionLabel, sectionTooltip } from '@/layout/utils/sections'

/**
 * Barra vertical de iconos con el color corporativo: una sección por
 * icono, en dos grupos (arriba y abajo del todo). Pulsar un icono emite
 * `toggle`; quien la usa decide si abre la sección o la cierra (lo hace
 * `GBAppShell`).
 *
 * Cada icono lleva el nombre de su sección como tooltip y nombre accesible,
 * y `aria-pressed` indica cuál está abierta.
 *
 * @example
 * ```vue
 * <GBAppRail :sections="secciones" :active-section="activa" @toggle="alternar" />
 * ```
 */
const props = withDefaults(defineProps<AppRailProps>(), {
  activeSection: null,
  width: 56,
  controls: undefined,
})

const emit = defineEmits<AppRailEmits>()
const { t } = useLocale()

const visible = computed(() => props.sections.filter((section) => !section.hidden))
const groups = computed(() => [
  { id: 'top', sections: visible.value.filter((section) => section.position !== 'bottom') },
  { id: 'bottom', sections: visible.value.filter((section) => section.position === 'bottom') },
])
</script>

<style scoped lang="scss">
.gb-app-rail {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  flex: none;
  box-sizing: border-box;
  height: 100%;
  gap: var(--gb-space-2, 8px);
  padding: var(--gb-space-2, 8px) 0;
  /* Muchas secciones en una pantalla baja: la barra se desplaza en vez de cortarlas. */
  overflow-x: hidden;
  overflow-y: auto;
  scrollbar-width: none;
  background: var(--gb-app-chrome, #1d283a);
  color: var(--gb-app-chrome-text-muted, rgba(255, 255, 255, 0.72));

  &__group {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--gb-space-2, 8px);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  &__item {
    display: grid;
    place-items: center;
    width: 40px;
    height: 40px;
    padding: 0;
    border: none;
    border-radius: var(--gb-radius-sm, 4px);
    background: transparent;
    color: inherit;
    cursor: pointer;
    transition: background-color 0.15s ease;
    /* Para colocar el contador en su esquina. */
    position: relative;

    &:not(.gb-app-rail__item--disabled):hover,
    &--active {
      background: var(--gb-app-chrome-active, rgba(255, 255, 255, 0.16));
      color: var(--gb-app-chrome-text, #ffffff);
    }

    &--disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }
  }

  /* Contador en la esquina del icono, con el color de aviso (y siempre con su número). */
  &__badge {
    position: absolute;
    top: 2px;
    right: 2px;
    min-width: 16px;
    height: 16px;
    padding: 0 4px;
    box-sizing: border-box;
    border-radius: var(--gb-radius-full, 9999px);
    background: var(--gb-color-danger, light-dark(#dc2626, #f87171));
    color: var(--gb-color-danger-contrast, light-dark(#ffffff, #0f172a));
    font-size: 10px;
    font-weight: var(--gb-font-weight-bold, 700);
    line-height: 16px;
    text-align: center;
  }

  /* Sobre el color corporativo, el anillo de foco es del color del texto (el azul no contrasta). */
  &__item:focus-visible {
    outline: 2px solid var(--gb-app-chrome-text, #ffffff);
    outline-offset: 2px;
  }
}
</style>
