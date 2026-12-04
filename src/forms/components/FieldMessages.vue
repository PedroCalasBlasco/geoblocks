<template>
  <p v-if="hint" :id="`${id}-hint`" class="gb-field-messages__hint">{{ hint }}</p>
  <p v-if="typeof error === 'string' && error" :id="`${id}-error`" class="gb-field-messages__error">
    <GBIcon :path="ICONS.alertCircle" size="1.1em" />
    <span>{{ error }}</span>
  </p>
</template>

<script setup lang="ts">
import GBIcon from '@/core/components/GBIcon.vue'
import { ICONS } from '@/core/icons/icons'

/**
 * Ayuda y mensaje de error bajo un control (interno del dominio). Sus ids
 * (`<id>-hint`, `<id>-error`) son los que el control pone en
 * `aria-describedby` (ver `describedByOf`).
 */
defineProps<{
  id: string
  hint?: string
  error?: string | boolean
}>()
</script>

<style scoped lang="scss">
.gb-field-messages__hint,
.gb-field-messages__error {
  margin: var(--gb-space-1, 4px) 0 0;
  font-size: var(--gb-font-size-xs, 0.75rem);
  line-height: var(--gb-line-height-normal, 1.5);
}

.gb-field-messages__hint {
  color: var(--gb-color-text-muted, light-dark(#64748b, #94a3b8));
}

.gb-field-messages__error {
  display: flex;
  gap: var(--gb-space-1, 4px);
  align-items: flex-start;
  color: var(--gb-color-danger, light-dark(#dc2626, #f87171));
}

.gb-field-messages__error :deep(.gb-icon) {
  margin-top: 0.1em;
}
</style>
