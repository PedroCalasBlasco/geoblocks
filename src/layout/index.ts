/**
 * Dominio `layout` (`@pedrocalasblasco/geoblocks/layout`): la estructura de las
 * aplicaciones de mapa (barra corporativa, barra de iconos, paneles de
 * sección y de detalle), con diseño de escritorio y móvil.
 */

export { default as GBAppShell } from './components/GBAppShell.vue'
export { default as GBAppTopBar } from './components/GBAppTopBar.vue'
export { default as GBAppRail } from './components/GBAppRail.vue'
export { default as GBAppPanelHeader } from './components/GBAppPanelHeader.vue'
export { default as GBAppDrawer } from './components/GBAppDrawer.vue'
export { default as GBAppDetailPanel } from './components/GBAppDetailPanel.vue'
export { default as GBAppBottomPanel } from './components/GBAppBottomPanel.vue'
export { default as GBAppBottomSheet } from './components/GBAppBottomSheet.vue'
export { default as GBAppMobileMenu } from './components/GBAppMobileMenu.vue'
export { default as GBAppBrand } from './components/GBAppBrand.vue'
export { default as GBAppSearch } from './components/GBAppSearch.vue'
export { default as GBAppUserMenu } from './components/GBAppUserMenu.vue'

export { useAppShellContext, type AppShellContext } from './composables/useAppShellContext'

export type {
  AppSection,
  AppShellProps,
  AppShellEmits,
  AppShellSectionSlotProps,
} from './types/AppShellProps'
export type { AppTopBarProps } from './types/AppTopBarProps'
export type { AppRailProps, AppRailEmits } from './types/AppRailProps'
export type { AppPanelHeaderProps, AppPanelHeaderEmits } from './types/AppPanelHeaderProps'
export type {
  AppBottomPanelEmits,
  AppBottomPanelMaxHeight,
  AppBottomPanelProps,
  AppBottomPanelSlotProps,
  AppBottomPanelSpan,
  AppBottomSheetEmits,
  AppBottomSheetProps,
  AppDetailPanelEmits,
  AppDetailPanelProps,
  AppDrawerMode,
  AppDrawerProps,
  AppMobileMenuEmits,
  AppMobileMenuProps,
} from './types/AppPanelsProps'
export type { AppBrandProps, AppLogo } from './types/AppBrandProps'
export type {
  AppLanguage,
  AppUser,
  AppUserMenuEmits,
  AppUserMenuProps,
} from './types/AppUserMenuProps'
