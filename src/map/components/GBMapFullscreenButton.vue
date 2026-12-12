<template>
  <button
    v-if="isAvailable"
    ref="rootEl"
    type="button"
    class="gb-fullscreen"
    :class="[
      `gb-fullscreen--${props.position}`,
      `gb-fullscreen--${props.size}`,
      `gb-fullscreen--${resolvedTheme}`,
    ]"
    :style="rootStyle"
    :aria-label="label"
    :title="label"
    :aria-pressed="isFullscreen"
    @click="toggle"
  >
    <GBIcon
      :icon="isFullscreen ? ICONS.fullscreenExit : ICONS.fullscreen"
      :size="MAP_BUTTON_ICON_SIZES[props.size]"
    />
  </button>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import GBIcon from '@/core/components/GBIcon.vue'
import { useLocale } from '@/core/composables/useLocale'
import { useResolvedTheme } from '@/core/composables/useTheme'
import type {
  FullscreenButtonEmits,
  FullscreenButtonProps,
} from '@/map/types/FullscreenButtonProps'
import { ICONS } from '@/core/icons/icons'
import { MAP_BUTTON_ICON_SIZES } from '@/map/utils/mapButton'

/**
 * Botón que pone el mapa a pantalla completa con sus widgets (todo lo que
 * hay dentro de `GBMap`) y lo devuelve. Con `target` se amplía otro
 * elemento, p. ej. el mapa con su panel lateral. En los navegadores sin
 * pantalla completa para elementos (Safari en iPhone), ocupa toda la ventana
 * con CSS. El mapa se ajusta solo al nuevo tamaño.
 *
 * Es un componente **controlado**: avisa con `fullscreen-changed` de cada
 * cambio, también cuando el navegador sale por su cuenta (tecla Esc), y
 * expone `enter()`, `exit()` y `toggle()` para manejarlo desde fuera.
 *
 * @example
 * ```vue
 * <GBMap>
 *   <GBMapFullscreenButton @fullscreen-changed="isFullscreen = $event" />
 * </GBMap>
 * ```
 */
/** Contenedor de `GBMap`: el objetivo por defecto. */
const MAP_CONTAINER_SELECTOR = '.gb-map-container'
/** Estilos de «pantalla completa» dentro de la ventana, cuando no hay API. */
const WINDOW_FALLBACK_STYLE: Partial<CSSStyleDeclaration> = {
  position: 'fixed',
  inset: '0',
  width: 'auto',
  height: 'auto',
  zIndex: 'var(--gb-z-modal, 1400)',
}

const props = withDefaults(defineProps<FullscreenButtonProps>(), {
  target: undefined,
  windowFallback: true,
  iconColor: undefined,
  size: 'md',
  position: 'top-right',
  offset: 20,
  theme: undefined,
})

const emit = defineEmits<FullscreenButtonEmits>()

/** Prop `theme` o, si no se pasa, el tema de `provideTheme` (ver `useResolvedTheme`). */
const resolvedTheme = useResolvedTheme(() => props.theme)
const { t } = useLocale()

const rootEl = ref<HTMLElement | null>(null)
const isFullscreen = ref(false)
/** Si la pantalla completa actual es la de CSS (y no la del navegador). */
const isWindowMode = ref(false)
/** El `style` que tenía el objetivo antes de ocupar la ventana, para devolvérselo. */
let savedStyle = ''
/** El `overflow` de la página antes de ocupar la ventana (se oculta su scroll). */
let savedPageOverflow = ''

const hasNativeApi = computed(
  () => typeof document !== 'undefined' && document.fullscreenEnabled === true,
)
const isAvailable = computed(() => hasNativeApi.value || props.windowFallback)
const label = computed(() => t(isFullscreen.value ? 'mapFullscreen.exit' : 'mapFullscreen.enter'))

const rootStyle = computed(() => {
  const resolved = typeof props.offset === 'number' ? `${props.offset}px` : props.offset
  const [vertical, horizontal] = props.position.split('-') as ['top' | 'bottom', 'left' | 'right']
  const style: Record<string, string> = { [vertical]: resolved, [horizontal]: resolved }
  if (props.iconColor) style['--gb-fullscreen-icon'] = props.iconColor
  return style
})

onMounted(() => {
  document.addEventListener('fullscreenchange', handleFullscreenChange)
  document.addEventListener('keydown', handleKeydown)
})

