/**
 * Dominio `map` (`@pedrocalasblasco/geoblocks/map`): `GBMap`, los widgets `GBMap*`,
 * el sistema de capas y de leyendas. Leaflet, MapLibre y el resto de
 * dependencias de mapas son `peerDependencies` opcionales, cargadas con
 * `import()` dinámico: solo se descargan al montar un `GBMap`.
 */

export { default as GBMap } from './components/GBMap.vue'
export type { GBMapProps, BasemapOption } from './components/GBMap.vue'
export { default as GBMapTimeControls } from './components/GBMapTimeControls.vue'
export { default as GBMapTimeRangeControls } from './components/GBMapTimeRangeControls.vue'
export { default as GBMapDayIntervalControls } from './components/GBMapDayIntervalControls.vue'
export { default as GBMapBasemapsSelector } from './components/GBMapBasemapsSelector.vue'
export { default as GBMapScale } from './components/GBMapScale.vue'
export { default as GBMapLegend } from './components/GBMapLegend.vue'
export { default as GBMapButtonToggle } from './components/GBMapButtonToggle.vue'
export { default as GBMapLocateButton } from './components/GBMapLocateButton.vue'
export { default as GBMapGoToCoordinates } from './components/GBMapGoToCoordinates.vue'
export { default as GBMapReverseGeocode } from './components/GBMapReverseGeocode.vue'
export { default as GBMapAddressSearch } from './components/GBMapAddressSearch.vue'
export { default as GBMapMeasure } from './components/GBMapMeasure.vue'
export { default as GBMapZoomControls } from './components/GBMapZoomControls.vue'
export { default as GBMapCoordinates } from './components/GBMapCoordinates.vue'
export { default as GBMapFullscreenButton } from './components/GBMapFullscreenButton.vue'
export { default as GBMapFeatureInfo } from './components/GBMapFeatureInfo.vue'
export { default as GBMapSwipe } from './components/GBMapSwipe.vue'
export { default as GBMapElevationProfile } from './components/GBMapElevationProfile.vue'
export { default as GBMapExport } from './components/GBMapExport.vue'
export { default as GBMapMinimap } from './components/GBMapMinimap.vue'

export { provideMapAdapter, useMapAdapter, useMapView } from './composables/useMapAdapter'
export {
  useLayerManager,
  type LayerManager,
  type LayerManagerEvents,
  type LayerManagerOptions,
} from './composables/useLayerManager'
export { provideGeocoder, useGeocoder } from './composables/useGeocoder'
export { provideMaplibreWorker, useMaplibreWorker } from './composables/useMaplibreWorker'
export {
  createNominatimGeocoder,
  NOMINATIM_PUBLIC_URL,
  OSM_ATTRIBUTION_TEXT,
  type NominatimGeocoderOptions,
} from './geocoding/nominatim'
export {
  EARTH_RADIUS,
  distance,
  lineLength,
  polygonPerimeter,
  polygonArea,
  destination,
  circleRing,
  circleArea,
  circlePerimeter,
  rectangleRing,
  boundsOf,
} from './utils/geodesy'
export {
  parseCoordinates,
  parseCoordinate,
  formatCoordinates,
  type CoordinateOrder,
  type CoordinateParseError,
  type CoordinateParseResult,
  type CoordinateAxis,
  type CoordinateAxisError,
  type CoordinateAxisResult,
  type CoordinateFormat,
  type HemisphereLabels,
  type FormatCoordinatesOptions,
} from './utils/coordinates'

export * from './layers'
export * from './legend'

