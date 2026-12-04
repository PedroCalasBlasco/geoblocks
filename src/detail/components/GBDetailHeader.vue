<script setup lang="ts">
import GBIcon from '@/core/components/GBIcon.vue'
import { ICONS } from '@/core/icons/icons'
import { useLocale } from '@/core/composables/useLocale'
import type { DetailHeaderEmits, DetailHeaderProps } from '@/detail/types/DetailHeaderProps'
import GBIconButton from '@/forms/components/GBIconButton.vue'

/**
 * Cabecera de un panel de detalle (la ficha de una estación, un embalse...):
 * título y subtítulo a la izquierda, un hueco central (slot por defecto),
 * etiquetas y el botón de cerrar a la derecha. Usa el color corporativo
 * (`--as-app-chrome`), como la barra de `GBAppShell`, y se queda fija arriba
 * al desplazar el panel.
 *
 * @example
 * ```vue
 * <GBDetailHeader title="3E01" subtitle="Tajo en Aranjuez" :tags="etiquetas" @close="cerrar">
 *   <MiSelectorDeFuente />
 * </GBDetailHeader>
 * ```
 */
const props = withDefaults(defineProps<DetailHeaderProps>(), {
  title: undefined,
  subtitle: undefined,
  tags: () => [],
  sticky: true,
  closable: true,
  closeLabel: undefined,
})

const emit = defineEmits<DetailHeaderEmits>()
const { t } = useLocale()
</script>

<template>
  <header class="gb-detail-header" :class="{ 'gb-detail-header--sticky': props.sticky }">
    <div class="gb-detail-header__titles">
      <h2 class="gb-detail-header__title">
        {{ props.loading ? t('detail.loading') : props.title }}
      </h2>
      <p v-if="props.subtitle && !props.loading" class="gb-detail-header__subtitle">
        {{ props.subtitle }}
      </p>
    </div>

    <div v-if="$slots.default" class="gb-detail-header__center"><slot /></div>

    <ul v-if="props.tags.length && !props.loading" class="gb-detail-header__tags">
      <li v-for="tag in props.tags" :key="tag.label" class="gb-detail-header__tag">
        <GBIcon v-if="tag.icon" :icon="tag.icon" :size="14" />
        {{ tag.label }}
      </li>
    </ul>

    <div v-if="$slots.actions" class="gb-detail-header__actions"><slot name="actions" /></div>

    <GBIconButton
      v-if="props.closable"
      class="gb-detail-header__close"
      :icon="ICONS.close"
      :label="props.closeLabel ?? t('detail.close')"
      @click="emit('close')"
    />
  </header>
</template>

<style scoped>
.gb-detail-header {
  display: flex;
  flex-wrap: wrap;
  gap: var(--as-space-2, 8px) var(--as-space-4, 16px);
  align-items: center;
  padding: var(--as-space-4, 16px);
  border-radius: var(--as-radius-sm, 4px) var(--as-radius-sm, 4px) 0 0;
  background-color: var(--as-app-chrome, #1d283a);
  color: var(--as-app-chrome-text, #ffffff);
  font-family: var(--as-font-family, system-ui, sans-serif);
}

.gb-detail-header--sticky {
  position: sticky;
  top: 0;
  z-index: var(--as-z-sticky, 1200);
}

.gb-detail-header__titles {
  flex: none;
  min-width: 0;
}

.gb-detail-header__title {
  margin: 0;
  /* Explícito: los estilos de títulos de la página no deben pisar el color de la barra. */
  color: inherit;
  font-size: var(--as-font-size-xl, 1.25rem);
  font-weight: var(--as-font-weight-bold, 700);
  line-height: var(--as-line-height-tight, 1.25);
}

.gb-detail-header__subtitle {
  margin: 2px 0 0;
  font-size: var(--as-font-size-xs, 0.75rem);
  color: var(--as-app-chrome-text-muted, rgba(255, 255, 255, 0.72));
}

.gb-detail-header__center {
  display: flex;
  flex: 1;
  justify-content: center;
  min-width: 0;
}

.gb-detail-header__tags {
  display: flex;
  flex-wrap: wrap;
  gap: var(--as-space-2, 8px);
  margin: 0 0 0 auto;
  padding: 0;
  list-style: none;
}

.gb-detail-header__center + .gb-detail-header__tags {
  margin-left: 0;
}

.gb-detail-header__tag {
  display: inline-flex;
  gap: var(--as-space-1, 4px);
  align-items: center;
  height: 22px;
  padding: 0 var(--as-space-2, 8px);
  border-radius: var(--as-radius-full, 9999px);
  background-color: var(--as-app-chrome-active, rgba(255, 255, 255, 0.16));
  font-size: var(--as-font-size-xs, 0.75rem);
  white-space: nowrap;
}

.gb-detail-header__actions {
  display: flex;
  gap: var(--as-space-1, 4px);
  align-items: center;
}

.gb-detail-header__close {
  margin-left: auto;
}

.gb-detail-header__tags ~ .gb-detail-header__close,
.gb-detail-header__actions ~ .gb-detail-header__close {
  margin-left: 0;
}
</style>