onBeforeUnmount(() => {
  document.removeEventListener('fullscreenchange', handleFullscreenChange)
  document.removeEventListener('keydown', handleKeydown)
  if (isWindowMode.value) leaveWindowMode()
  else if (isFullscreen.value) void exit()
})

defineExpose({ enter, exit, toggle })

/** Pone el objetivo a pantalla completa. */
async function enter(): Promise<void> {
  const target = resolveTarget()
  if (!target || isFullscreen.value) return
  if (!hasNativeApi.value) {
    enterWindowMode(target)
    return
  }
  try {
    await target.requestFullscreen()
  } catch (error) {
    emit('fullscreen-error', error)
  }
}

/** Sale de pantalla completa. */
async function exit(): Promise<void> {
  if (isWindowMode.value) {
    leaveWindowMode()
    return
  }
  if (!document.fullscreenElement) return
  try {
    await document.exitFullscreen()
  } catch (error) {
    emit('fullscreen-error', error)
  }
}

/** Entra o sale, según esté. */
async function toggle(): Promise<void> {
  await (isFullscreen.value ? exit() : enter())
}

function resolveTarget(): HTMLElement | null {
  if (props.target instanceof HTMLElement) return props.target
  if (typeof props.target === 'string') return document.querySelector<HTMLElement>(props.target)
  const container = rootEl.value?.closest<HTMLElement>(MAP_CONTAINER_SELECTOR)
  return container ?? rootEl.value?.parentElement ?? null
}

function handleFullscreenChange(): void {
  const target = resolveTarget()
  const value = target !== null && document.fullscreenElement === target
  if (value === isFullscreen.value) return
  setFullscreen(value)
}

function handleKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && isWindowMode.value) leaveWindowMode()
}

function enterWindowMode(target: HTMLElement): void {
  savedStyle = target.style.cssText
  savedPageOverflow = document.documentElement.style.overflow
  Object.assign(target.style, WINDOW_FALLBACK_STYLE)
  // Sin esto, la barra de scroll de la página se queda al lado del mapa.
  document.documentElement.style.overflow = 'hidden'
  isWindowMode.value = true
  setFullscreen(true)
}

function leaveWindowMode(): void {
  const target = resolveTarget()
  if (target) target.style.cssText = savedStyle
  document.documentElement.style.overflow = savedPageOverflow
  isWindowMode.value = false
  setFullscreen(false)
}

function setFullscreen(value: boolean): void {
  isFullscreen.value = value
  emit('fullscreen-changed', value)
}
</script>

<style scoped lang="scss">
@use '../styles/map-button';

.gb-fullscreen {
  /* Colores de overlay sobre el mapa: tokens --gb-overlay-* (con su valor
     por defecto como fallback). El modo claro/oscuro lo elige color-scheme,
     que fijan las clases --light/--dark según la prop theme. */
  --gb-color-text: var(--gb-overlay-text, light-dark(#0f172a, #ffffff));
  --gb-color-border: var(--gb-overlay-border, light-dark(#cbd5e1, rgba(255, 255, 255, 0.45)));
  --gb-fullscreen-bg: var(
    --gb-overlay-bg,
    light-dark(rgba(255, 255, 255, 0.92), rgba(24, 24, 27, 0.85))
  );
  --gb-fullscreen-icon: var(--gb-color-text);
  position: absolute;
  z-index: var(--gb-z-map-control, 1000);
  display: flex;
  align-items: center;
  justify-content: center;
  width: var(--gb-map-button-size);
  height: var(--gb-map-button-size);
  padding: 0;
  color: var(--gb-fullscreen-icon);
  background-color: var(--gb-fullscreen-bg);
  border: 1px solid var(--gb-color-border);
  border-radius: var(--gb-radius, 10px);
  backdrop-filter: blur(10px);
  box-shadow: var(--gb-shadow, 0 2px 8px rgba(15, 23, 42, 0.16));
  cursor: pointer;

  @include map-button.sizes;

  &--dark {
    color-scheme: dark;
  }

  &--light {
    color-scheme: light;
  }

  &:hover {
    background-color: var(--gb-color-surface-muted, light-dark(#f1f5f9, rgba(39, 39, 42, 0.95)));
  }

  &:focus-visible {
    outline: none;
    box-shadow: var(--gb-focus-ring, 0 0 0 2px #2563eb);
  }
}
</style>
