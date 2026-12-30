/**
 * Dominio `charts` (`@pedrocalasblasco/geoblocks/charts`): gráficas con el mismo API
 * para dos motores (ECharts por defecto y Chart.js), todos
 * `peerDependencies` opcionales cargadas bajo demanda:
 * instala solo el que uses.
 */

export { default as GBChart } from './components/GBChart.vue'
export { default as GBHydrographChart } from './components/GBHydrographChart.vue'
export { buildHydrograph } from './core/hydrograph'
export { columnGeometry } from './core/resolveSpec'
export { default as GBSparkline } from './components/GBSparkline.vue'
export { sparklineGeometry, sparklineTrend } from './core/sparkline'
export type { SparklineGeometry, SparklineGeometryOptions, SparklineTrend } from './core/sparkline'
export type { SparklineProps } from './types/SparklineProps'
export { default as GBPrecipitationChart } from './components/GBPrecipitationChart.vue'
export { buildPrecipitation } from './core/precipitationChart'
export {
  aggregateDepth,
  convertPrecipitation,
  cumulativeAt,
  intervalHours,
  sortByTime,
  toCumulative,
  toDepth,
  toIntensity,
  typicalIntervalMinutes,
} from './core/precipitation'
export type {
  CumulativeOptions,
  PrecipitationIntervalOptions,
  PrecipitationUnit,
} from './core/precipitation'
export { default as GBReservoirChart } from './components/GBReservoirChart.vue'
export { buildReservoir, type ReservoirLocale } from './core/reservoirChart'
export { reservoirStatistics, type ReservoirStatisticsOptions } from './core/reservoir'
export { default as GBSeasonalChart } from './components/GBSeasonalChart.vue'
export { default as GBClimogramChart } from './components/GBClimogramChart.vue'
export { default as GBAnomalyChart } from './components/GBAnomalyChart.vue'
export { buildAnomaly, type AnomalyLocale } from './core/anomalyChart'
export { anomalies, runningMean } from './core/anomaly'
export { default as GBFlowDurationChart } from './components/GBFlowDurationChart.vue'
export { buildFlowDuration, type FlowDurationLocale } from './core/flowDurationChart'
export {
  EXCEEDANCE_STEPS,
  flowDurationCurve,
  flowQuantile,
  type FlowDurationPoint,
} from './core/flowDuration'
export { default as GBRatingCurveChart } from './components/GBRatingCurveChart.vue'
export { buildRatingCurve, type RatingCurveLocale } from './core/ratingCurveChart'
export {
  curveAt,
  fitRatingCurve,
  gaugingDeviation,
  ratingDischarge,
  ratingLevel,
  type FitRatingCurveOptions,
  type Validity,
} from './core/ratingCurve'
export { default as GBWindRoseChart } from './components/GBWindRoseChart.vue'
export { default as GBCalendarChart } from './components/GBCalendarChart.vue'
export { buildCalendar, type CalendarLocale } from './core/calendarChart'
export {
  calendarThresholds,
  dailyValues,
  roundThreshold,
  type DailyValue,
} from './core/calendarClasses'
export { buildWindRose, type WindRoseLocale } from './core/windRoseChart'
export {
  speedClassIndex,
  WIND_CALM,
  WIND_SPEED_CLASSES,
  windRoseTable,
  windSector,
  type WindRoseOptions,
  type WindRoseResult,
} from './core/windRose'
export { buildClimogram, type ClimogramLocale } from './core/climogramChart'
export { climateNormals, type ClimateNormalsOptions, type ClimateSeries } from './core/climogram'
export { buildSeasonal, DEFAULT_SEASONAL_BANDS, type SeasonalLocale } from './core/seasonalChart'
export {
  DEFAULT_PERCENTILES,
  percentile,
  seasonalStatistics,
  type SeasonalStatisticsOptions,
} from './core/seasonal'
export {
  dailyValuesByDay,
  hydroYearLabel,
  hydroYearOf,
  hydroYearPoints,
  hydroYearStartDate,
  placeStatistics,
  shiftYears,
  statisticsYears,
  type DayOfYear,
  type DayValues,
  type HydroYearSelection,
} from './core/hydroYear'

export type {
  ChartLibrary,
  ChartX,
  ChartPoint,
  ChartRangePoint,
  ChartGradient,
  ChartLineStyle,
  ChartYAxis,
  ChartPanel,
  ChartSeriesType,
  ChartSeries,
  ChartXAnnotation,
  ChartYAnnotation,
  ChartAnnotations,
  ChartXAxisConfig,
  ChartTooltipConfig,
  ChartLegendConfig,
  ChartLegendPosition,
  ChartToolbarActionEvent,
  ChartToolbarButton,
  ChartToolbarChangeEvent,
  ChartToolbarChip,
  ChartToolbarConfig,
  ChartToolbarInfo,
  ChartToolbarItem,
  ChartToolbarMenu,
  ChartToolbarMenuItem,
  ChartToolbarOption,
  ChartToolbarSelect,
  ChartImageFormat,
  ChartCsvOptions,
  ChartExposed,
  ChartZoomConfig,
  ChartCalendarConfig,
  ChartCalendarOrient,
  ChartPolarCenter,
  ChartPolarConfig,
  ChartProps,
  ChartPointClickEvent,
  ChartRangeChangeEvent,
  ChartEmits,
} from './types/chart'
export type {
  HydroPoint,
  HydroForecast,
  HydroVariable,
  HydroBandStyle,
  HydroLineStyle,
  HydroObserved,
  HydroThreshold,
  HydroThresholdVariable,
  HydroBand,
  HydrographProps,
  HydrographEmits,
} from './types/HydrographProps'
export type {
  PrecipitationCumulative,
  PrecipitationEmits,
  PrecipitationProps,
  PrecipitationSeries,
  PrecipitationThreshold,
  PrecipitationToolbarConfig,
} from './types/PrecipitationProps'
export type {
  ReservoirDisplay,
  ReservoirEmits,
  ReservoirProps,
  ReservoirStatistic,
  ReservoirStatisticsYears,
} from './types/ReservoirProps'
export type {
  SeasonalBand,
  SeasonalEmits,
  SeasonalProps,
  SeasonalStatistic,
  SeasonalStatisticsYears,
  SeasonalVariable,
} from './types/SeasonalProps'
export type { ClimogramEmits, ClimogramMonth, ClimogramProps } from './types/ClimogramProps'
export type {
  AnomalyEmits,
  AnomalyMode,
  AnomalyNormal,
  AnomalyPolarity,
  AnomalyProps,
  AnomalyVariable,
} from './types/AnomalyProps'
export type {
  FlowDurationCompare,
  FlowDurationEmits,
  FlowDurationProps,
} from './types/FlowDurationProps'
export type {
  Gauging,
  RatingCurve,
  RatingCurveEmits,
  RatingCurveProps,
  RatingSegment,
} from './types/RatingCurveProps'
export type {
  WindObservation,
  WindRoseEmits,
  WindRoseProps,
  WindRoseSectors,
  WindRoseTable,
  WindSpeedUnit,
} from './types/WindRoseProps'
export type {
  CalendarAggregate,
  CalendarChartEmits,
  CalendarChartProps,
  CalendarClass,
} from './types/CalendarChartProps'
