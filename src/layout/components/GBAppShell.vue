<template>
  <div
    ref="root"
    class="gb-app-shell"
    :class="[theme ? `gb-${theme}` : undefined, { 'gb-app-shell--mobile': mobile }]"
    :style="{
      height: props.height,
    }"
    @keydown="handleKeydown"
  >
    <GBAppTopBar :position="mobile ? 'bottom' : 'top'">
      <template v-if="mobile" #start>
        <button
          type="button"
          class="gb-app-shell__bar-button"
          :aria-label="t('layout.menu')"
          :title="t('layout.menu')"
          :aria-expanded="isMenuOpen"
          :aria-controls="`${id}-menu`"
          @click="isMenuOpen = !isMenuOpen"
        >
          <GBIcon :path="ICONS.menu" />
        </button>
      </template>
      <template v-if="$slots.brand" #brand><slot name="brand" /></template>
      <template v-if="$slots.search && !mobile" #search><slot name="search" /></template>
      <template v-if="$slots.actions || ($slots.search && mobile)" #actions>
        <button
          v-if="$slots.search && mobile"
          type="button"
          class="gb-app-shell__bar-button"
          :aria-label="t('layout.search')"
          :title="t('layout.search')"
          :aria-expanded="isSearchOpen"
          @click="isSearchOpen = !isSearchOpen"
        >
          <GBIcon :path="ICONS.magnify" />
        </button>
        <slot name="actions" />
      </template>
    </GBAppTopBar>

    <div class="gb-app-shell__body" :style="{ '--gb-app-detail-bottom': detailBottom }">
      <!-- Escritorio: barra de iconos y panel de la sección, que empuja el contenido o lo tapa -->
      <template v-if="!mobile">
        <GBAppRail
          :sections="props.sections"
          :active-section="props.activeSection"
          :width="props.railWidth"
          :controls="`${id}-panel`"
          @toggle="toggleSection"
        />
        <GBAppDrawer
          :id="`${id}-panel`"
          :open="isPanelOpen"
          :width="props.drawerWidth"
          :mode="props.drawerMode"
          :label="currentSection?.label"
        >
          <slot v-if="sectionSlotProps" name="section" v-bind="sectionSlotProps" />
        </GBAppDrawer>
      </template>

      <!-- Contenido principal y, debajo, el panel inferior, que lo encoge o lo tapa -->
      <div class="gb-app-shell__center" :style="{ '--gb-app-bottom-right': bottomRight }">
        <main class="gb-app-shell__main">
          <slot />
        </main>
        <GBAppBottomPanel
          v-if="!mobile"
          :id="`${id}-bottom`"
          :open="props.bottomOpen"
          :collapsed="bottomCollapsed"
          :height="bottomHeight"
          :resizable="props.bottomResizable"
          :min-height="props.bottomMinHeight"
          :max-height="props.bottomMaxHeight"
          :mode="props.bottomMode"
          :label="props.bottomLabel"
          :close-button="props.bottomCloseButton"
          :collapsible="props.bottomCollapsible"
          @update:open="emit('update:bottomOpen', $event)"
          @update:collapsed="handleBottomCollapsed"
          @update:height="handleBottomHeight"
        >
          <template v-if="$slots['bottom-header']" #header="slotProps">
            <slot name="bottom-header" v-bind="slotProps" />
          </template>
          <template #default="slotProps"><slot name="bottom" v-bind="slotProps" /></template>
        </GBAppBottomPanel>
      </div>

      <!-- Móvil: menú de secciones encima de la barra, y el panel que sube -->
      <template v-if="mobile">
        <GBAppMobileMenu
          :id="`${id}-menu`"
          v-model:open="isMenuOpen"
          :sections="props.sections"
          :active-section="props.activeSection"
          @select="chooseFromMenu"
        />
        <GBAppBottomSheet :id="`${id}-panel`" :open="isPanelOpen" :label="currentSection?.label">
          <slot v-if="sectionSlotProps" name="section" v-bind="sectionSlotProps" />
        </GBAppBottomSheet>
        <div v-if="isSearchOpen" class="gb-app-shell__mobile-search">
          <div class="gb-app-shell__mobile-search-field"><slot name="search" /></div>
          <button
            type="button"
            class="gb-app-shell__bar-button"
            :aria-label="t('layout.closeSearch')"
            :title="t('layout.closeSearch')"
            @click="isSearchOpen = false"
          >
            <GBIcon :path="ICONS.close" />
          </button>
        </div>
      </template>

      <!-- Detalle: tapa el contenido desde el borde de los menús -->
      <GBAppDetailPanel
        :open="props.detailOpen"
        :offset="detailLeft"
        :label="props.detailLabel"
        :close-button="props.detailCloseButton"
        :width="mobile ? undefined : props.detailWidth"
        :resizable="props.detailResizable && !mobile"
        :min-width="props.detailMinWidth"
        @update:width="handleDetailWidth"
        @close="closeDetail"
      >
        <slot name="detail" />
      </GBAppDetailPanel>
    </div>
  </div>
