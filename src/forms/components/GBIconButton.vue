<template>
  <GBButton
    class="gb-icon-button"
    :class="{ 'gb-icon-button--pressed': props.pressed }"
    :variant="props.variant"
    :size="props.size"
    :type="props.type"
    :icon="props.icon"
    :loading="props.loading"
    :disabled="props.disabled"
    :theme="props.theme"
    :aria-label="props.label"
    :title="props.label"
    :aria-pressed="props.pressed"
    @click="handleClick"
  >
    <template v-if="$slots.icon" #icon><slot name="icon" /></template>
  </GBButton>
</template>

<script setup lang="ts">
import type { IconButtonEmits, IconButtonProps } from '@/forms/types/IconButtonProps'
import GBButton from './GBButton.vue'

/**
 * Botón cuadrado solo con icono (cerrar, filtros, acciones de una barra de
 * herramientas). Como no tiene texto, `label` es obligatorio: es su nombre
 * accesible y su tooltip nativo.
 *
 * El icono es un trazado (`icon`) o, con el slot `icon`, un SVG propio.
 *
 * Con `pressed` actúa de interruptor (`aria-pressed`) y se usa con
 * `v-model:pressed`: es controlado, solo emite el estado nuevo.
 *
 * @example
 * ```vue
 * <GBIconButton :icon="mdiFilter" label="Filtros" v-model:pressed="filtrosVisibles" />
 * ```
 */
const props = withDefaults(defineProps<IconButtonProps>(), {
  icon: undefined,
  variant: 'ghost',
  size: 'md',
  type: 'button',
  pressed: undefined,
  theme: undefined,
})

const emit = defineEmits<IconButtonEmits>()

function handleClick(event: MouseEvent): void {
  emit('click', event)
  if (props.pressed !== undefined) emit('update:pressed', !props.pressed)
}
</script>

<style scoped lang="scss">
/* Doble clase: gana a la variante de GBButton sea cual sea el orden de las hojas. */
.gb-icon-button.gb-icon-button--pressed {
  --gb-button-bg: color-mix(
    in srgb,
    var(--gb-color-primary, light-dark(#2563eb, #60a5fa)) 18%,
    transparent
  );
  --gb-button-fg: var(--gb-color-primary, light-dark(#2563eb, #60a5fa));
}
</style>
