<template>
  <aside
    :id="props.id"
    class="gb-app-bottom-sheet"
    :class="{
      'gb-app-bottom-sheet--open': props.open,
      'gb-app-bottom-sheet--expanded': isExpanded,
    }"
    :style="{ '--gb-app-bottom-sheet-height': props.height }"
    :aria-label="props.label"
    :inert="!props.open || undefined"
  >
    <button
      type="button"
      class="gb-app-bottom-sheet__handle"
      :aria-label="isExpanded ? t('layout.collapseSheet') : t('layout.expandSheet')"
      :aria-expanded="isExpanded"
      @click="setExpanded(!isExpanded)"
    >
      <span aria-hidden="true" />
    </button>
    <div class="gb-app-bottom-sheet__content"><slot /></div>
  </aside>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { useLocale } from '@/core/composables/useLocale'
import type { AppBottomSheetEmits, AppBottomSheetProps } from '@/layout/types/AppPanelsProps'

/**
 * Panel móvil que sube desde abajo (el `MobileBottomDrawer` de los visores
 * SAIH): ocupa `height` de alto y un asa arriba lo amplía a toda la altura
 * (`v-model:expanded`). Al cerrarse, vuelve a su altura. Cerrado, es inerte.
 *
 * Funciona aunque no se enlace `expanded`: el estado vive aquí y se emite;
 * si el proyecto lo pasa, manda la prop.
 *
 * Es una pieza de `GBAppShell` en móvil; se puede usar sola dentro de un
 * contenedor con `position: relative`.
 *
 * @example
 * ```vue
 * <GBAppBottomSheet :open="seccion !== null" label="Capas"><PanelCapas /></GBAppBottomSheet>
 * ```
 */
const props = withDefaults(defineProps<AppBottomSheetProps>(), {
  expanded: undefined,
  height: '60%',
  label: undefined,
  id: undefined,
})

const emit = defineEmits<AppBottomSheetEmits>()
const { t } = useLocale()

const isExpanded = ref(props.expanded ?? false)
watch(
  () => props.expanded,
  (value) => (isExpanded.value = value ?? false),
)
watch(
  () => props.open,
  (open) => {
    if (!open && isExpanded.value) setExpanded(false)
  },
)

function setExpanded(value: boolean): void {
  isExpanded.value = value
  emit('update:expanded', value)
}
</script>

<style scoped lang="scss">
.gb-app-bottom-sheet {
  --gb-app-sheet-transition: var(--gb-app-transition, 0.2s cubic-bezier(0.4, 0, 0.2, 1));
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 1;
  display: flex;
  flex-direction: column;
  height: var(--gb-app-bottom-sheet-height);
  border-radius: var(--gb-radius-lg, 12px) var(--gb-radius-lg, 12px) 0 0;
  background: var(--gb-app-panel-bg, light-dark(#e7e7e7, #212121));
  color: var(--gb-app-panel-text, light-dark(#0f172a, #f1f5f9));
  box-shadow: var(--gb-shadow-lg, 0 10px 30px rgba(0, 0, 0, 0.2));
  transform: translateY(100%);
  visibility: hidden;
  transition:
    transform var(--gb-app-sheet-transition),
    height var(--gb-app-sheet-transition),
    visibility 0s linear 0.2s;
}

.gb-app-bottom-sheet--open {
  transform: none;
  visibility: visible;
  transition:
    transform var(--gb-app-sheet-transition),
    height var(--gb-app-sheet-transition);
}

.gb-app-bottom-sheet--expanded {
  height: 100%;
  border-radius: 0;
}

.gb-app-bottom-sheet__handle {
  display: grid;
  flex: none;
  place-items: center;
  width: 100%;
  height: 24px;
  padding: 0;
  border: none;
  background: transparent;
  cursor: pointer;
}

.gb-app-bottom-sheet__handle span {
  width: 40px;
  height: 4px;
  border-radius: 2px;
  background: var(--gb-color-text-muted, light-dark(#64748b, #94a3b8));
}

.gb-app-bottom-sheet__handle:focus-visible {
  outline: none;
  box-shadow: inset var(--gb-focus-ring, 0 0 0 2px #2563eb);
}

.gb-app-bottom-sheet__content {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
}

@media (prefers-reduced-motion: reduce) {
  .gb-app-bottom-sheet {
    --gb-app-sheet-transition: 0s;
  }
}
</style>