</template>

<script lang="ts">
/** Contador para ids únicos (`useId` llega en Vue 3.5 y la librería admite 3.4). */
let instanceCount = 0
</script>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import GBIcon from '@/core/components/GBIcon.vue'
import GBAppBottomPanel from './GBAppBottomPanel.vue'
import GBAppBottomSheet from './GBAppBottomSheet.vue'
import GBAppDetailPanel from './GBAppDetailPanel.vue'
import GBAppDrawer from './GBAppDrawer.vue'
import GBAppMobileMenu from './GBAppMobileMenu.vue'
import GBAppRail from './GBAppRail.vue'
import GBAppTopBar from './GBAppTopBar.vue'
import { useLocale } from '@/core/composables/useLocale'
import { useResolvedTheme } from '@/core/composables/useTheme'
import { provideAppShellContext } from '@/layout/composables/useAppShellContext'
import { useSectionPanel } from '@/layout/composables/useSectionPanel'
import { useShellLayout } from '@/layout/composables/useShellLayout'
import type { AppBottomPanelSlotProps } from '@/layout/types/AppPanelsProps'
import type {
  AppSection,
  AppShellEmits,
  AppShellProps,
  AppShellSectionSlotProps,
} from '@/layout/types/AppShellProps'
import { ICONS } from '@/core/icons/icons'

/**
 * Layout de aplicación de mapa: el contenido principal (el mapa) ocupa
 * todo, con una barra superior corporativa, una barra de iconos a la
 * izquierda que abre los paneles de cada sección, y un panel de detalle que
 * entra por la derecha.
 *
 * Cómo se abren y cierran (igual que en los visores SAIH):
 * - **Panel lateral** (escritorio): junto a la barra de iconos, empuja el
 *   contenido (no lo tapa), o con `drawerMode="overlay"` entra encima y el
 *   contenido no se mueve. Pulsar la sección abierta lo cierra; pulsar
 *   otra lo cierra y lo vuelve a abrir con la nueva (`switchDelay`).
 * - **Detalle**: entra por la derecha y tapa el contenido desde el borde de
 *   los menús; si el panel lateral se abre o se cierra, se ajusta sin cerrarse.
 *   Con `detailWidth` mide eso y el mapa se ve a su izquierda; con
 *   `detailResizable`, su borde izquierdo se arrastra para cambiar el ancho.
 * - **Panel inferior** (escritorio, `v-model:bottom-open`): sube desde abajo
 *   del contenido con el slot `bottom` (una tabla, una serie larga) y encoge
 *   el mapa, o lo tapa con `bottomMode="overlay"`. Se pliega a su cabecera y,
 *   con `bottomResizable`, su borde superior cambia la altura. Con
 *   `bottomSpan="main"` llega hasta el detalle; con `'full'`, el detalle se
 *   acorta por encima.
 * - **Móvil** (por debajo de `breakpoint`, medido sobre el propio layout):
 *   la barra va abajo; su botón de menú despliega las secciones encima de
 *   ella, y cada sección sube desde abajo (con un asa para ampliarla). El
 *   detalle ocupa toda la pantalla, siempre con su botón de cerrar.
 *
 * Es controlado: la sección abierta y el detalle van por `v-model`, así que
 * el proyecto decide si los enlaza con la URL (ver el README).
 *
 * Coordina piezas que también se pueden usar sueltas para montar un layout
 * propio: `GBAppTopBar`, `GBAppRail`, `GBAppDrawer` (panel de sección),
 * `GBAppDetailPanel`, `GBAppBottomPanel`, y en móvil `GBAppMobileMenu` y
 * `GBAppBottomSheet`.
 *
 * @example
 * ```vue
 * <GBAppShell :sections="secciones" v-model:active-section="seccion" v-model:detail-open="detalle">
 *   <template #brand><img src="/logo.svg" alt="Mi visor" /></template>
 *   <template #section="{ section, close, mobile }">
 *     <GBAppPanelHeader :title="section.label" :direction="mobile ? 'down' : 'left'" @close="close" />
 *     <PanelCapas v-if="section.id === 'capas'" />
 *   </template>
 *   <template #detail><FichaEstacion /></template>
 *   <GBMap :layers="capas" />
 * </GBAppShell>
 * ```
 */
