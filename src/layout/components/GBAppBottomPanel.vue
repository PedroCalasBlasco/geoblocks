<template>
  <aside
    :id="props.id"
    ref="panel"
    class="gb-app-bottom-panel"
    :class="[
      `gb-app-bottom-panel--${props.mode}`,
      {
        'gb-app-bottom-panel--open': props.open,
        'gb-app-bottom-panel--collapsed': isCollapsed,
        'gb-app-bottom-panel--resizing': isResizing,
      },
    ]"
    :style="style"
    :aria-label="label"
    :inert="!props.open || undefined"
    @keydown="handleKeydown"
  >
    <div
      v-if="props.resizable && !isCollapsed"
      class="gb-app-bottom-panel__resizer"
      role="separator"
      aria-orientation="horizontal"
      tabindex="0"
      :aria-label="t('layout.resizeBottomPanel')"
      :title="t('layout.resizeBottomPanel')"
      :aria-valuenow="currentHeight"
      :aria-valuemin="props.minHeight"
      @pointerdown="resize.handlePointerDown"
      @pointermove="resize.handlePointerMove"
      @pointerup="resize.handlePointerUp"
      @pointercancel="resize.handlePointerUp"
      @dblclick="resize.setSize(undefined)"
      @keydown="resize.handleKeydown"
    />
    <div class="gb-app-bottom-panel__header">
      <div class="gb-app-bottom-panel__heading">
        <slot name="header" v-bind="slotProps">
          <h2 class="gb-app-bottom-panel__title">{{ label }}</h2>
        </slot>
      </div>
      <button
        v-if="props.collapsible"
        type="button"
        class="gb-app-bottom-panel__action"
        :aria-label="collapseLabel"
        :title="collapseLabel"
        :aria-expanded="!isCollapsed"
        :aria-controls="contentId"
        @click="setCollapsed(!isCollapsed)"
      >
        <GBIcon :path="isCollapsed ? ICONS.chevronUp : ICONS.chevronDown" />
      </button>
      <button
        v-if="props.closeButton"
        type="button"
        class="gb-app-bottom-panel__action"
        :aria-label="t('layout.closeBottomPanel')"
        :title="t('layout.closeBottomPanel')"
        @click="close"
      >
        <GBIcon :path="ICONS.close" />
      </button>
    </div>
    <div :id="contentId" class="gb-app-bottom-panel__content" :inert="isCollapsed || undefined">
      <slot v-bind="slotProps" />
    </div>
  </aside>
</template>

<script lang="ts">
/** Contador para ids únicos (`useId` llega en Vue 3.5 y la librería admite 3.4). */
let instanceCount = 0
</script>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import GBIcon from '@/core/components/GBIcon.vue'
import { useLocale } from '@/core/composables/useLocale'
import { usePanelResize } from '@/layout/composables/usePanelResize'
import type {
  AppBottomPanelEmits,
  AppBottomPanelMaxHeight,
  AppBottomPanelProps,
  AppBottomPanelSlotProps,
} from '@/layout/types/AppPanelsProps'
import { ICONS } from '@/core/icons/icons'

/**
 * Panel inferior: sube desde abajo del contenido principal, el sitio clásico
 * de una tabla de atributos, una serie temporal larga o un perfil, sin tapar
 * el mapa entero. Tiene tres estados: cerrado, abierto y plegado (solo la
 * cabecera, como una pestaña en el borde).
 *
 * Con `mode="push"` (por defecto) ocupa su sitio y el contenido se encoge;
 * con `mode="overlay"` lo tapa sin cambiarlo de tamaño. Con `resizable`, un
 * asa en su borde superior cambia la altura arrastrando o con las flechas
 * (`v-model:height`). Escape cierra el panel si el foco está dentro.
 *
 * Es controlado (`v-model:open`), pero el plegado y la altura funcionan
 * aunque no se enlacen. Es una pieza de `GBAppShell`; se puede usar sola al
 * final de una columna flex (`push`) o dentro de un contenedor con
 * `position: relative` (`overlay`).
 *
 * @example
 * ```vue
 * <div style="display: flex; flex-direction: column; height: 100%">
 *   <GBMap style="flex: 1" ... />
 *   <GBAppBottomPanel v-model:open="tabla" resizable label="Estaciones">
 *     <TablaEstaciones />
 *   </GBAppBottomPanel>
 * </div>
 * ```
 */
