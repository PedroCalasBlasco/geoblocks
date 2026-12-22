<template>
  <GBAppBottomSheet :id="props.id" :open="props.open" :label="label">
    <template v-if="props.content === 'bottom'">
      <div class="gb-app-shell-sheet__header">
        <div class="gb-app-shell-sheet__heading">
          <slot name="bottom-header" v-bind="bottomSlotProps">
            <h2 class="gb-app-shell-sheet__title">{{ bottomLabel }}</h2>
          </slot>
        </div>
        <button
          v-if="props.bottomCloseButton"
          type="button"
          class="gb-app-shell-sheet__close"
          :aria-label="t('layout.closeBottomPanel')"
          :title="t('layout.closeBottomPanel')"
          @click="emit('close-bottom')"
        >
          <GBIcon :icon="ICONS.arrowDown" :size="22" />
        </button>
      </div>
      <slot name="bottom" v-bind="bottomSlotProps" />
    </template>
    <slot v-else-if="props.content === 'section'" name="section" />
  </GBAppBottomSheet>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import GBIcon from '@/core/components/GBIcon.vue'
import GBAppBottomSheet from './GBAppBottomSheet.vue'
import { useLocale } from '@/core/composables/useLocale'
import type { AppBottomPanelSlotProps } from '@/layout/types/AppPanelsProps'
import type { AppShellSheetEmits, AppShellSheetProps } from '@/layout/types/AppShellPartsProps'
import { ICONS } from '@/core/icons/icons'

/**
 * Bottom sheet móvil de `GBAppShell`, compartido por las secciones y el
 * panel inferior (`content`). La sección trae su propia cabecera en el slot;
 * el panel inferior la recibe de aquí, como en escritorio: su título (o el
 * slot `bottom-header`) y el botón de cerrar, con la flecha hacia abajo.
 * Pieza interna del shell; no se exporta.
 *
 * @example
 * ```vue
 * <GBAppShellSheet id="panel" :open="abierto" content="bottom" :bottom-close-button="true">
 *   <template #bottom><TablaEstaciones /></template>
 * </GBAppShellSheet>
 * ```
 */
const props = withDefaults(defineProps<AppShellSheetProps>(), {
  sectionLabel: undefined,
  bottomLabel: undefined,
})

const emit = defineEmits<AppShellSheetEmits>()

defineSlots<{
  /** Contenido de la sección. */
  section?: () => unknown
  /** Contenido del panel inferior. */
  bottom?: (props: AppBottomPanelSlotProps) => unknown
  /** Cabecera propia del panel inferior, en lugar del título. */
  'bottom-header'?: (props: AppBottomPanelSlotProps) => unknown
}>()

const { t } = useLocale()

const bottomLabel = computed(() => props.bottomLabel ?? t('layout.bottomPanel'))
const label = computed(() => (props.content === 'bottom' ? bottomLabel.value : props.sectionLabel))
// En móvil el panel inferior no se pliega: el sheet tiene su propia asa para ampliarse.
const bottomSlotProps = computed<AppBottomPanelSlotProps>(() => ({
  collapsed: false,
  close: () => emit('close-bottom'),
}))
</script>

<style scoped lang="scss">
.gb-app-shell-sheet {
  &__header {
    display: flex;
    align-items: center;
    gap: var(--gb-space-3, 12px);
    padding: var(--gb-space-2, 8px) var(--gb-space-4, 16px) var(--gb-space-3, 12px);
  }

  &__heading {
    flex: 1 1 auto;
    min-width: 0;
  }

  &__title {
    margin: 0;
    font-size: var(--gb-font-size-xl, 1.5rem);
    font-weight: var(--gb-font-weight-bold, 700);
    line-height: var(--gb-line-height-tight, 1.25);
    color: var(--gb-app-panel-text, light-dark(#0f172a, #f1f5f9));
  }

  /* Igual que el de `GBAppPanelHeader`, que llevan las secciones en móvil. */
  &__close {
    display: grid;
    flex: none;
    place-items: center;
    width: 36px;
    height: 36px;
    padding: 0;
    border: none;
    border-radius: 50%;
    background: var(--gb-app-chrome, #1d283a);
    color: var(--gb-app-chrome-text, #ffffff);
    cursor: pointer;

    &:focus-visible {
      outline: none;
      box-shadow: var(--gb-focus-ring, 0 0 0 2px #2563eb);
    }
  }
}
</style>