const id = `gb-app-shell-${++instanceCount}`

const props = withDefaults(defineProps<AppShellProps>(), {
  activeSection: null,
  detailOpen: false,
  breakpoint: 960,
  railWidth: 56,
  drawerWidth: 320,
  drawerMode: 'push',
  switchDelay: 280,
  detailCloseButton: true,
  detailLabel: undefined,
  detailWidth: undefined,
  detailResizable: false,
  detailMinWidth: 320,
  bottomOpen: false,
  bottomCollapsed: undefined,
  bottomHeight: undefined,
  bottomResizable: false,
  bottomMinHeight: 120,
  bottomMaxHeight: '70%',
  bottomMode: 'push',
  bottomSpan: 'main',
  bottomLabel: undefined,
  bottomCloseButton: true,
  bottomCollapsible: true,
  height: '100%',
  theme: undefined,
})

const emit = defineEmits<AppShellEmits>()

defineSlots<{
  /** Contenido principal: normalmente el mapa. */
  default?: () => unknown
  /** Logos o nombre de la aplicación, en la barra. */
  brand?: () => unknown
  /** Buscador: en la barra en escritorio; en móvil, tras el botón de buscar. */
  search?: () => unknown
  /** A la derecha de la barra: menú de usuario, logos secundarios... */
  actions?: () => unknown
  /** Contenido del panel de la sección abierta. */
  section?: (props: AppShellSectionSlotProps) => unknown
  /** Contenido del panel de detalle. */
  detail?: () => unknown
  /** Contenido del panel inferior. */
  bottom?: (props: AppBottomPanelSlotProps) => unknown
  /** Cabecera propia del panel inferior (pestañas, acciones...), en lugar del título. */
  'bottom-header'?: (props: AppBottomPanelSlotProps) => unknown
}>()

const { t } = useLocale()
const theme = useResolvedTheme(() => props.theme, null)
// Lo que se ve del panel va un paso por detrás de la prop: al cambiar de
// sección, se cierra y se reabre con la nueva.
const { shownSection, isPanelOpen } = useSectionPanel({
  activeSection: () => props.activeSection,
  switchDelay: () => props.switchDelay,
})

// El ancho del detalle, la altura del panel inferior y su plegado se copian
// aquí: los paneles los cambian aunque el proyecto no enlace sus `v-model`, y
// cada uno se coloca según el otro.
const detailWidth = ref(props.detailWidth)
const bottomHeight = ref(props.bottomHeight)
const bottomCollapsed = ref(props.bottomCollapsed ?? false)

// Escritorio o móvil, según el ancho del propio layout, y dónde va cada panel.
const root = ref<HTMLElement | null>(null)
const { mobile, detailLeft, bottomRight, detailBottom } = useShellLayout({
  root,
  breakpoint: () => props.breakpoint,
  railWidth: () => props.railWidth,
  drawerWidth: () => props.drawerWidth,
  isDrawerOpen: () => isPanelOpen.value,
  panels: () => ({
    detailOpen: props.detailOpen,
    detailWidth: detailWidth.value,
    bottomOpen: props.bottomOpen,
    bottomCollapsed: bottomCollapsed.value,
    bottomHeight: bottomHeight.value,
    bottomMaxHeight: props.bottomMaxHeight,
    bottomSpan: props.bottomSpan,
  }),
})

// Las piezas de los slots (marca, buscador, menú de usuario) se adaptan solas al móvil.
provideAppShellContext({ mobile })

// ── Móvil: menú y buscador ──
const isMenuOpen = ref(false)
const isSearchOpen = ref(false)

const currentSection = computed<AppSection | undefined>(() =>
  props.sections.find((section) => section.id === shownSection.value),
)
const sectionSlotProps = computed<AppShellSectionSlotProps | null>(() =>
  currentSection.value
    ? { section: currentSection.value, close: closeSection, mobile: mobile.value }
    : null,
)

