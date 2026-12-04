<template>
  <button
    class="gb-button"
    :class="[
      `gb-button--${props.variant}`,
      `gb-button--${props.size}`,
      theme && `gb-button--${theme}`,
      {
        'gb-button--block': props.block,
        'gb-button--loading': props.loading,
        'gb-button--icon-only': iconOnly,
      },
    ]"
    :type="props.type"
    :disabled="props.disabled"
    :aria-busy="props.loading || undefined"
    :aria-disabled="props.loading || undefined"
    @click="handleClick"
  >
    <span class="gb-button__content">
      <template v-if="hasIcon && props.iconPosition === 'start'">
        <slot name="icon"><GBIcon class="gb-button__icon" :icon="props.icon" /></slot>
      </template>
      <span v-if="slots.default" class="gb-button__label"><slot /></span>
      <template v-if="hasIcon && props.iconPosition === 'end'">
        <slot name="icon"><GBIcon class="gb-button__icon" :icon="props.icon" /></slot>
      </template>
    </span>
    <span v-if="props.loading" class="gb-button__spinner">
      <span class="gb-button__sr-only">{{ t('forms.loading') }}</span>
    </span>
  </button>
</template>

<script setup lang="ts">
import { computed, useSlots } from 'vue'
import GBIcon from '@/core/components/GBIcon.vue'
import { useLocale } from '@/core/composables/useLocale'
import { useResolvedTheme } from '@/core/composables/useTheme'
import type { ButtonEmits, ButtonProps } from '@/forms/types/ButtonProps'

/**
 * Botón de la librería: `<button>` nativo con las variantes `primary`,
 * `secondary`, `ghost` y `danger`, tres tamaños, icono opcional y estado de
 * carga. Los colores salen de los tokens (`--gb-color-primary`,
 * `--gb-color-danger`...), así que sigue el tema y la marca del proyecto.
 *
 * Mientras `loading`, mantiene el foco y el ancho, anuncia `aria-busy` y no
 * emite `click`. Sin texto y con icono, se vuelve cuadrado (para eso está
 * `GBIconButton`, que exige el nombre accesible).
 *
 * @example
 * ```vue
 * <GBButton variant="primary" :icon="mdiContentSave" :loading="guardando" @click="guardar">
 *   Guardar
 * </GBButton>
 * ```
 */
const props = withDefaults(defineProps<ButtonProps>(), {
  variant: 'secondary',
  size: 'md',
  type: 'button',
  icon: undefined,
  iconPosition: 'start',
  theme: undefined,
})

const emit = defineEmits<ButtonEmits>()
const slots = useSlots()
const { t } = useLocale()
const theme = useResolvedTheme(() => props.theme, null)

const hasIcon = computed(() => Boolean(props.icon || slots.icon))
const iconOnly = computed(() => !slots.default && hasIcon.value)

function handleClick(event: MouseEvent): void {
  if (props.disabled || props.loading) {
    event.preventDefault()
    return
  }
  emit('click', event)
}
</script>

<style scoped lang="scss">
.gb-button {
  --gb-button-surface: var(--gb-color-surface, light-dark(#ffffff, #1e293b));
  --gb-button-ring: var(--gb-color-primary, light-dark(#2563eb, #60a5fa));
  --gb-button-height: var(--gb-control-height-md, 36px);
  --gb-button-icon: 18px;
  position: relative;
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  height: var(--gb-button-height);
  min-width: var(--gb-button-height);
  padding: 0 var(--gb-space-3, 12px);
  border: 1px solid var(--gb-button-border);
  border-radius: var(--gb-radius, 8px);
  background-color: var(--gb-button-bg);
  color: var(--gb-button-fg);
  font-family: var(--gb-font-family, system-ui, sans-serif);
  font-size: var(--gb-font-size-sm, 0.875rem);
  font-weight: var(--gb-font-weight-medium, 500);
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  transition:
    background-color 0.15s,
    box-shadow 0.15s;

  &--dark {
    color-scheme: dark;
  }

  &--light {
    color-scheme: light;
  }

  /* ── Variantes ─────────────────────────────────────────────────────── */
  &--primary {
    --gb-button-bg: var(--gb-color-primary, light-dark(#2563eb, #60a5fa));
    --gb-button-fg: var(--gb-color-primary-contrast, light-dark(#ffffff, #0f172a));
    --gb-button-border: transparent;
  }

  &--secondary {
    --gb-button-bg: var(--gb-color-surface, light-dark(#ffffff, #1e293b));
    --gb-button-fg: var(--gb-color-text, light-dark(#0f172a, #f1f5f9));
    --gb-button-border: var(--gb-color-border, light-dark(#cbd5e1, #475569));
  }

  &--ghost {
    --gb-button-bg: transparent;
    /* El color del contenedor: sirve igual en un panel que en la barra corporativa. */
    --gb-button-fg: currentColor;
    --gb-button-border: transparent;
  }

  &--danger {
    --gb-button-bg: var(--gb-color-danger, light-dark(#dc2626, #f87171));
    --gb-button-fg: var(--gb-color-danger-contrast, light-dark(#ffffff, #0f172a));
    --gb-button-border: transparent;
  }

  /* Hover y pulsado: el fondo se mezcla con el color del texto, así oscurece
   en claro y aclara en oscuro sin un token por estado. */
  &:not(:disabled, .gb-button--loading):hover {
    background-color: color-mix(in srgb, var(--gb-button-bg) 88%, currentColor);
  }

  &:not(:disabled, .gb-button--loading):active {
    background-color: color-mix(in srgb, var(--gb-button-bg) 78%, currentColor);
  }

  /* Anillo separado del botón por la superficie: sobre un botón primary, el
   anillo pegado (--gb-focus-ring) no se distinguiría de su fondo. */
  &:focus-visible {
    outline: 2px solid transparent;
    box-shadow:
      0 0 0 2px var(--gb-button-surface),
      0 0 0 4px var(--gb-button-ring);
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  &--loading {
    cursor: progress;
  }

  /* ── Tamaños ───────────────────────────────────────────────────────── */
  &--sm {
    --gb-button-height: var(--gb-control-height-sm, 28px);
    --gb-button-icon: 16px;
    padding: 0 var(--gb-space-2, 8px);
    font-size: var(--gb-font-size-xs, 0.75rem);
  }

  &--lg {
    --gb-button-height: var(--gb-control-height-lg, 44px);
    --gb-button-icon: 20px;
    padding: 0 var(--gb-space-4, 16px);
    font-size: var(--gb-font-size-md, 1rem);
  }

  &--icon-only {
    width: var(--gb-button-height);
    padding: 0;
  }

  &--block {
    display: flex;
    width: 100%;
  }

  /* ── Contenido ─────────────────────────────────────────────────────── */
  &__content {
    display: inline-flex;
    gap: var(--gb-space-2, 8px);
    align-items: center;
    min-width: 0;
  }

  &--loading .gb-button__content {
    visibility: hidden;
  }

  &__label {
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__icon {
    width: var(--gb-button-icon);
    height: var(--gb-button-icon);
  }

  &__spinner {
    position: absolute;
    inset: 0;
    margin: auto;
    width: var(--gb-button-icon);
    height: var(--gb-button-icon);
    box-sizing: border-box;
    border: 2px solid currentColor;
    border-right-color: transparent;
    border-radius: 50%;
    animation: gb-button-spin 0.7s linear infinite;
  }
}

@media (prefers-reduced-motion: reduce) {
  .gb-button__spinner {
    animation-duration: 2s;
  }
}

@keyframes gb-button-spin {
  to {
    transform: rotate(360deg);
  }
}

.gb-button__sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
</style>
