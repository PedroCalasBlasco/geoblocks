<template>
  <div class="gb-app-brand" :class="{ 'gb-app-brand--compact': isCompact }">
    <template v-for="logo in logos" :key="logo.src">
      <a v-if="logo.href" class="gb-app-brand__link" :href="logo.href">
        <img
          class="gb-app-brand__logo"
          :src="logo.src"
          :alt="logo.alt"
          :height="logo.shownHeight"
        />
      </a>
      <img
        v-else
        class="gb-app-brand__logo"
        :src="logo.src"
        :alt="logo.alt"
        :height="logo.shownHeight"
      />
    </template>
    <div v-if="props.title" class="gb-app-brand__titles">
      <span class="gb-app-brand__title">{{ props.title }}</span>
      <span v-if="props.subtitle && !isCompact" class="gb-app-brand__subtitle">
        {{ props.subtitle }}
      </span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useAppShellContext } from '@/layout/composables/useAppShellContext'
import type { AppBrandProps } from '@/layout/types/AppBrandProps'

/**
 * Marca de la aplicación en la barra corporativa (los logos de la `TopBar`
 * de los visores SAIH): logos (con enlace opcional), nombre y subtítulo.
 * Dentro de un `GBAppShell` en móvil se reduce sola: logos más bajos y sin
 * los marcados `hideOnMobile` ni el subtítulo (`compact` lo fuerza).
 *
 * Va en el slot `brand` de `GBAppShell` o de `GBAppTopBar`.
 *
 * @example
 * ```vue
 * <GBAppShell :sections="secciones">
 *   <template #brand>
 *     <GBAppBrand :logos="[{ src: '/logo.svg', alt: 'Mi visor', href: '/' }]" title="Visor" />
 *   </template>
 * </GBAppShell>
 * ```
 */
const props = withDefaults(defineProps<AppBrandProps>(), {
  logos: () => [],
  title: undefined,
  subtitle: undefined,
  compact: undefined,
})

const shell = useAppShellContext()
const isCompact = computed(() => props.compact ?? shell.mobile.value)
const logos = computed(() =>
  props.logos
    .filter((logo) => !(isCompact.value && logo.hideOnMobile))
    .map((logo) => ({
      ...logo,
      shownHeight: isCompact.value ? (logo.mobileHeight ?? 32) : (logo.height ?? 40),
    })),
)
</script>

<style scoped lang="scss">
.gb-app-brand {
  display: flex;
  gap: var(--gb-space-4, 16px);
  align-items: center;
  min-width: 0;
  color: var(--gb-app-chrome-text, #ffffff);
}

.gb-app-brand--compact {
  gap: var(--gb-space-2, 8px);
}

.gb-app-brand__link {
  display: flex;
  border-radius: var(--gb-radius-sm, 4px);
}

.gb-app-brand__link:focus-visible {
  outline: 2px solid var(--gb-app-chrome-text, #ffffff);
  outline-offset: 2px;
}

.gb-app-brand__logo {
  display: block;
  width: auto;
  max-width: 100%;
  object-fit: contain;
}

.gb-app-brand__titles {
  display: flex;
  flex-direction: column;
  min-width: 0;
  line-height: var(--gb-line-height-tight, 1.25);
}

.gb-app-brand__title {
  overflow: hidden;
  font-size: var(--gb-font-size-lg, 1.125rem);
  font-weight: var(--gb-font-weight-bold, 700);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.gb-app-brand--compact .gb-app-brand__title {
  font-size: var(--gb-font-size-md, 1rem);
}

.gb-app-brand__subtitle {
  font-size: var(--gb-font-size-xs, 0.75rem);
  color: var(--gb-app-chrome-text-muted, rgba(255, 255, 255, 0.72));
}
</style>
