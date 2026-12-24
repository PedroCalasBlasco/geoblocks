<template>
  <span
    ref="handle"
    class="gb-table-column-resizer"
    :class="{ 'gb-table-column-resizer--dragging': isDragging }"
    role="separator"
    aria-orientation="vertical"
    tabindex="0"
    :aria-label="t('table.resizeColumn', { column: props.label })"
    :aria-valuenow="Math.round(props.width)"
    :aria-valuemin="props.minWidth"
    @pointerdown="handlePointerDown"
    @pointermove="handlePointerMove"
    @pointerup="handlePointerUp"
    @pointercancel="handlePointerUp"
    @keydown="handleKeydown"
    @dblclick="emit('resize', null)"
    @click.stop
  />
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useLocale } from '@/core/composables/useLocale'
import type {
  TableColumnResizerEmits,
  TableColumnResizerProps,
} from '@/table/types/TableColumnResizerProps'

/**
 * Tirador en el borde de una cabecera para cambiar el ancho de su columna:
 * se arrastra con el ratón o el dedo, o se mueve con ←/→ (Mayús, en pasos
 * más largos) e Inicio (el mínimo). Doble clic vuelve al ancho automático.
 * Es un separador enfocable (`role="separator"` con `aria-valuenow`). Pieza
 * interna de la tabla; no se exporta.
 *
 * @example
 * ```vue
 * <GBTableColumnResizer label="Caudal" :width="120" :min-width="64" @resize="ajustar" />
 * ```
 */

/** Px por pulsación de ←/→, y con Mayús. */
const KEY_STEP = 16
const KEY_STEP_LARGE = 64

const props = defineProps<TableColumnResizerProps>()
const emit = defineEmits<TableColumnResizerEmits>()

const { t } = useLocale()

const handle = ref<HTMLElement | null>(null)
const isDragging = ref(false)
let startX = 0
let startWidth = 0

function handlePointerDown(event: PointerEvent): void {
  if (event.button !== 0) return
  event.preventDefault()
  isDragging.value = true
  startX = event.clientX
  startWidth = props.width
  handle.value?.setPointerCapture?.(event.pointerId)
}

function handlePointerMove(event: PointerEvent): void {
  if (!isDragging.value) return
  resizeTo(startWidth + (event.clientX - startX) * direction())
}

function handlePointerUp(event: PointerEvent): void {
  if (!isDragging.value) return
  isDragging.value = false
  handle.value?.releasePointerCapture?.(event.pointerId)
}

function handleKeydown(event: KeyboardEvent): void {
  const step = event.shiftKey ? KEY_STEP_LARGE : KEY_STEP
  let width: number | undefined
  if (event.key === 'ArrowRight') width = props.width + step * direction()
  else if (event.key === 'ArrowLeft') width = props.width - step * direction()
  else if (event.key === 'Home') width = props.minWidth
  if (width === undefined) return
  // Las flechas son del tirador: que no muevan también la celda activa del grid.
  event.preventDefault()
  event.stopPropagation()
  resizeTo(width)
}

function resizeTo(width: number): void {
  emit('resize', Math.round(Math.max(props.minWidth, width)))
}

/** `-1` en escritura de derecha a izquierda: arrastrar a la izquierda ensancha. */
function direction(): number {
  const element = handle.value
  if (!element) return 1
  return getComputedStyle(element).direction === 'rtl' ? -1 : 1
}
</script>

<style scoped lang="scss">
.gb-table-column-resizer {
  position: absolute;
  inset-block: 0;
  inset-inline-end: 0;
  width: var(--gb-space-2, 8px);
  cursor: col-resize;
  touch-action: none;

  /* La línea solo se ve al pasar por encima, al arrastrar o con el foco. */
  &::after {
    position: absolute;
    inset-block: var(--gb-space-2, 8px);
    inset-inline-end: 0;
    width: 2px;
    border-radius: 1px;
    background: var(--gb-color-primary, #2563eb);
    content: '';
    opacity: 0;
  }

  &:hover::after,
  &--dragging::after,
  &:focus-visible::after {
    opacity: 1;
  }

  &:focus-visible {
    outline: none;
    box-shadow: inset var(--gb-focus-ring, 0 0 0 2px #2563eb);
  }
}
</style>
