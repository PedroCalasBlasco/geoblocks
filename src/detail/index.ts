/**
 * Dominio `detail` (`@pedrocalasblasco/geoblocks/detail`): piezas para la ficha de
 * una entidad (estación, embalse...) y tarjetas hidrológicas que reciben los
 * datos ya preparados. Puede importar de `core`, `forms` y `charts` (ver
 * docs/adr/0000-estructura-paquete.md).
 */

export { default as GBDetailHeader } from './components/GBDetailHeader.vue'
export { default as GBCard } from './components/GBCard.vue'
export { default as GBStatusBadge } from './components/GBStatusBadge.vue'
export { default as GBAlertStatus } from './components/GBAlertStatus.vue'
export { default as GBObservedSummary } from './components/GBObservedSummary.vue'
export { default as GBThresholdSummary } from './components/GBThresholdSummary.vue'
export { default as GBValueMatrix } from './components/GBValueMatrix.vue'
export { default as GBThresholdLegend } from './components/GBThresholdLegend.vue'

export {
  aggregateByInterval,
  alertLevelOf,
  exceedanceSegments,
  intervalStart,
  summarizeSeries,
  worstLevel,
} from './utils/hydro'

export type {
  AggregateKind,
  AlertThresholds,
  ExceedanceSegment,
  ExceededLevel,
  IntervalAggregate,
  MeasureSeries,
  SeriesSummary,
  TimePoint,
} from './types/hydro'
export type { CardProps } from './types/CardProps'
export type { StatusBadgeProps } from './types/StatusBadgeProps'
export type { DetailHeaderEmits, DetailHeaderProps, DetailTag } from './types/DetailHeaderProps'
export type {
  AlertStatusProps,
  ObservedSummaryEmits,
  ObservedSummaryProps,
  ThresholdLegendEmits,
  ThresholdLegendProps,
  ThresholdSummaryProps,
  ValueMatrixEmits,
  ValueMatrixProps,
} from './types/HydroCardsProps'
