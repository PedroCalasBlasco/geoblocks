/**
 * Dominio `core`: tema, tokens de diseño y utilidades comunes a todos los
 * dominios. No depende de ningún otro dominio.
 */

import './styles/tokens.css'

export {
  provideTheme,
  useTheme,
  useResolvedTheme,
  useTokens,
  type ThemeContext,
} from './composables/useTheme'
export { useClickOutside } from './composables/useClickOutside'
export {
  provideLocale,
  useLocale,
  type LocaleCode,
  type LocaleContext,
  type LocaleDefinition,
} from './composables/useLocale'
export type { Message, MessageKey, Messages, PluralMessage } from './i18n/messages'
export { createTranslator, type MessageParams, type Translate } from './i18n/translate'
export {
  formatNumber,
  formatDate,
  formatDuration,
  formatUnit,
  formatLength,
  formatArea,
  MISSING_VALUE,
  type DateFormat,
  type DatePreset,
  type MeasureUnit,
  type FormatNumberOptions,
  type FormatDateOptions,
  type FormatDurationOptions,
  type FormatUnitOptions,
  type FormatMeasureOptions,
  type UnitSystem,
} from './utils/format'
export { readTokens, resolveCssColor } from './utils/readTokens'
export {
  csvSeparators,
  csvText,
  csvNumber,
  csvDate,
  joinCsv,
  downloadCsv,
  type CsvSeparators,
  type CsvSeparatorOptions,
} from './utils/csv'
export { default as GBIcon } from './components/GBIcon.vue'
export type { IconProps } from './types/IconProps'
export { default as GBStatusBadge } from './components/GBStatusBadge.vue'
export type { StatusBadgeProps } from './types/StatusBadgeProps'
export { provideIcons, useIconResolver, isSvgPath } from './composables/useIcons'
export type { IconComponentValue, IconResolver, IconValue, ResolvedIcon } from './types/icon'
export { nearestTimeIndex } from './utils/time'

export type {
  ThemeMode,
  ThemeTokens,
  DataTokens,
  OverlayTokens,
  AlertLevel,
  AlertTokens,
  FontSizeToken,
  SpaceToken,
  ZIndexLayer,
} from './types/theme'
export type { WidgetPosition } from './types/common'
