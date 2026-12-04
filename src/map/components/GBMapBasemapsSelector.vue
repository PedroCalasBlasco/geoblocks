<template>
  <div
    ref="rootEl"
    class="gb-basemaps-selector"
    :class="[`gb-basemaps-selector--${props.position}`, `gb-basemaps-selector--${resolvedTheme}`]"
    :style="offsetStyle"
    @keydown.escape="isOpen = false"
  >
    <button
      type="button"
      class="gb-basemaps-selector__trigger"
      aria-haspopup="menu"
      :aria-expanded="isOpen"
      :aria-label="t('basemaps.current', { name: activeBasemap?.name ?? t('basemaps.none') })"
      :title="activeBasemap?.name"
      :disabled="otherBasemaps.length === 0"
      @click="toggleOpen"
    >
      <span class="gb-basemaps-selector__thumb">
        <img
          v-if="activeBasemap?.thumbnail"
          class="gb-basemaps-selector__thumb-img"
          :src="activeBasemap.thumbnail"
          alt=""
        />
        <span v-else class="gb-basemaps-selector__thumb-fallback">{{
          initials(activeBasemap?.name)
        }}</span>
      </span>
    </button>

    <div
      v-if="isOpen"
      class="gb-basemaps-selector__menu"
      role="menu"
      :aria-label="t('basemaps.list')"
    >
      <button
        v-for="option in otherBasemaps"
        :key="option.id"
        type="button"
        role="menuitem"
        class="gb-basemaps-selector__option"
        :title="option.name"
        @click="select(option.id)"
      >
        <span class="gb-basemaps-selector__thumb">
          <img
            v-if="option.thumbnail"
            class="gb-basemaps-selector__thumb-img"
            :src="option.thumbnail"
            alt=""
          />
          <span v-else class="gb-basemaps-selector__thumb-fallback">{{
            initials(option.name)
          }}</span>
        </span>
        <span class="gb-basemaps-selector__option-name">{{ option.name }}</span>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useLocale } from '@/core/composables/useLocale'
import { useResolvedTheme } from '@/core/composables/useTheme'
import { useClickOutside } from '@/core/composables/useClickOutside'
import type { BasemapOption } from '@/map/components/GBMap.vue'
import type {
  BasemapsSelectorEmits,
  BasemapsSelectorProps,
} from '@/map/types/BasemapsSelectorProps'

/**
 * Selector de basemap: un recuadro con la miniatura del basemap activo que,
 * al hacer click, despliega un menú con un recuadro por cada uno de los
 * demás `basemaps`. Elegir uno cambia el basemap y cierra el menú.
 *
 * Es un componente **controlado** y agnóstico del motor de mapas: recibe
 * `basemaps` (mismo formato que la prop homónima de `GBMap`) y `basemap` se
 * usa con `v-model` — normalmente pasado tal cual a la prop `basemap` de
 * `GBMap`. El propio widget no sabe nada de Leaflet ni de MapLibre.
 *
 * @example
 * ```vue
 * <GBMap :basemaps="basemaps" v-model:basemap="basemap">
 *   <GBMapBasemapsSelector :basemaps="basemaps" v-model:basemap="basemap" />
 * </GBMap>
 * ```
 */
const props = withDefaults(defineProps<BasemapsSelectorProps>(), {
  basemap: undefined,
  position: 'bottom-right',
  offset: 20,
  theme: undefined,
})

const emit = defineEmits<BasemapsSelectorEmits>()

/** Prop `theme` o, si no se pasa, el tema de `provideTheme` (ver `useResolvedTheme`). */
const resolvedTheme = useResolvedTheme(() => props.theme)

/** Textos en el idioma de `provideLocale` (español por defecto). */
const { t } = useLocale()

const isOpen = ref(false)
const rootEl = ref<HTMLElement | null>(null)

useClickOutside(rootEl, () => {
  isOpen.value = false
})

const activeBasemap = computed<BasemapOption | undefined>(
  () => props.basemaps.find((option) => option.id === props.basemap) ?? props.basemaps[0],
)

/** El resto de `basemaps`, para el menú (el activo ya se muestra en el recuadro cerrado). */
const otherBasemaps = computed<BasemapOption[]>(() =>
  props.basemaps.filter((option) => option.id !== activeBasemap.value?.id),
)

const offsetStyle = computed(() => {
  const resolved = typeof props.offset === 'number' ? `${props.offset}px` : props.offset
  const [vertical, horizontal] = props.position.split('-') as ['top' | 'bottom', 'left' | 'right']
  return { [vertical]: resolved, [horizontal]: resolved }
})

function initials(name: string | undefined): string {
  return (name ?? '?').trim().charAt(0).toUpperCase() || '?'
}