export type {
  LatLng,
  MapBounds,
  MapViewState,
  MapAdapter,
  MapAdapterEvent,
  MapAdapterEventHandler,
  MapLibraryOption,
  MapAnimations,
  MapTarget,
  FlyToOptions,
  MapNavigation,
  MapPointerEventType,
  MapPointerEvent,
  MapPointerHandler,
  MapSelectionHandler,
  MapHoverHandler,
  MapGraphic,
  MapGraphicGeometry,
  MapGraphicStyle,
  MapInteraction,
  ScreenPoint,
  ScreenRect,
  MapImage,
  MapBaseLayer,
  MinimapOptions,
  MinimapHandle,
} from './types/map'
export type { MapButtonSize } from './types/mapButton'
export type { PointPopupContent, PointAddress, PointAddressStatus } from './types/pointPopup'
export type { MapPopupSlotProps, MapPopupTrigger } from './types/GBMapFeaturePopupProps'
export type {
  TimeControlsPosition,
  TimeControlsTheme,
  TimelineProps,
  TimelineEmits,
} from './types/TimelineProps'
export type { TimeRangeProps, TimeRangeEmits } from './types/TimeRangeProps'
export type {
  BasemapsSelectorPosition,
  BasemapsSelectorProps,
  BasemapsSelectorEmits,
} from './types/BasemapsSelectorProps'
export type { ScalePosition, ScaleMode, ScaleUnits, ScaleProps } from './types/ScaleProps'
export type { LegendPosition, LegendProps } from './types/LegendProps'
export type {
  ButtonTogglePosition,
  ButtonToggleOption,
  ButtonToggleProps,
  ButtonToggleEmits,
} from './types/ButtonToggleProps'
export type {
  LocateButtonPosition,
  LocateNavigation,
  LocateStatus,
  LocateErrorCode,
  LocatedPosition,
  LocateFunction,
  LocateButtonProps,
  LocateButtonEmits,
} from './types/LocateButtonProps'
export type {
  GoToCoordinatesPosition,
  GoToCoordinatesProps,
  GoToCoordinatesEmits,
  GoToCoordinatesInvalidEvent,
} from './types/GoToCoordinatesProps'
export type {
  ReverseGeocodePosition,
  ReverseGeocodeStatus,
  ReverseGeocodeErrorEvent,
  ReverseGeocodeProps,
  ReverseGeocodeEmits,
} from './types/ReverseGeocodeProps'
export type {
  AddressSearchPosition,
  AddressSearchErrorEvent,
  AddressSearchProps,
  AddressSearchEmits,
} from './types/AddressSearchProps'
export type {
  MeasureTool,
  MeasurePosition,
  MeasureGeometry,
  MeasureResult,
  MeasureProps,
  MeasureEmits,
} from './types/MeasureProps'
export type {
  ZoomControlsPosition,
  ZoomControlsCompass,
  ZoomControlsProps,
  ZoomControlsEmits,
} from './types/ZoomControlsProps'
export type {
  CoordinatesPosition,
  CoordinatesProps,
  CoordinatesEmits,
} from './types/CoordinatesProps'
export type {
  FullscreenButtonPosition,
  FullscreenButtonProps,
  FullscreenButtonEmits,
} from './types/FullscreenButtonProps'
export type {
  FeatureInfoPosition,
  FeatureInfoFieldType,
  FeatureInfoField,
  FeatureInfoRow,
  FeatureInfoProps,
  FeatureInfoEmits,
  FeatureInfoSlotProps,
  FeatureInfoSlots,
} from './types/FeatureInfoProps'
export type { SwipeOrientation, SwipeProps, SwipeEmits } from './types/SwipeProps'
export type { ExportPosition, ExportProps, ExportEmits } from './types/ExportProps'
export type { MinimapPosition, MinimapProps, MinimapEmits } from './types/MinimapProps'
export type {
  ElevationProfilePosition,
  ElevationProvider,
  ElevationProfilePoint,
  ElevationProfileStats,
  ElevationProfile,
  ElevationProfileProps,
  ElevationProfileEmits,
  ElevationProfileChartSlotProps,
  ElevationProfileSlots,
} from './types/ElevationProfileProps'
export type {
  DayIntervalAlert,
  DayIntervalSelection,
  DayIntervalProps,
  DayIntervalEmits,
} from './types/DayIntervalProps'
export type {
  LayerType,
  LayerKind,
  GeoJsonGeometry,
  GeoJsonFeature,
  GeoJsonFeatureCollection,
  LayerCapabilities,
  GeoJSONOptions,
  TopoJSONTopology,
  TopoJSONOptions,
  KMLOptions,
  WMSOptions,
  WFSOptions,
  TilesOptions,
  WMTSOptions,
  COGColorScale,
  RasterRampName,
  COGOptions,
  MVTOptions,
  VectorFieldOptions,
  VectorFieldData,
  VectorFieldTime,
  VectorFieldGrid,
  VectorFieldRecord,
  VectorFieldImage,
  VectorFieldDirection,
  VectorFieldGradient,
  VectorFieldMask,
  VectorFieldMaskGeometry,
  VectorFieldThreshold,
  FramesOptions,
  LayerFrame,
  TileFrame,
  ImageFrame,
  WmsFrame,
  GeoServerOptions,
  LayerTypeOptions,
  LayerConfig,
  LayerLoadedEvent,
  FeatureSelectedEvent,
} from './types/layers'
export type {
  StyleMatch,
  StyleSteps,
  StyleInterpolate,
  StyleZoom,
  StyleValue,
  StyleValueLegend,
  ColorValue,
  NumberValue,
  StyleFilterValue,
  StyleFilter,
  StrokeStyle,
  PointStyle,
  PointSymbolType,
  MarkerShape,
  MarkerAnchor,
  IconStyleValue,
  LineStyle,
  LineCasingStyle,
  LineArrowsStyle,
  LineGradientStop,
  PolygonStyle,
  PolygonPatternStyle,
  PolygonPatternKind,
  PolygonExtrusionStyle,
  LabelStyle,
  LabelHalo,
  LabelPosition,
  SymbolStyle,
  StyleRule,
  FeatureStateStyle,
  FeatureStates,
  ClusterAggregate,
  ClusterCountStyle,
  ClusterDonut,
  ClusterStyle,
  HeatmapColorStop,
  HeatmapStyle,
  RasterResampling,
  LineFlowStyle,
  LineWavesStyle,
  ParticlesStyle,
  CrestsStyle,
  CrestsMode,
  ArrowsStyle,
  BarbsStyle,
  BarbsUnits,
  StreamlinesStyle,
  StreamlinesFlowStyle,
  CloudsStyle,
  CloudsLook,
  PrecipitationStyle,
  PrecipitationLook,
  PrecipitationSnowLine,
  FramesStyle,
  FieldTimeStyle,
  PointPulseStyle,
  LayerAnimation,
  RasterStyle,
  ZoomNumberValue,
  LayerStyle,
} from './types/style'
export { evaluateStyleValue, matchesFilter } from './utils/styleExpressions'
export { classify, numericValues, type ClassificationMethod } from './utils/classify'
export {
  choropleth,
  styleByCategory,
  proportionalSymbols,
  sequentialColors,
  type ThematicData,
  type ChoroplethOptions,
  type CategoryStyleOptions,
  type ProportionalSymbolsOptions,
} from './utils/thematic'
export type {
  LegendType,
  LegendSource,
  LegendSymbol,
  LegendItem,
  LegendRamp,
  LegendCapabilities,
  LegendAdapter,
  LegendContext,
} from './types/legend'
export type {
  Geocoder,
  GeocodeResult,
  GeocodeSearchOptions,
  ReverseGeocodeOptions,
} from './types/geocoding'
