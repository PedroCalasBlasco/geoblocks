<template>
  <section
    class="gb-collapsible"
    :class="[
      theme && `gb-collapsible--${theme}`,
      {
        'gb-collapsible--open': isOpen,
        'gb-collapsible--flat': props.flat,
        'gb-collapsible--disabled': props.disabled,
      },
    ]"
  >
    <div class="gb-collapsible__header">
      <component :is="`h${props.headingLevel}`" class="gb-collapsible__heading">
        <button
          type="button"
          class="gb-collapsible__trigger"
          :aria-expanded="isOpen"
          :aria-controls="contentId"
          :disabled="props.disabled"
          @click="toggle"
        >
          <span class="gb-collapsible__title">{{ props.title }}</span>
          <span v-if="hasBadge" class="gb-collapsible__badge">{{ props.badge }}</span>
          <GBIcon class="gb-collapsible__chevron" :icon="ICONS.chevronDown" :size="20" />
        </button>
      </component>
      <div v-if="$slots.actions" class="gb-collapsible__actions">
        <slot name="actions" />
      </div>
    </div>
    <!-- Rejilla de 0fr a 1fr: anima la altura sin medirla. -->
    <div :id="contentId" class="gb-collapsible__panel" :inert="!isOpen || undefined">
      <div class="gb-collapsible__content">
        <slot />
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import GBIcon from '@/core/components/GBIcon.vue'
import { ICONS } from '@/core/icons/icons'
import { useFieldId } from '@/core/composables/useFieldId'
import { useResolvedTheme } from '@/core/composables/useTheme'
import type { CollapsibleEmits, CollapsibleProps } from '@/forms/types/CollapsibleProps'

/**
 * Sección plegable: una cabecera con su título y un chevron que muestra u
 * oculta el contenido. Sigue el patrón *disclosure* de WAI-ARIA: la cabecera
 * es un `<button aria-expanded>` dentro de un encabezado (`headingLevel`).
 *
 * Controlado con `v-model:open`; sin él, guarda su propio estado.
 * Cerrada, el contenido sigue montado (no pierde su estado) pero es inerte.
 *
 * @example
 * ```vue
 * <GBCollapsible title="Estaciones" :badge="activas.length">
 *   <GBTreeList v-model="activas" :items="estaciones" label="Capas de estaciones" />
 * </GBCollapsible>
 * ```
 */
const props = withDefaults(defineProps<CollapsibleProps>(), {
  open: undefined,
  defaultOpen: true,
  badge: undefined,
  headingLevel: 3,
  flat: false,
  id: undefined,
  theme: undefined,
})

const emit = defineEmits<CollapsibleEmits>()
const theme = useResolvedTheme(() => props.theme, null)
const contentId = useFieldId(() => props.id, 'gb-collapsible')

const internal = ref(props.defaultOpen)
const isOpen = computed(() => props.open ?? internal.value)
const hasBadge = computed(
  () => props.badge !== undefined && props.badge !== '' && props.badge !== 0,
)

function toggle(): void {
  if (props.disabled) return
  const next = !isOpen.value
  internal.value = next
  emit('update:open', next)
}
</script>

<style scoped lang="scss">
.gb-collapsible {
  border: 1px solid var(--gb-color-border, light-dark(#cbd5e1, #475569));
  border-radius: var(--gb-radius, 10px);
  background: var(--gb-color-surface, light-dark(#ffffff, #1e293b));
  color: var(--gb-color-text, light-dark(#0f172a, #f1f5f9));
  font-family: var(--gb-font-family, system-ui, sans-serif);
  font-size: var(--gb-font-size-sm, 0.875rem);
}

.gb-collapsible--dark {
  color-scheme: dark;
}

.gb-collapsible--light {
  color-scheme: light;
}

.gb-collapsible--flat {
  border: none;
  border-radius: 0;
  background: transparent;
}

.gb-collapsible__header {
  display: flex;
  align-items: center;
}

.gb-collapsible__heading {
  flex: 1;
  min-width: 0;
  margin: 0;
  font-size: inherit;
}

.gb-collapsible__trigger {
  display: flex;
  gap: var(--gb-space-2, 8px);
  align-items: center;
  width: 100%;
  padding: var(--gb-space-2, 8px) var(--gb-space-3, 12px);
  border: none;
  border-radius: inherit;
  background: transparent;
  color: inherit;
  font: inherit;
  font-weight: var(--gb-font-weight-semibold, 600);
  text-align: left;
  cursor: pointer;
}

.gb-collapsible--flat .gb-collapsible__trigger {
  padding-inline: 0;
}

.gb-collapsible__trigger:hover:not(:disabled) {
  background: var(--gb-color-surface-muted, light-dark(#f1f5f9, #334155));
}

.gb-collapsible__trigger:focus-visible {
  outline: none;
  box-shadow: var(--gb-focus-ring, 0 0 0 2px light-dark(#2563eb, #60a5fa));
}

.gb-collapsible__trigger:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.gb-collapsible__title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.gb-collapsible__badge {
  min-width: 20px;
  padding: 0 6px;
  box-sizing: border-box;
  border-radius: var(--gb-radius-full, 9999px);
  background: var(--gb-color-surface-muted, light-dark(#f1f5f9, #334155));
  color: var(--gb-color-text, light-dark(#0f172a, #f1f5f9));
  font-size: var(--gb-font-size-xs, 0.75rem);
  line-height: 20px;
  text-align: center;
  font-variant-numeric: tabular-nums;
}

.gb-collapsible__chevron {
  color: var(--gb-color-text-muted, light-dark(#64748b, #94a3b8));
  transition: transform 0.2s ease;
}

.gb-collapsible--open .gb-collapsible__chevron {
  transform: rotate(180deg);
}

.gb-collapsible__actions {
  display: flex;
  gap: var(--gb-space-1, 4px);
  padding-right: var(--gb-space-2, 8px);
}

.gb-collapsible__panel {
  display: grid;
  grid-template-rows: 0fr;
  transition: grid-template-rows 0.2s ease;
}

.gb-collapsible--open .gb-collapsible__panel {
  grid-template-rows: 1fr;
}

.gb-collapsible__content {
  min-height: 0;
  overflow: hidden;
}

.gb-collapsible--open .gb-collapsible__content {
  padding: 0 var(--gb-space-2, 8px) var(--gb-space-2, 8px);
}

.gb-collapsible--flat.gb-collapsible--open .gb-collapsible__content {
  padding-inline: 0;
}

@media (prefers-reduced-motion: reduce) {
  .gb-collapsible__panel,
  .gb-collapsible__chevron {
    transition: none;
  }
}
</style>