const id = `gb-app-bottom-panel-${++instanceCount}`
/** Altura sin `height`: un 40 % del contenedor deja ver el mapa y la tabla. */
const DEFAULT_HEIGHT = '40%'

const props = withDefaults(defineProps<AppBottomPanelProps>(), {
  collapsed: undefined,
  height: undefined,
  resizable: false,
  minHeight: 120,
  maxHeight: '70%',
  mode: 'push',
  label: undefined,
  closeButton: true,
  collapsible: true,
  id: undefined,
})

const emit = defineEmits<AppBottomPanelEmits>()

defineSlots<{
  /** Contenido del panel. */
  default?: (props: AppBottomPanelSlotProps) => unknown
  /** Cabecera propia (pestañas, acciones...), en lugar del título. */
  header?: (props: AppBottomPanelSlotProps) => unknown
}>()

const { t } = useLocale()

const panel = ref<HTMLElement | null>(null)
// La altura vive también en el asa: funciona aunque el proyecto no enlace `v-model:height`.
const resize = usePanelResize({
  axis: 'y',
  panel,
  size: () => props.height,
  minSize: () => props.minHeight,
  maxSize: (containerHeight) => resolveMaxHeight(props.maxHeight, containerHeight),
  onChange: (height) => emit('update:height', height),
})
const { currentSize: currentHeight, isResizing } = resize

// Como la altura, el plegado funciona sin `v-model:collapsed`; si el proyecto lo pasa, manda.
const isCollapsed = ref(props.collapsed ?? false)

const contentId = computed(() => `${props.id ?? id}-content`)
const label = computed(() => props.label ?? t('layout.bottomPanel'))
const collapseLabel = computed(() =>
  isCollapsed.value ? t('layout.expandBottomPanel') : t('layout.collapseBottomPanel'),
)
const slotProps = computed<AppBottomPanelSlotProps>(() => ({
  collapsed: isCollapsed.value,
  close,
}))
const style = computed(() => ({
  '--gb-app-bottom-height':
    currentHeight.value === undefined ? DEFAULT_HEIGHT : `${currentHeight.value}px`,
  '--gb-app-bottom-max':
    typeof props.maxHeight === 'number' ? `${props.maxHeight}px` : props.maxHeight,
}))

watch(
  () => props.collapsed,
  (collapsed) => (isCollapsed.value = collapsed ?? false),
)
// Al volver a abrirlo, se ve entero: cerrar desde plegado no lo deja plegado para la próxima vez.
watch(
  () => props.open,
  (open) => {
    if (!open && isCollapsed.value) setCollapsed(false)
  },
)

function close(): void {
  emit('update:open', false)
}

function setCollapsed(collapsed: boolean): void {
  isCollapsed.value = collapsed
  emit('update:collapsed', collapsed)
}

/** Escape con el foco dentro cierra el panel, antes que lo que tenga detrás. */
function handleKeydown(event: KeyboardEvent): void {
  if (event.key !== 'Escape' || !props.open) return
  close()
  event.stopPropagation()
}

/** La altura máxima en px: la prop tal cual o su porcentaje del contenedor. */
function resolveMaxHeight(maxHeight: AppBottomPanelMaxHeight, containerHeight: number): number {
  if (typeof maxHeight === 'number') return maxHeight
  return (Number.parseFloat(maxHeight) / 100) * containerHeight
}
</script>