watch(
  () => props.detailWidth,
  (width) => (detailWidth.value = width),
)
watch(
  () => props.bottomHeight,
  (height) => (bottomHeight.value = height),
)
watch(
  () => props.bottomCollapsed,
  (collapsed) => (bottomCollapsed.value = collapsed ?? false),
)
watch(mobile, () => {
  isMenuOpen.value = false
  isSearchOpen.value = false
})

function toggleSection(sectionId: string): void {
  emit('update:activeSection', sectionId === props.activeSection ? null : sectionId)
}
function closeSection(): void {
  emit('update:activeSection', null)
}

// ── Detalle y panel inferior ──
function closeDetail(): void {
  emit('update:detailOpen', false)
}
function handleDetailWidth(width: number | undefined): void {
  detailWidth.value = width
  emit('update:detailWidth', width)
}
function handleBottomHeight(height: number | undefined): void {
  bottomHeight.value = height
  emit('update:bottomHeight', height)
}
function handleBottomCollapsed(collapsed: boolean): void {
  bottomCollapsed.value = collapsed
  emit('update:bottomCollapsed', collapsed)
}

function chooseFromMenu(sectionId: string): void {
  isMenuOpen.value = false
  toggleSection(sectionId)
}

/** Escape cierra lo que esté encima: menú o buscador, luego el detalle y por último el panel. */
function handleKeydown(event: KeyboardEvent): void {
  if (event.key !== 'Escape') return
  if (isMenuOpen.value) isMenuOpen.value = false
  else if (isSearchOpen.value) isSearchOpen.value = false
  else if (props.detailOpen) closeDetail()
  else if (props.activeSection !== null) closeSection()
  else return
  event.stopPropagation()
}
</script>

<style scoped lang="scss">
.gb-app-shell {
  /* Duración de todas las aperturas y cierres de las piezas (la de los visores SAIH). */
  --gb-app-transition: 0.2s cubic-bezier(0.4, 0, 0.2, 1);
  position: relative;
  display: flex;
  flex-direction: column;
  width: 100%;
  overflow: hidden;
  font-family: var(--gb-font-family, system-ui, sans-serif);
  background: var(--gb-app-panel-bg, light-dark(#e7e7e7, #212121));
  color: var(--gb-app-panel-text, light-dark(#0f172a, #f1f5f9));

  /* En móvil la barra va abajo, al alcance del pulgar. */
  &--mobile {
    flex-direction: column-reverse;
  }

  &__body {
    position: relative;
    display: flex;
    flex: 1 1 auto;
    min-height: 0;
    /* Lo de dentro del mapa (controles de Leaflet, z-index 1000) no puede tapar los paneles. */
    isolation: isolate;
  }

  /* Columna del contenido y el panel inferior; su capa queda bajo los paneles laterales. */
  &__center {
    position: relative;
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    min-width: 0;
    isolation: isolate;
    z-index: 0;
  }

  &__main {
    position: relative;
    flex: 1 1 auto;
    min-height: 0;
    isolation: isolate;
    z-index: 0;
  }

  /* ── Botones de la barra (menú y buscador en móvil) ── */
  &__bar-button {
    display: grid;
    place-items: center;
    width: 40px;
    height: 40px;
    padding: 0;
    border: none;
    border-radius: 50%;
    cursor: pointer;
  }
  &__bar-button {
    flex: none;
    background: transparent;
    color: var(--gb-app-chrome-text, #ffffff);

    &:hover {
      background: var(--gb-app-chrome-active, rgba(255, 255, 255, 0.16));
    }

    &:focus-visible {
      outline: 2px solid var(--gb-app-chrome-text, #ffffff);
      outline-offset: 2px;
    }
  }

  /* ── Móvil: buscador, encima de la barra ── */
  &__mobile-search {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    z-index: 5;
    display: flex;
    align-items: center;
    gap: var(--gb-space-2, 8px);
    padding: var(--gb-space-2, 8px) var(--gb-space-3, 12px);
    background: var(--gb-app-chrome, #1d283a);
  }

  &__mobile-search-field {
    flex: 1 1 auto;
    min-width: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .gb-app-shell {
    --gb-app-transition: 0s;
  }
}
</style>
