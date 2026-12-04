<template>
  <div class="gb-app-panel-header">
    <h2 class="gb-app-panel-header__title">{{ props.title }}</h2>
    <button
      type="button"
      class="gb-app-panel-header__close"
      :aria-label="props.closeLabel ?? t('layout.closePanel')"
      :title="props.closeLabel ?? t('layout.closePanel')"
      @click="emit('close')"
    >
      <GBIcon :path="props.direction === 'down' ? ICONS.arrowDown : ICONS.arrowLeft" :size="22" />
    </button>
  </div>
</template>

<script setup lang="ts">
import { useLocale } from '@/core/composables/useLocale'
import type { AppPanelHeaderEmits, AppPanelHeaderProps } from '@/layout/types/AppPanelHeaderProps'
import { ICONS } from '@/core/icons/icons'
import GBIcon from '@/core/components/GBIcon.vue'

/**
 * Cabecera de un panel de sección: título y botón redondo para cerrarlo,
 * con una flecha hacia donde se va el panel (izquierda en escritorio, abajo
 * en móvil). Va dentro del slot `section` de `GBAppShell`, que da `close` y
 * `mobile`.
 *
 * @example
 * ```vue
 * <template #section="{ section, close, mobile }">
 *   <GBAppPanelHeader :title="section.label" :direction="mobile ? 'down' : 'left'" @close="close" />
 * </template>
 * ```
 */
const props = withDefaults(defineProps<AppPanelHeaderProps>(), {
  direction: 'left',
  closeLabel: undefined,
})

const emit = defineEmits<AppPanelHeaderEmits>()
const { t } = useLocale()
</script>

<style scoped lang="scss">
.gb-app-panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--gb-space-3, 12px);
  padding: var(--gb-space-4, 16px);
}

.gb-app-panel-header__title {
  margin: 0;
  font-size: var(--gb-font-size-xl, 1.5rem);
  font-weight: var(--gb-font-weight-bold, 700);
  line-height: var(--gb-line-height-tight, 1.25);
  color: var(--gb-app-panel-text, light-dark(#0f172a, #f1f5f9));
}

.gb-app-panel-header__close {
  display: grid;
  place-items: center;
  flex: none;
  width: 36px;
  height: 36px;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: var(--gb-app-chrome, #1d283a);
  color: var(--gb-app-chrome-text, #ffffff);
  cursor: pointer;
}

.gb-app-panel-header__close:focus-visible {
  outline: none;
  box-shadow: var(--gb-focus-ring, 0 0 0 2px #2563eb);
}
</style>