function toggleOpen(): void {
  if (otherBasemaps.value.length === 0) return
  isOpen.value = !isOpen.value
}

function select(id: string): void {
  isOpen.value = false
  emit('update:basemap', id)
}
</script>

<style scoped lang="scss">
.gb-basemaps-selector {
  /* Colores de overlay sobre el mapa: tokens --gb-overlay-* (con su valor
     por defecto como fallback). El modo claro/oscuro lo elige color-scheme,
     que fijan las clases --light/--dark según la prop theme. */
  --gb-color-text: var(--gb-overlay-text, light-dark(#0f172a, #ffffff));
  --gb-color-text-muted: var(
    --gb-overlay-text-muted,
    light-dark(#5a6a81, rgba(255, 255, 255, 0.8))
  );
  --gb-color-surface-muted: var(
    --gb-overlay-surface-muted,
    light-dark(#f1f5f9, rgba(255, 255, 255, 0.15))
  );
  --gb-color-border: var(--gb-overlay-border, light-dark(#cbd5e1, rgba(255, 255, 255, 0.45)));
  --gb-basemaps-selector-bg: var(
    --gb-overlay-bg,
    light-dark(rgba(255, 255, 255, 0.92), rgba(24, 24, 27, 0.85))
  );
  position: absolute;
  z-index: var(--gb-z-map-control, 1000);
  font-family: var(--gb-font-family, system-ui, sans-serif);
}

.gb-basemaps-selector--dark {
  color-scheme: dark;
}

.gb-basemaps-selector--light {
  color-scheme: light;
}

.gb-basemaps-selector__trigger {
  display: flex;
  padding: 3px;
  border: 1px solid var(--gb-color-border);
  border-radius: var(--gb-radius, 10px);
  background-color: var(--gb-basemaps-selector-bg);
  backdrop-filter: blur(10px);
  box-shadow: var(--gb-shadow, 0 2px 8px rgba(15, 23, 42, 0.16));
  cursor: pointer;
}

.gb-basemaps-selector__trigger:focus-visible {
  outline: none;
  box-shadow: var(--gb-focus-ring, 0 0 0 2px #2563eb);
}

.gb-basemaps-selector__trigger:disabled {
  cursor: default;
}

.gb-basemaps-selector__thumb {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border-radius: calc(var(--gb-radius, 10px) - 3px);
  overflow: hidden;
  background-color: var(--gb-color-surface-muted, #f1f5f9);
  color: var(--gb-color-text, #0f172a);
  flex-shrink: 0;
}

.gb-basemaps-selector__thumb-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.gb-basemaps-selector__thumb-fallback {
  font-size: 1rem;
  font-weight: 600;
}

.gb-basemaps-selector__menu {
  position: absolute;
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 160px;
  max-height: 260px;
  overflow-y: auto;
  padding: 6px;
  border: 1px solid var(--gb-color-border);
  border-radius: var(--gb-radius, 10px);
  background-color: var(--gb-basemaps-selector-bg);
  backdrop-filter: blur(10px);
  box-shadow: var(--gb-shadow, 0 2px 8px rgba(15, 23, 42, 0.16));
}

.gb-basemaps-selector--bottom-left .gb-basemaps-selector__menu,
.gb-basemaps-selector--bottom-right .gb-basemaps-selector__menu {
  bottom: calc(100% + 8px);
}

.gb-basemaps-selector--top-left .gb-basemaps-selector__menu,
.gb-basemaps-selector--top-right .gb-basemaps-selector__menu {
  top: calc(100% + 8px);
}

.gb-basemaps-selector--top-left .gb-basemaps-selector__menu,
.gb-basemaps-selector--bottom-left .gb-basemaps-selector__menu {
  left: 0;
}

.gb-basemaps-selector--top-right .gb-basemaps-selector__menu,
.gb-basemaps-selector--bottom-right .gb-basemaps-selector__menu {
  right: 0;
}

.gb-basemaps-selector__option {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px;
  border: none;
  border-radius: calc(var(--gb-radius, 10px) - 4px);
  background: transparent;
  color: var(--gb-color-text, #0f172a);
  font: inherit;
  font-size: 0.8rem;
  text-align: left;
  cursor: pointer;
}

.gb-basemaps-selector__option:hover {
  background-color: var(--gb-color-surface-muted, #f1f5f9);
}

.gb-basemaps-selector__option:focus-visible {
  outline: none;
  box-shadow: var(--gb-focus-ring, 0 0 0 2px #2563eb);
}

.gb-basemaps-selector__option .gb-basemaps-selector__thumb {
  width: 32px;
  height: 32px;
}

.gb-basemaps-selector__option-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
