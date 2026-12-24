<template>
  <span
    class="gb-status-badge"
    :class="[`gb-status-badge--${props.level}`, `gb-status-badge--${props.size}`]"
  >
    {{ props.label ?? levelName }}
    <span v-if="props.label" class="gb-status-badge__sr-only">
      ({{ t('detail.levelName', { level: levelName.toLowerCase() }) }})
    </span>
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useLocale } from '@/core/composables/useLocale'
import type { MessageKey } from '@/core/i18n/messages'
import type { StatusBadgeProps } from '@/core/types/StatusBadgeProps'

/**
 * Píldora de un nivel de aviso (normal, amarillo, naranja, rojo) con los
 * colores reservados de los tokens `--gb-alert-*`. Siempre lleva texto: el
 * nombre del nivel o, con `label`, otro texto (un valor) más el nivel
 * oculto para los lectores de pantalla.
 *
 * Vive en `core` porque la usan la ficha (`/detail`) y las celdas de aviso
 * de la tabla (`/table`); `/detail` la sigue exportando. Sus textos
 * conservan las claves `detail.level.*` para no romper las traducciones
 * que ya tengan los proyectos.
 *
 * @example
 * ```vue
 * <GBStatusBadge level="rojo" size="lg" />
 * ```
 */
const props = withDefaults(defineProps<StatusBadgeProps>(), {
  label: undefined,
  size: 'md',
})

const { t } = useLocale()
const levelName = computed(() => t(`detail.level.${props.level}` as MessageKey))
</script>

<style scoped lang="scss">
.gb-status-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  height: 24px;
  padding: 0 var(--gb-space-3, 12px);
  border-radius: var(--gb-radius-sm, 4px);
  font-family: var(--gb-font-family, system-ui, sans-serif);
  font-size: var(--gb-font-size-xs, 0.75rem);
  font-weight: var(--gb-font-weight-semibold, 600);
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.02em;
  white-space: nowrap;

  &--sm {
    height: 20px;
    padding: 0 var(--gb-space-2, 8px);
  }

  &--lg {
    height: 36px;
    min-width: 128px;
    padding: 0 var(--gb-space-4, 16px);
    font-size: var(--gb-font-size-md, 1rem);
    font-weight: var(--gb-font-weight-bold, 700);
  }

  &--normal {
    background-color: var(--gb-alert-normal, #43a047);
    color: var(--gb-alert-normal-text, #1a1a1a);
  }

  &--amarillo {
    background-color: var(--gb-alert-amarillo, #ffd54f);
    color: var(--gb-alert-amarillo-text, #2f2f2f);
  }

  &--naranja {
    background-color: var(--gb-alert-naranja, #fb8c00);
    color: var(--gb-alert-naranja-text, #1a1a1a);
  }

  &--rojo {
    background-color: var(--gb-alert-rojo, #d32f2f);
    color: var(--gb-alert-rojo-text, #ffffff);
  }

  &__sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
}
</style>