<style scoped lang="scss">
.gb-app-bottom-panel {
  --gb-app-bottom-transition: var(--gb-app-transition, 0.2s cubic-bezier(0.4, 0, 0.2, 1));
  position: relative;
  z-index: 1;
  display: flex;
  flex: none;
  flex-direction: column;
  /* La altura cambia con transición; el marco recorta el contenido mientras sube o baja. */
  height: 0;
  margin-right: var(--gb-app-bottom-right, 0px);
  overflow: hidden;
  background: var(--gb-app-panel-bg, light-dark(#e7e7e7, #212121));
  color: var(--gb-app-panel-text, light-dark(#0f172a, #f1f5f9));
  box-shadow: var(--gb-shadow-lg, 0 10px 30px rgba(0, 0, 0, 0.2));
  visibility: hidden;
  /* Cerrado: se oculta al acabar de bajar, no antes. */
  transition:
    height var(--gb-app-bottom-transition),
    margin-right var(--gb-app-bottom-transition),
    visibility 0s linear 0.2s;

  &--open {
    height: min(var(--gb-app-bottom-height), var(--gb-app-bottom-max));
    visibility: visible;
    transition:
      height var(--gb-app-bottom-transition),
      margin-right var(--gb-app-bottom-transition);
  }

  &--open.gb-app-bottom-panel--collapsed {
    height: var(--gb-app-bottom-header-height, 48px);
  }

  /* Encima del contenido: no ocupa sitio en la columna y sube desde su borde inferior. */
  &--overlay {
    position: absolute;
    right: 0;
    bottom: 0;
    left: 0;
  }

  /* Arrastrando, el borde sigue al puntero sin retraso y no se selecciona texto. */
  &--resizing {
    transition: none;
    user-select: none;
  }

  &__header {
    display: flex;
    flex: none;
    align-items: center;
    gap: var(--gb-space-2, 8px);
    height: var(--gb-app-bottom-header-height, 48px);
    padding: 0 var(--gb-space-2, 8px) 0 var(--gb-space-4, 16px);
    border-bottom: 1px solid var(--gb-color-border, light-dark(#cbd5e1, #475569));
  }

  &__heading {
    display: flex;
    flex: 1 1 auto;
    align-items: center;
    min-width: 0;
  }

  &__title {
    overflow: hidden;
    margin: 0;
    font-size: var(--gb-font-size-md, 1rem);
    font-weight: var(--gb-font-weight-semibold, 600);
    line-height: var(--gb-line-height-tight, 1.25);
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  &__action {
    display: grid;
    flex: none;
    place-items: center;
    width: 36px;
    height: 36px;
    padding: 0;
    border: none;
    border-radius: 50%;
    background: transparent;
    color: inherit;
    cursor: pointer;

    &:hover {
      background: var(--gb-app-panel-surface, light-dark(#ffffff, #393939));
    }

    &:focus-visible {
      outline: none;
      box-shadow: var(--gb-focus-ring, 0 0 0 2px #2563eb);
    }
  }

  &__content {
    flex: 1 1 auto;
    min-height: 0;
    overflow: auto;
  }

  /* El asa va dentro del borde superior: el marco recorta lo que sobresale. */
  &__resizer {
    position: absolute;
    top: 0;
    right: 0;
    left: 0;
    z-index: 2;
    height: 8px;
    cursor: row-resize;
    touch-action: none;

    /* Línea visible al pasar por encima, al arrastrar o con el foco. */
    &::after {
      content: '';
      position: absolute;
      top: 0;
      right: 0;
      left: 0;
      height: 2px;
      background: transparent;
      transition: background-color var(--gb-app-bottom-transition);
    }

    &:focus-visible {
      outline: none;
    }
  }

  &__resizer:hover::after,
  &__resizer:focus-visible::after,
  &--resizing &__resizer::after {
    background: var(--gb-color-primary, light-dark(#2563eb, #60a5fa));
  }

  &__resizer:focus-visible::after {
    height: 4px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .gb-app-bottom-panel {
    --gb-app-bottom-transition: 0s;
  }
}
</style>
