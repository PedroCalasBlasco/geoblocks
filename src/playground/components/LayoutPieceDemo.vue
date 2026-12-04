<template>
  <!-- Piezas de la barra: sobre el color corporativo, como en la aplicación. -->
  <GBAppTopBar v-if="piece === 'brand'"
    ><template #brand><GBAppBrand v-bind="attrs" /></template
  ></GBAppTopBar>
  <GBAppTopBar v-else-if="piece === 'search'"
    ><template #search><GBAppSearch v-bind="attrs" /></template
  ></GBAppTopBar>
  <div v-else-if="piece === 'user-menu'" class="demo-piece demo-piece--tall">
    <GBAppTopBar
      ><template #actions><GBAppUserMenu v-bind="attrs" /></template
    ></GBAppTopBar>
  </div>
  <GBAppTopBar v-else-if="piece === 'top-bar'" v-bind="attrs">
    <template #brand><strong>Marca</strong></template>
    <template #search><span class="demo-piece__slot">slot search</span></template>
    <template #actions><span class="demo-piece__slot">slot actions</span></template>
  </GBAppTopBar>

  <div v-else-if="piece === 'rail'" class="demo-piece demo-piece--row">
    <GBAppRail v-bind="attrs" />
    <p class="demo-piece__main">Contenido principal</p>
  </div>
  <div v-else-if="piece === 'panel-header'" class="demo-piece demo-piece--panel">
    <GBAppPanelHeader v-bind="attrs" />
    <p class="demo-piece__text">{{ PANEL_TEXT }}</p>
  </div>
  <div v-else-if="piece === 'drawer'" class="demo-piece demo-piece--row">
    <GBAppDrawer v-bind="attrs"
      ><p class="demo-piece__text">{{ PANEL_TEXT }}</p></GBAppDrawer
    >
    <p class="demo-piece__main">
      {{
        attrs.mode === 'overlay'
          ? 'El contenido principal queda debajo y no se mueve.'
          : 'El contenido principal se desplaza (no queda tapado).'
      }}
    </p>
  </div>
  <div v-else-if="piece === 'detail'" class="demo-piece">
    <p class="demo-piece__main">Contenido principal</p>
    <GBAppDetailPanel v-bind="attrs"
      ><p class="demo-piece__text">Ficha de la estación</p></GBAppDetailPanel
    >
  </div>
  <div v-else-if="piece === 'sheet'" class="demo-piece demo-piece--phone">
    <p class="demo-piece__main">Mapa</p>
    <GBAppBottomSheet v-bind="attrs"
      ><p class="demo-piece__text">{{ PANEL_TEXT }}</p></GBAppBottomSheet
    >
  </div>
  <div v-else-if="piece === 'mobile-menu'" class="demo-piece demo-piece--phone">
    <p class="demo-piece__main">Mapa</p>
    <GBAppMobileMenu v-bind="attrs" />
  </div>
</template>

<script setup lang="ts">
import { useAttrs } from 'vue'
import GBAppBottomSheet from '@/layout/components/GBAppBottomSheet.vue'
import GBAppBrand from '@/layout/components/GBAppBrand.vue'
import GBAppDetailPanel from '@/layout/components/GBAppDetailPanel.vue'
import GBAppDrawer from '@/layout/components/GBAppDrawer.vue'
import GBAppMobileMenu from '@/layout/components/GBAppMobileMenu.vue'
import GBAppPanelHeader from '@/layout/components/GBAppPanelHeader.vue'
import GBAppRail from '@/layout/components/GBAppRail.vue'
import GBAppSearch from '@/layout/components/GBAppSearch.vue'
import GBAppTopBar from '@/layout/components/GBAppTopBar.vue'
import GBAppUserMenu from '@/layout/components/GBAppUserMenu.vue'

/**
 * Muestra una pieza del layout en su sitio, para el playground: las de la
 * barra (marca, buscador, usuario) sobre el color corporativo; los paneles,
 * dentro de un marco con su contenido de ejemplo. Los props y los listeners
 * (`$attrs`) pasan tal cual a la pieza.
 */
const PANEL_TEXT = 'Contenido del panel: capas, avisos, mapas base...'

defineOptions({ inheritAttrs: false })
defineProps<{
  piece:
    | 'brand'
    | 'search'
    | 'user-menu'
    | 'top-bar'
    | 'rail'
    | 'panel-header'
    | 'drawer'
    | 'detail'
    | 'sheet'
    | 'mobile-menu'
}>()

// Los props llegan como $attrs desde el registro (cada pieza tiene los suyos):
// el tipo no se puede conocer aquí.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const attrs = useAttrs() as any
</script>

<style scoped lang="scss">
.demo-piece {
  position: relative;
  height: 320px;
  overflow: hidden;
  border-radius: var(--gb-radius-sm, 4px);
  background: var(--gb-app-panel-bg, light-dark(#e7e7e7, #212121));
  color: var(--gb-app-panel-text, light-dark(#0f172a, #f1f5f9));
}

.demo-piece--tall {
  height: 420px;
  background: transparent;
}

.demo-piece--row {
  display: flex;
}

.demo-piece--panel {
  max-width: 320px;
  height: auto;
}

/* Proporción de un móvil, para los paneles que solo se usan ahí. */
.demo-piece--phone {
  max-width: 375px;
  height: 560px;
}

.demo-piece__main {
  flex: 1;
  margin: 0;
  padding: var(--gb-space-4, 16px);
  color: var(--gb-color-text-muted, light-dark(#64748b, #94a3b8));
}

.demo-piece__text {
  margin: 0;
  padding: var(--gb-space-4, 16px);
}

.demo-piece__slot {
  padding: 2px 8px;
  border: 1px dashed currentColor;
  border-radius: var(--gb-radius-sm, 4px);
  opacity: 0.8;
}
</style>
