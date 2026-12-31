# @pedrocalasblasco/geoblocks

[![npm](https://img.shields.io/npm/v/@pedrocalasblasco/geoblocks)](https://www.npmjs.com/package/@pedrocalasblasco/geoblocks)
[![CI](https://github.com/PedroCalasBlasco/geoblocks/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/PedroCalasBlasco/geoblocks/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

**English** · [Español](https://github.com/PedroCalasBlasco/geoblocks/blob/main/README.es.md)

**GeoBlocks**: **Vue 3 + TypeScript** components for building map viewers and hydrological data viewers. It includes the **maps** domain (engine-agnostic: Leaflet or MapLibre), **charts** (ECharts or Chart.js), **layout**, **forms**, **detail** (station sheets) and **tables**.

**[Demo and interactive docs](https://pedrocalasblasco.github.io/geoblocks/)**: every component with its props editable live, a composer for widgets over the map and a layer style testbed.

The library speaks Spanish (Spain) by default and ships English (`en`, British, and `en-US`): see [Language and formats](#language-and-formats).

## Installation

```bash
npm install @pedrocalasblasco/geoblocks
```

This installs the library and `date-fns`; the project provides `vue` (3.4 or later). The package is ESM only and uses no bundler-specific syntax, so there is no need to configure Vite or any other bundler. Of the map and chart engines, install only the ones you use; the app imports the map engine's CSS (see [Getting started](#getting-started)).

### Optional engines

Map and chart engines **are not installed automatically**: add only the ones you use, in these versions.

| To use                                                          | Install                                                                                          |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `GBMap` with Leaflet                                            | `leaflet@^1.9`                                                                                   |
| `GBMap` with MapLibre                                           | `maplibre-gl@^6`                                                                                 |
| MVT layers in Leaflet                                           | `leaflet.vectorgrid@^1.3`                                                                        |
| Point clusters (`style.cluster`) in Leaflet                     | `supercluster@^9.1`                                                                              |
| COG layers                                                      | Leaflet: `georaster@^1.6 georaster-layer-for-leaflet@^4.1` · MapLibre: `@geomatico/maplibre-cog-protocol@^0.9` |
| TopoJSON / KML / KMZ layers                                     | `topojson-client@^3.1` / `@tmcw/togeojson@^7.1` / plus `fflate@^0.8`                             |
| Charts with ECharts (default)                                   | `echarts@^6`                                                                                     |
| Charts with Chart.js                                            | `chart.js@^4.4 chartjs-plugin-annotation@^3 chartjs-plugin-zoom@^2 chartjs-adapter-date-fns@^3`  |

They are optional `peerDependencies` (`peerDependenciesMeta`): npm does not install them, but it warns if you install an incompatible version. They are loaded with dynamic `import()` only when used, and if one is missing, the component that needs it shows a readable error in its place.

**TypeScript**: the `map-ready` event and `GBMap`'s `mapInstanceRef` give the native map, typed as `L.Map | MapLibreMap`. If you compile without `skipLibCheck` (the `create-vue` template turns it on), install the types of both engines even if you only use one: `@types/leaflet` and `maplibre-gl`, which ships its own.

### Getting started

```ts
// main.ts
import '@pedrocalasblasco/geoblocks/style.css' // theme tokens and component styles
import 'leaflet/dist/leaflet.css' // if you use map-library="leaflet"
import 'maplibre-gl/dist/maplibre-gl.css' // if you use map-library="maplibre"
```

```vue
<script setup lang="ts">
import { provideTheme } from '@pedrocalasblasco/geoblocks'
import { GBMap, GBMapTimeControls } from '@pedrocalasblasco/geoblocks/map'
import { ref } from 'vue'

provideTheme('auto')

const timeline = [/* ... Date[] ... */]
const index = ref(0)
const playing = ref(false)
</script>

<template>
  <GBMap map-library="leaflet" :center="[40.4168, -3.7038]" :zoom="6">
    <GBMapTimeControls
      :timeline="timeline"
      v-model:current-time-index="index"
      v-model:is-playing="playing"
    />
  </GBMap>
</template>
```

`GBMap` does not import its engine's CSS: the app imports it, only for the engine it uses. If it is missing, the map renders out of place, and `GBMap` warns once in the console with the line to add. With MapLibre, the app also gives it its worker's URL (see [The MapLibre worker](#the-maplibre-worker)).

## Domains and entry points

Each domain is imported from its own subpath, so a project only loads what it uses:

| Import                         | Contents                                                                                        |
| ------------------------------ | ----------------------------------------------------------------------------------------------- |
| `@pedrocalasblasco/geoblocks`           | `core`: theme and tokens (`provideTheme`, `readTokens`...), language (`provideLocale`, `useLocale`, `createTranslator`), formatters (`formatNumber`, `formatDate`, `formatDuration`, `formatUnit`), CSV (`downloadCsv`...) and `GBIcon` |
| `@pedrocalasblasco/geoblocks/map`       | `GBMap`, the `GBMap*` widgets, layers (`useLayerManager`, `geoServerLayer`...), legends and their types |
| `@pedrocalasblasco/geoblocks/charts`    | `GBChart`, `GBHydrographChart`, `GBPrecipitationChart`, `GBReservoirChart`, `GBSeasonalChart`, `GBClimogramChart`, `GBAnomalyChart`, `GBFlowDurationChart`, `GBRatingCurveChart`, `GBWindRoseChart` and `GBCalendarChart`, with ECharts or Chart.js (your choice) |
| `@pedrocalasblasco/geoblocks/layout`    | `GBAppShell` and its `GBApp*` pieces (bar, brand, search, user menu, icon rail, panels): the structure of map applications |
| `@pedrocalasblasco/geoblocks/forms`     | Form primitives: `GBButton`, `GBIconButton`, `GBInput`, `GBSelect`, `GBCheckbox`, `GBSwitch`, `GBRadioGroup`, `GBDatePicker`, `GBDateRangePicker`, `GBSearchInput`, `GBSlider`, `GBFormField`, and for panels `GBCollapsible` and `GBTreeList` |
| `@pedrocalasblasco/geoblocks/detail`    | A station sheet: `GBDetailHeader`, `GBCard`, `GBStatusBadge` and hydrological cards (`GBAlertStatus`, `GBObservedSummary`, `GBThresholdSummary`, `GBValueMatrix`, `GBThresholdLegend`) |
| `@pedrocalasblasco/geoblocks/table`     | Data tables: `GBTable`, `GBTableToolbar` and `GBTablePagination` (controlled, no dependencies), `useTableState` to search, filter, sort and paginate in the client, and pure functions (`sortRows`, `filterRows`, `paginate`, `tableToCsv`...) |
| `@pedrocalasblasco/geoblocks/style.css` | Theme tokens and the styles of every component                                                 |

Importing only the root loads nothing map-related: neither Leaflet or MapLibre code nor their types. Measured in a test project, it adds ~1 kB to the bundle compared with an app that only uses Vue.

## Components

| Component                                                               | Import    | What it is                                                                   | Depends on                          |
| ----------------------------------------------------------------------- | --------- | ---------------------------------------------------------------------------- | ----------------------------------- |
| [`GBMap`](src/map/components/GBMap.vue)                                 | `/map`    | Map container with layers and basemaps                                       | `leaflet` or `maplibre-gl` (your choice) |
| [`GBMapTimeControls`](src/map/components/GBMapTimeControls.vue)         | `/map`    | Playback of a timeline (play/pause, step by step, slider)                    | —                                   |
| [`GBMapTimeRangeControls`](src/map/components/GBMapTimeRangeControls.vue) | `/map`  | Selection of a time range with two handles                                   | —                                   |
| [`GBMapDayIntervalControls`](src/map/components/GBMapDayIntervalControls.vue) | `/map` | Hourly intervals per day, colored by alert                                | —                                   |
| [`GBMapBasemapsSelector`](src/map/components/GBMapBasemapsSelector.vue) | `/map`    | Basemap selector with thumbnails                                             | —                                   |
| [`GBMapScale`](src/map/components/GBMapScale.vue)                       | `/map`    | Map scale (graduated bar or numeric ratio)                                   | —                                   |
| [`GBMapLegend`](src/map/components/GBMapLegend.vue)                     | `/map`    | Legend of the dynamic layers                                                 | —                                   |
| [`GBMapButtonToggle`](src/map/components/GBMapButtonToggle.vue)         | `/map`    | Single-choice button group                                                   | —                                   |
| [`GBMapLocateButton`](src/map/components/GBMapLocateButton.vue)         | `/map`    | Go to my location (with an accuracy circle) and follow it                    | —                                   |
| [`GBMapGoToCoordinates`](src/map/components/GBMapGoToCoordinates.vue)   | `/map`    | Go to a typed latitude and longitude (decimal or degrees) and drop a marker  | —                                   |
| [`GBMapReverseGeocode`](src/map/components/GBMapReverseGeocode.vue)     | `/map`    | What's here? Click the map to get the address, with copy and go to the point | —                                   |
| [`GBMapAddressSearch`](src/map/components/GBMapAddressSearch.vue)       | `/map`    | Search for an address: results with name and type, flight and marker         | —                                   |
| [`GBMapMeasure`](src/map/components/GBMapMeasure.vue)                   | `/map`    | Measure: line, polygon, rectangle and circle, with the live measurement      | —                                   |
| [`GBMapZoomControls`](src/map/components/GBMapZoomControls.vue)         | `/map`    | Zoom in, zoom out, home view and compass in the library's style              | —                                   |
| [`GBMapCoordinates`](src/map/components/GBMapCoordinates.vue)           | `/map`    | Live cursor coordinates and zoom; click to pin and copy them                 | —                                   |
| [`GBMapFullscreenButton`](src/map/components/GBMapFullscreenButton.vue) | `/map`    | Puts the map, with its widgets, in fullscreen                                | —                                   |
| [`GBMapFeatureInfo`](src/map/components/GBMapFeatureInfo.vue) | `/map`    | Card with the attributes of the clicked feature, with a slot template        | —                                   |
| [`GBMapSwipe`](src/map/components/GBMapSwipe.vue)                       | `/map`    | Swipe to compare layers (before and after a flood)                           | —                                   |
| [`GBMapElevationProfile`](src/map/components/GBMapElevationProfile.vue) | `/map`    | Elevation profile of a drawn line, with heights provided by the project      | —                                   |
| [`GBMapExport`](src/map/components/GBMapExport.vue)                     | `/map`    | Downloads the map view as a PNG, with legend, scale and attribution          | —                                   |
| [`GBMapMinimap`](src/map/components/GBMapMinimap.vue)                   | `/map`    | Overview map with the view's box; click and drag to move it                  | —                                   |
| [`GBChart`](src/charts/components/GBChart.vue)                          | `/charts` | Cartesian chart: lines, bars, areas, bands and scatter; 1–4 Y axes, panels   | `echarts` or `chart.js` (your choice) |
| [`GBHydrographChart`](src/charts/components/GBHydrographChart.vue)      | `/charts` | Hydrograph: precipitation, discharge (and inflow/outflow), volume and level, observed and forecast, thresholds | `GBChart`'s engine |
| [`GBPrecipitationChart`](src/charts/components/GBPrecipitationChart.vue) | `/charts` | Observed and forecast precipitation in mm/h or mm, with each series' accumulation | `GBChart`'s engine             |
| [`GBReservoirChart`](src/charts/components/GBReservoirChart.vue)        | `/charts` | Reservoir: the current hydrological year against the historical min–max band and mean, with capacity | `GBChart`'s engine |
| [`GBSeasonalChart`](src/charts/components/GBSeasonalChart.vue)          | `/charts` | Seasonal: the current hydrological year against historical percentile bands and the median, for any variable | `GBChart`'s engine |
| [`GBClimogramChart`](src/charts/components/GBClimogramChart.vue)        | `/charts` | Climogram: monthly precipitation as bars and temperature as a line, with the optional Gaussen scale and dry period | `GBChart`'s engine |
| [`GBAnomalyChart`](src/charts/components/GBAnomalyChart.vue)            | `/charts` | Anomaly: diverging bars against the normal (difference or %), with an optional running mean | `GBChart`'s engine |
| [`GBFlowDurationChart`](src/charts/components/GBFlowDurationChart.vue) | `/charts` | Flow duration curve: the flow exceeded for each % of the time, on a log axis, with Q10/Q50/Q90 and curves to compare | `GBChart`'s engine |
| [`GBRatingCurveChart`](src/charts/components/GBRatingCurveChart.vue) | `/charts` | Rating curve: stage–discharge curves with their validity, gaugings with their deviation, tolerance band and current stage | `GBChart`'s engine |
| [`GBWindRoseChart`](src/charts/components/GBWindRoseChart.vue) | `/charts` | Wind rose: frequency by direction and speed class, with the calms in the centre | `GBChart`'s engine |
| [`GBCalendarChart`](src/charts/components/GBCalendarChart.vue) | `/charts` | Heat calendar: one cell per day in the colour of its class (round thresholds, fixed ones or alert levels) | `GBChart`'s engine |
| [`GBSparkline`](src/charts/components/GBSparkline.vue)                  | `/charts` | Small series without axes for tables and cards (pure SVG, no engine)         | —                                   |
| [`GBAppShell`](src/layout/components/GBAppShell.vue)                    | `/layout` | Map application layout: bar, icons, section and detail panels; desktop and mobile | —                              |
| [`GBAppTopBar`](src/layout/components/GBAppTopBar.vue)                  | `/layout` | Corporate top bar (brand, search, actions)                                   | —                                   |
| [`GBAppRail`](src/layout/components/GBAppRail.vue)                      | `/layout` | Vertical rail of section icons                                               | —                                   |
| [`GBAppPanelHeader`](src/layout/components/GBAppPanelHeader.vue)        | `/layout` | Panel header: title and a close button with an arrow                         | —                                   |
| [`GBAppBrand`](src/layout/components/GBAppBrand.vue)                    | `/layout` | Logos, name and subtitle of the application in the bar                       | —                                   |
| [`GBAppSearch`](src/layout/components/GBAppSearch.vue)                  | `/layout` | The bar's search box (built on `GBSearchInput`)                              | —                                   |
| [`GBAppUserMenu`](src/layout/components/GBAppUserMenu.vue)              | `/layout` | Avatar with the user menu: theme, language and sign out                      | —                                   |
| [`GBAppDrawer`](src/layout/components/GBAppDrawer.vue)                  | `/layout` | Desktop section panel that pushes or covers the content                      | —                                   |
| [`GBAppDetailPanel`](src/layout/components/GBAppDetailPanel.vue)        | `/layout` | Detail panel that slides in from the right                                   | —                                   |
| [`GBAppBottomPanel`](src/layout/components/GBAppBottomPanel.vue)        | `/layout` | Bottom panel for a table or a long series: open, collapsed or closed         | —                                   |
| [`GBAppBottomSheet`](src/layout/components/GBAppBottomSheet.vue)        | `/layout` | Mobile panel that rises from the bottom, with a handle to expand it          | —                                   |
| [`GBAppMobileMenu`](src/layout/components/GBAppMobileMenu.vue)          | `/layout` | Mobile section menu, above the bar                                           | —                                   |
| [`GBMenu`](src/forms/components/GBMenu.vue)                             | `/forms`  | Button that opens a menu of actions, checkboxes and radios                   | —                                   |
| [`GBButton`](src/forms/components/GBButton.vue)                         | `/forms`  | Primary / secondary / ghost / danger button, with icon and loading state     | —                                   |
| [`GBIconButton`](src/forms/components/GBIconButton.vue)                 | `/forms`  | Square icon-only button; optionally a toggle (`v-model:pressed`)             | —                                   |
| [`GBInput`](src/forms/components/GBInput.vue)                           | `/forms`  | Text or number field: icons, unit, clear, decimal comma                      | —                                   |
| [`GBSelect`](src/forms/components/GBSelect.vue)                         | `/forms`  | Dropdown with search, multiple selection with chips and groups               | —                                   |
| [`GBCheckbox`](src/forms/components/GBCheckbox.vue)                     | `/forms`  | Boolean or group checkbox, with an indeterminate state                       | —                                   |
| [`GBSwitch`](src/forms/components/GBSwitch.vue)                         | `/forms`  | On/off switch                                                                | —                                   |
| [`GBRadioGroup`](src/forms/components/GBRadioGroup.vue)                 | `/forms`  | Single-choice options                                                        | —                                   |
| [`GBDatePicker`](src/forms/components/GBDatePicker.vue)                 | `/forms`  | Date (and optional time): typed or picked in a calendar                      | —                                   |
| [`GBDateRangePicker`](src/forms/components/GBDateRangePicker.vue)       | `/forms`  | Period with shortcuts (last 24 h, hydrological year...) and calendar         | —                                   |
| [`GBSearchInput`](src/forms/components/GBSearchInput.vue)               | `/forms`  | Search box with asynchronous suggestions (`fetchSuggestions`)                | —                                   |
| [`GBSlider`](src/forms/components/GBSlider.vue)                         | `/forms`  | Slider (native range) with the formatted value (`format`)                    | —                                   |
| [`GBCollapsible`](src/forms/components/GBCollapsible.vue)               | `/forms`  | Collapsible section with title, counter and actions (`v-model:open`)         | —                                   |
| [`GBTreeList`](src/forms/components/GBTreeList.vue)                     | `/forms`  | Tree with selection (layers, stations, scenarios), opacity and actions       | —                                   |
| [`GBFormField`](src/forms/components/GBFormField.vue)                   | `/forms`  | Label, help and error linked to any control                                  | —                                   |
| [`GBDetailHeader`](src/detail/components/GBDetailHeader.vue)            | `/detail` | Header of a sheet: title, tags and close, sticky at the top                  | —                                   |
| [`GBCard`](src/detail/components/GBCard.vue)                            | `/detail` | Card with title, actions, loading skeleton and a no-data text                | —                                   |
| [`GBStatusBadge`](src/core/components/GBStatusBadge.vue)              | `/detail` | Pill for an alert level (normal, yellow, orange, red)                        | —                                   |
| [`GBAlertStatus`](src/detail/components/GBAlertStatus.vue)              | `/detail` | Current (observed) or forecast (maximum of the forecasts) alert level        | —                                   |
| [`GBObservedSummary`](src/detail/components/GBObservedSummary.vue)      | `/detail` | Latest and maximum observed values, with their date and level                | —                                   |
| [`GBThresholdSummary`](src/detail/components/GBThresholdSummary.vue)    | `/detail` | Threshold exceedances by series and level                                    | —                                   |
| [`GBValueMatrix`](src/detail/components/GBValueMatrix.vue)              | `/detail` | Table of values per interval (min./mean/max.) tinted by level                | —                                   |
| [`GBThresholdLegend`](src/detail/components/GBThresholdLegend.vue)      | `/detail` | Thresholds with their value; highlights one (e.g. in the hydrograph)         | —                                   |
| [`GBTable`](src/table/components/GBTable.vue)                          | `/table`  | Data table: sorting, selection, keyboard, pinned and resizable columns, cards | —                                   |
| [`GBTableToolbar`](src/table/components/GBTableToolbar.vue)            | `/table`  | Table toolbar: search, filters, row count, visible columns and export        | —                                   |
| [`GBTablePagination`](src/table/components/GBTablePagination.vue)      | `/table`  | Table pagination: row range, page buttons and rows per page                  | —                                   |
| [`GBIcon`](src/core/components/GBIcon.vue)                              | root      | Icon from any library: path (`@mdi/js`), component or name (`provideIcons`)  | —                                   |

The `GBMap*` control widgets depend on no map library; the dependencies in the last column are optional engines the project installs only if it uses them (see [Optional engines](#optional-engines)).

## `map` domain components

- **[`GBMap`](src/map/components/GBMap.vue)**: map container. It creates a Leaflet or MapLibre GL JS map (your choice) and shows an OpenStreetMap basemap by default. Its default slot holds the widgets positioned over the map, and its `#popup` slot, the layers' popup with whatever content you want. See [Layer popup](#layer-popup).
- **[`GBMapTimeControls`](src/map/components/GBMapTimeControls.vue)**: playback of a timeline (play/pause, step by step and slider). You can customize the handle color (`accent-color`), the track color (`track-color`) and the formats of the date, the time and the limits (`date-format`, `time-format`, `limits-format`): a preset (`'date'`), `Intl` options or a pattern (`{ pattern: 'EEE d MMM' }`); `:time-format="false"` hides the time.
- **[`GBMapTimeRangeControls`](src/map/components/GBMapTimeRangeControls.vue)**: selection of a time **range** with two handles on a double slider. Colors and formats are customized with the same props as `GBMapTimeControls`.
- **[`GBMapDayIntervalControls`](src/map/components/GBMapDayIntervalControls.vue)**: selector of hourly intervals grouped by day (e.g. 6 h blocks × 3 days), colored by alert/severity.
- **[`GBMapBasemapsSelector`](src/map/components/GBMapBasemapsSelector.vue)**: basemap selector with thumbnails.
- **[`GBMapScale`](src/map/components/GBMapScale.vue)**: map scale (graduated bar or numeric ratio).
- **[`GBMapLegend`](src/map/components/GBMapLegend.vue)**: legend of the dynamic layers, generated by layer type. The one for vector layers comes from their `LayerConfig.style` (see [Legend and thematic maps](#legend-and-thematic-maps)).
- **[`GBMapButtonToggle`](src/map/components/GBMapButtonToggle.vue)**: single-choice button group.
- **[`GBMapLocateButton`](src/map/components/GBMapLocateButton.vue)**: on/off "my location" button. It takes the map to the user's position (flying or jumping) and draws it with its accuracy circle; with `follow`, it tracks it while active. Another click turns it off. See [My location](#my-location) and [Point popup](#point-popup).
- **[`GBMapGoToCoordinates`](src/map/components/GBMapGoToCoordinates.vue)**: button that opens a panel with a field for the latitude and another for the longitude. It validates them as you type, takes the map there (flying or jumping) and drops a marker. See [Go to coordinates](#go-to-coordinates) and [Point popup](#point-popup).
- **[`GBMapReverseGeocode`](src/map/components/GBMapReverseGeocode.vue)**: "what's here?". It turns on a mode in which a click on the map shows the point's address and its coordinates, with buttons to copy them and go to the point. See [What's here?](#whats-here).
- **[`GBMapAddressSearch`](src/map/components/GBMapAddressSearch.vue)**: floating address search. It lists the results (name and type) and, when you pick one, flies to its extent or its point, drops a marker and shows its coordinates with buttons to copy them and go back. See [Search for an address](#search-for-an-address).
- **[`GBMapMeasure`](src/map/components/GBMapMeasure.vue)**: measuring bar with line, polygon, rectangle and circle. It shows the length, perimeter, area and radius live, measured on the sphere, in metric or imperial units. See [Measure](#measure).
- **[`GBMapZoomControls`](src/map/components/GBMapZoomControls.vue)**: zoom in, zoom out and home view in the library's style, to replace the engine's native buttons. In MapLibre it adds a compass that turns the map back to north. See [Zoom and view](#zoom-and-view).
- **[`GBMapCoordinates`](src/map/components/GBMapCoordinates.vue)**: live cursor coordinates (degrees or decimals) and the zoom. A click pins them with a marker and lets you copy them. See [Cursor coordinates](#cursor-coordinates).
- **[`GBMapFullscreenButton`](src/map/components/GBMapFullscreenButton.vue)**: puts the map, with its widgets, in fullscreen. See [Fullscreen](#fullscreen).
- **[`GBMapFeatureInfo`](src/map/components/GBMapFeatureInfo.vue)**: card with the attributes of the feature clicked in the layers you choose, each with its title and attributes, written according to their type, and with the feature marked as selected in its layer. Slots change the template. See [Feature info](#feature-info).
- **[`GBMapSwipe`](src/map/components/GBMapSwipe.vue)**: swipe to compare layers, e.g. before and after a flood. A draggable bar shows some layers on one side and others on the other. See [Swipe](#swipe).
- **[`GBMapElevationProfile`](src/map/components/GBMapElevationProfile.vue)**: elevation profile along a line drawn on the map (or given by the project), with the heights from a project function. See [Elevation profile](#elevation-profile).
- **[`GBMapExport`](src/map/components/GBMapExport.vue)**: button that downloads the map view as a PNG, with the legend, a graphic scale, the layers' attribution and an optional title. See [Export the map](#export-the-map).
- **[`GBMapMinimap`](src/map/components/GBMapMinimap.vue)**: small overview map, zoomed out, that shows the view as a box. A click centers the map there and dragging the box moves it. See [Overview map](#overview-map).

### Button size

The widgets that are buttons (`GBMapZoomControls`, `GBMapMeasure`, `GBMapLocateButton`, `GBMapGoToCoordinates`, `GBMapReverseGeocode`, `GBMapAddressSearch`, `GBMapElevationProfile`, `GBMapFullscreenButton`, `GBMapExport`, `GBMapMinimap` and `GBMapButtonToggle`) come in three sizes with the `size` prop: `'sm'` (32 px), `'md'` (40 px, the default) and `'lg'` (48 px). The icon scales with it; in `GBMapButtonToggle` the text and its padding change, and in `GBMapMinimap`, the collapse button.

```vue
<GBMap :zoom-control="false">
  <GBMapZoomControls size="lg" />
  <GBMapFullscreenButton size="lg" />
</GBMap>
```

### Why it is map-agnostic

No control widget imports a map library: only `GBMap`, the layer system and the engine adapters (`src/map/adapters/`) do, and optionally (see below). The rest are **controlled** components: they receive their data (timeline, range, alerts...) as already-resolved props and emit events (`update:*`, `*-changed`). The consuming project decides what to do with them (e.g. update the parameters of a time layer in its own store). None of them depends on Pinia, Vuex or any store.

### Map adapter

`GBMap` provides the widgets in its slot with a `MapAdapter` with which, without knowing which engine is underneath, they move the view, draw their graphics and request an interaction mode. It works the same with Leaflet and with MapLibre, and survives recreating the map (changing the engine or the basemap). For a widget outside the map, `GBMap` exposes it as `adapter` (pass it with the `map-adapter` prop):

```ts
const adapter = useMapAdapter() // inside a widget in GBMap's slot

// Fly to a point or fit an extent (no animation if the system asks for reduced motion).
adapter.flyTo?.({ center: { lat: 40.4168, lng: -3.7038 }, zoom: 15 })
adapter.flyTo?.({ bounds: { north: 40.6, south: 40.3, east: -3.5, west: -3.9 }, padding: 24 })

// Your own graphics (GeoJSON, [lng, lat]), above the layers. Each widget uses its own id.
adapter.setGraphics?.('my-widget', [
  { id: 'point', geometry: { type: 'Point', coordinates: [-3.7038, 40.4168] } },
])

// Interaction mode: cursor, double click, and clicks only for the widget (GBMap stops emitting map-click).
adapter.setInteraction?.('my-widget', { cursor: 'crosshair', doubleClickZoom: false, captureClicks: true })
const stop = adapter.onPointer?.('click', ({ latlng }) => console.log(latlng))

// Pixels of a coordinate inside the map (null without a map), e.g. to place a popup over it.
adapter.project?.({ lat: 40.4168, lng: -3.7038 }) // { x: 512, y: 300 }

// The feature under the pointer (only when it changes; null when leaving), and highlighting it from
// outside, e.g. when hovering its row in a table. The same as GBMap's feature-hovered event.
const stopHover = adapter.onFeatureHovered?.((event) => console.log(event?.properties))
adapter.setHoveredFeature?.({ layerId: 'estaciones', feature, properties: {}, coordinates: [0, 0] })

// Clip a layer to a screen rectangle (what GBMapSwipe does); null removes it.
adapter.setLayerClip?.('orto-crecida', { x: 0, y: 0, width: 300, height: 400 })

// The view as an image, with layers and graphics but no widgets (what GBMapExport uses).
const image = await adapter.captureImage?.() // { canvas, width, height, pixelRatio, attribution }

// A minimap of the same engine in an element (what GBMapMinimap uses); it is recreated with the map.
const minimap = adapter.createMinimap?.(element, { zoomOffset: 5, minZoom: 0, maxZoom: 18 })
minimap?.destroy()
```

`onPointer` accepts `click`, `dblclick`, `pointermove`, `pointerleave` (the cursor leaves the map) and `contextmenu`.

The same flight is on `GBMap`'s ref: `mapRef.value.flyTo(target)`.

### Layer styles

Vector layers (`geojson`, `topojson`, `kml`, `wfs` and `mvt`) are drawn with `LayerConfig.style`, a `LayerStyle`. It is a JSON object, with no functions, that applies the same way in Leaflet and in MapLibre, so it can be stored or sent from a backend. Without `style`, the layer uses the theme's primary color.

```ts
import type { LayerConfig } from '@pedrocalasblasco/geoblocks/map'

const estaciones: LayerConfig = {
  id: 'estaciones',
  name: 'Estaciones',
  type: 'geojson',
  visible: true,
  options: { data: '/datos/estaciones.geojson' },
  style: {
    color: 'var(--gb-data-cat-1)',
    point: {
      radius: { property: 'caudal', interpolate: [[0, 4], [500, 14]] },
      stroke: { color: '#ffffff', width: 2 },
    },
    line: { width: { zoom: [[6, 1], [14, 4]] }, dash: [2, 1] },
    polygon: { fillOpacity: 0.3 },
    rules: [
      { label: 'En aviso', filter: ['in', 'nivel', ['naranja', 'rojo']], style: { color: 'var(--gb-alert-rojo)' } },
    ],
  },
}
```

- **By geometry**:
  - `point`: a circle, with `radius`, `color`, `opacity` and `stroke`; or a marker or an icon (see below).
  - `line`: `color`, `width`, `opacity`, `dash`, `cap` and `join`.
  - `polygon`: `fill`, `fillOpacity` and `stroke` (with `dash`).
  - `label`: a text label (see below).
  - `color` is the shared one: everything that has none of its own uses it.
- **Computed values**: any visual property can be a fixed value or depend on the data or the zoom.
  - By category: `{ property, match: { value: result }, default }`.
  - By class: `{ property, steps: [[threshold, result]], default }`.
  - A ramp: `{ property, interpolate: [[value, result]] }`. Colors are interpolated in RGB.
  - By zoom: `{ zoom: [[zoom, result]] }`.
- **Rules** (`rules`): each feature uses the first one whose `filter` matches. Its `style` is merged over the layer's, and features that match none use the layer's style.
  - Filters: `['==', prop, value]`, `!=`, `>`, `>=`, `<`, `<=`, `in`, `!in`, `has`, `!has`, and to combine them `all`, `any` and `!`.
  - Order comparisons only match numbers.
- **Theme**:
  - Colors accept tokens (`var(--gb-data-cat-3)`, `var(--gb-alert-rojo)`), which `GBMap` resolves with the map's theme.
  - When the theme changes, it repaints the layers without fetching their data again.
- **States** and **tooltip**: see below.

**Markers and icons**: with `point.type: 'marker'`, each point is a shape (`shape`: `pin`, `circle`, `square` or `diamond`) with an icon inside; with `'icon'`, just the icon, recolorable and with `stroke` as a halo.

```ts
import { mdiGauge, mdiWaves } from '@mdi/js'

style: {
  point: {
    type: 'marker',
    shape: 'pin',
    size: 30,
    color: { property: 'nivel', match: { rojo: 'var(--gb-alert-rojo)' }, default: 'var(--gb-alert-normal)' },
    icon: { property: 'tipo', match: { aforo: mdiGauge, embalse: mdiWaves }, default: mdiGauge },
    rotation: { property: 'viento', interpolate: [[0, 0], [360, 360]] },
  },
}
```

- `icon`: a 24 × 24 SVG path (the `@mdi/js` format) or a name (`'mdi:waves'`) that the `provideIcons` resolver translates to `{ path }`. Fixed, or by category or class. A name that yields no path is left without an icon and warns once in the console.
- `size` (width in pixels; 28 for markers and 24 for icons), `iconColor` (white by default), `rotation` (degrees, clockwise) and `anchor` (`'bottom'` for the pin, `'center'` for the rest).
- A marker's colors and outline cannot depend on the zoom: only the size, the rotation and the opacity.
- Leaflet draws them as SVG in an `L.divIcon` (each marker is an HTML element, so with thousands it is better to use circles), and MapLibre as images it draws the first time it needs them. The selected one grows, gets a white outline and glows.

**Labels**: `label` puts a text on each feature: next to the point, at the middle of each line (rotated with it and never upside down) or at each polygon's pole of inaccessibility (the interior point farthest from the edge).

```ts
style: {
  label: { text: '{nombre} ({caudal} m³/s)', decimals: 1, minZoom: 8 },
  rules: [
    { label: 'Aviso rojo', filter: ['==', 'nivel', 'rojo'], style: { label: { bold: true } } },
  ],
}
```

- `text`: properties go between braces. Numbers come out in the format of the `provideLocale` language (`decimals`, 2 by default), and `GBMap` repaints the labels when the language changes. If a property is missing, it is left empty; if the whole text ends up empty, the feature gets no label.
- `size` (12), `color` (the theme's text), `halo` (`{ color, width }`, the surface color and 1.5 px; `false` removes it) and `bold`. The first three accept computed values.
- On points, `position` (`'bottom'` by default, also `top`, `left`, `right` and `center`) and `offset`. By default, `offset` clears the circle or marker plus 3 px.
- `minZoom` and `allowOverlap`: by default, labels that collide with one already placed are hidden.
- In a rule, `label` changes only what it says, and `label: false` removes the label. A rule that only changes the label does not appear in the legend.
- MapLibre draws the text with the system fonts: the map style does not need `glyphs`. Leaflet draws the labels in HTML, in a pane of its own, and decides again which ones fit at the end of each move. MVT layers in Leaflet have no labels.

**States**: the feature under the pointer (`hover`) and the selected one (`selected`) are highlighted from their own style, and with `dimmed` the rest are dimmed while there is a selection. Both engines look the same.

```ts
style: {
  states: {
    hover: { color: 'var(--gb-color-primary)', glow: true },
    selected: { strokeWidth: 3 },
    dimmed: true,
  },
  tooltip: '{nombre} · {caudal} m³/s',
}
```

- By default, the hovered feature grows 1 px and gets a white outline, and the selected one grows 2 px, gets a white outline and glows in its own color. Nothing is dimmed.
- Each state accepts `grow` (px it grows; double for markers), `color`, `opacity`, `fillOpacity` (added to the polygons' fill), `strokeColor`, `strokeWidth` and `glow` (`true` with the feature's color, or a color). Its fields are merged over the default values, and `false` removes the state. `dimmed: true` dims to 35%.
- Priority: selected, hovered and dimmed. The selected feature is never dimmed, and neither is the hovered one, unless `hover: false`.
- Labels only follow the dimmed state.
- `GBMap` emits `feature-hovered` (the feature, or `null` when leaving them all) only when it changes, and its adapter gives it to the widgets (`onFeatureHovered`). `setHoveredFeature` highlights a feature from outside. There is only one hovered and one selected feature in the whole map.
- `tooltip`: a text next to the pointer, with properties between braces as in `label` and numbers in the active language. It keeps away from the edges and does not show while a widget captures the clicks (e.g. while measuring).
- WFS layers without `editable` do not react to the pointer. MVT layers in Leaflet report the pointer and clicks, but do not draw states.

**Point clusters**: with `cluster`, nearby points merge into a circle with their count. For layers with hundreds or thousands of points.

```ts
style: {
  point: { color: 'var(--gb-data-cat-1)' },
  cluster: {
    radius: 60,
    aggregate: { peorNivel: ['max', 'nivelNum'] },
    color: {
      property: 'peorNivel',
      steps: [[1, 'var(--gb-alert-amarillo-strong)'], [3, 'var(--gb-alert-rojo-strong)']],
      default: 'var(--gb-alert-normal-strong)',
    },
    donut: { property: 'tipo', colors: { aforo: 'var(--gb-data-cat-1)', embalse: 'var(--gb-data-cat-5)' } },
  },
}
```

- `cluster: true` uses the default values: points closer than 50 px (`radius`) are clustered, up to zoom 14 (`maxZoom`) and from 2 points (`minPoints`). A click on a cluster zooms the map in until it splits (`zoomOnClick: false` to avoid it).
- The circle: `size` (radius in px; by default it grows with the points), `color` (the layer's shared color if fixed), `opacity` (0.9), `stroke` (`{ color, width }`, white, 2 px) and `count` (`{ color, size, bold }` of the number, or `false`). The number is shortened: `850`, `1.5k`, `15k`, in the active language.
- `size` and `color` can depend on `point_count` or on an aggregate, but not on the zoom. `aggregate` summarizes a numeric property of each cluster's points (`'sum'`, `'max'` or `'min'`); values that are not numbers do not count.
- `donut`: a ring with how many points there are of each category of `property`, in the colors of `colors` and the rest in `default` (gray).
- The layer only draws its points: lines and polygons are left out. Clusters cannot be selected or hovered; single points can, with their states and labels.
- Leaflet needs `supercluster@^9.1` (see [Optional engines](#optional-engines)); MapLibre clusters on its own. MVT layers are not clustered.

**Heatmap**: with `heatmap`, the points are drawn as a blob colored by how many there are nearby (or how much they weigh).

```ts
style: {
  point: { color: 'var(--gb-data-cat-1)' },
  heatmap: {
    weight: { property: 'lluvia', interpolate: [[0, 0], [50, 1]] },
    radius: { zoom: [[6, 10], [12, 30]] },
    maxZoom: 12,
  },
}
```

- `heatmap: true` uses the default values: `radius` 20 px, `weight` 1, `intensity` 1, `opacity` 0.8 and the theme's sequential ramp, which starts transparent.
- `weight` can depend on the data (negative values count as 0); `radius`, `intensity` and `opacity`, only on the zoom.
- `colors`: the ramp as `[density, color]` pairs, from 0 to 1. Density is computed as in MapLibre: each point adds a bell curve that fades out at its radius, multiplied by its weight and the intensity.
- `maxZoom`: from that zoom the layer leaves the heatmap and is drawn with the rest of the style (and accepts clicks again). Without it, the layer is always a heatmap: only its points, with no lines, polygons, labels or clicks.
- With many points close together, use small weights or a smaller radius: otherwise everything reaches the maximum density.
- It cannot be combined with `cluster`. MapLibre uses its `heatmap` layer; Leaflet draws it on a canvas, with no dependencies. MVT layers only have a heatmap in MapLibre.

**Lines**: besides `color`, `width`, `opacity`, `dash`, `cap` and `join`, a line accepts a casing, arrows and a gradient.

```ts
style: {
  line: {
    width: 5,
    casing: { color: 'var(--gb-color-surface)', width: 1.5 },
    arrows: { color: '#ffffff', size: 10, spacing: 60 },
    gradient: [[0, 'var(--gb-data-div-cool-3)'], [1, 'var(--gb-data-div-warm-3)']],
  },
}
```

- `casing`: another line underneath that sticks out `width` px on each side (1.5 by default), in `color` (the surface color). It grows and dims with the line in each state, and is always solid. `casing: true` uses the default values.
- `arrows`: arrows in the direction the line is drawn (from the first vertex to the last), every `spacing` screen px (100). `size` (12 px) accepts computed values; `color` (the line's) can depend on the data, but not on the zoom. `reverse: true` turns them around.
- `gradient`: `[position, color]` pairs along the line, from 0 to 1 in increasing order. It replaces `color` (also the states' color) and does not accept `dash`. MVT layers do not keep each line's length: there it is drawn with `color`.
- MapLibre uses a `line` layer for the casing, a `symbol` layer for the arrows and `line-gradient`. Leaflet draws the casing and the gradient (in pieces) as paths under the line, and the arrows as markers it places again at the end of each move. MVT layers in Leaflet have no casing or arrows.

**Polygons**: besides `fill`, `fillOpacity` and `stroke`, a polygon accepts a pattern over the fill or a 3D extrusion.

```ts
style: {
  polygon: {
    fill: 'var(--gb-data-cat-1)',
    fillOpacity: 0.35,
    pattern: { kind: 'diagonal', color: 'var(--gb-color-text)' },
    // or, instead of the pattern:
    // extrusion: { height: { property: 'altura', interpolate: [[0, 0], [100, 5000]] } },
  },
}
```

- `pattern`: `kind` is one of the patterns shared with the charts (`diagonal`, `diagonal-reverse`, `horizontal`, `vertical`, `grid`, `dots`) or `'none'`, and can depend on the data, but not on the zoom. `color` (the fill's) is the color of the stripes or dots, not by zoom either. States change the background (the state's color and `fillOpacity`), never the pattern. MVT layers in Leaflet are drawn with the plain fill.
- `extrusion`: `height` and `base` (0) in meters, with computed values; `color` (the fill's, and the states') and `opacity` (0.9). MapLibre only, and it only shows with the map tilted (`pitch`): Leaflet, which is 2D, draws the polygon flat. It cannot be combined with `pattern`.
- MapLibre uses a `fill` layer with `fill-pattern` over the fill, with the tile drawn the first time it is requested (`gb-pattern|<pattern>|<color>`), and a `fill-extrusion` layer that replaces the fill. Leaflet fills the path with an SVG `<pattern>` in the layer's own SVG, so it also comes out when exporting the map.

**Raster layers**: in WMS, tile, WMTS and COG layers, `raster` adjusts the image's color. Vector layers ignore it.

```ts
style: { raster: { saturation: -1, contrast: 0.2, resampling: 'nearest' } }
```

- `brightness`, `contrast` and `saturation` range from -1 to 1 (0 by default). Positive brightness lightens the darks and negative darkens the lights; saturation -1 turns the image gray.
- `hueRotate`: hue rotation in degrees (180 swaps each color for its opposite).
- `resampling`: `'nearest'` enlarges pixels without smoothing them, for categorical data.
- MapLibre uses its `raster-*` properties. Leaflet gives the layer's pane an SVG filter with the same math as MapLibre's shader, so both engines give the same color, also when exporting the map.

A single-band COG is colored with `options.colorScale`: a continuous ramp between `min` and `max` or, with `breaks`, fixed color classes. `colors` is a list of `#rrggbb` or a named ramp: `'seq'`, `'div'`, `'precipitacion'`, `'temperatura'` or `'elevacion'` (`RASTER_RAMPS`). Ramps do not change with the theme: raster data looks the same in light and dark.

```ts
options: {
  url: 'https://example.com/precipitacion.tif',
  colorScale: { min: 0, max: 200, colors: 'precipitacion', breaks: [5, 20, 50, 100] },
}
```

A WMS layer accepts `sldBody`: a full SLD sent with each request (`SLD_BODY`) instead of a style stored on the server, and the legend (`GetLegendGraphic`) comes from the same SLD.

**Animations**: three animated effects, each in its symbolizer, so a rule can limit them to some features.

```ts
style: {
  line: { width: 4, flow: { speed: { property: 'caudal', interpolate: [[0, 0.3], [500, 2]] } } },
  rules: [
    { label: 'En aviso', filter: ['==', 'nivel', 'rojo'], style: { point: { pulse: true } } },
  ],
  animation: { speed: 1, paused: false },
}
```

- `line.flow`: dashes that move along the line, in the direction it is drawn (`reverse: true` turns them around). `color` (the surface color), `speed` in patterns per second (1; it can depend on the data, not on the zoom, and is split into 8 equal levels in both engines), `dash` in multiples of the dashes' width (`[2, 3]`) and `width` as a fraction of the line's width (0.5).
- `point.pulse`: a disc that leaves the point's edge, grows `radius` px (12) and fades over `period` seconds (1.5), in `color` (the point's). Meant for a few points: in Leaflet each one is repainted every frame.
- `line.waves`: swell, `count` ripples (3) `spacing` px apart (6) that leave the line's edge towards `side` (`'right'` or `'left'`, relative to the direction it is drawn), move away and fade; each one takes `period` seconds (2) to reach the next one's place. `width` (1.5 px) and `color` (the line's). For coastlines and coastal alerts.
- `animation`, at layer level: `speed` multiplies the speed of all its effects and `paused: true` stops them.
- All the effects of a map run on a single clock, which stops when the tab is hidden or the map is out of view. With reduced motion (`prefers-reduced-motion`), with `GBMap`'s `animations="off"` prop or when exporting, they are drawn in their static version: the pattern without moving, the halo half grown and the ripples halfway.
- MapLibre changes, every frame, the `line-dasharray` of a flow layer, the radius and opacity of a pulse `circle` layer and the `line-offset` of one layer per ripple. Leaflet moves the `stroke-dashoffset` of one path per line and the radius of one circle per point, and since it has no `line-offset`, it offsets the line in pixels for each ripple. MVT layers in Leaflet have no animations.

**Vector fields**: a `'vectorfield'` layer draws particles that follow a vector field (wind, currents), with its own code on a canvas and no dependencies. `options` holds only the data; the look goes in `style.particles`.

```ts
{
  id: 'viento',
  type: 'vectorfield',
  options: { data: 'https://example.com/viento.json', attribution: 'NOAA GFS' },
  style: {
    particles: {
      color: { property: 'speed', interpolate: [[0, 'var(--gb-data-seq-200)'], [15, 'var(--gb-data-seq-700)']] },
      density: 30,
    },
  },
}

// Swell along the coast: direction in degrees, color by height
{
  id: 'oleaje',
  type: 'vectorfield',
  options: {
    data: { bbox, width, height, values: { dir, hs } },
    direction: { band: 'dir', convention: 'from', magnitude: 'hs' },
    mask: { coast: tierra, width: 8000 },
  },
  style: { particles: { color: { property: 'hs', interpolate: [[1, 'var(--gb-data-seq-300)'], [4, 'var(--gb-data-seq-700)']] } } },
}
```

- `data`: the URL of a JSON or the already-resolved data. It can be a grid `{ bbox, width, height, u, v }` (rows from the north; `null` for no data), the two grib2json records (u and v) or an encoded PNG `{ image, bbox, u: [min, max], v: [min, max] }`, with red = u, green = v and transparent = no data.
- `values`: more bands per cell in the grid (`{ hs: [...], depth: [...] }`), or one in the PNG's blue channel (`blue: { band, range }`).
- `direction: { band, convention: 'from' | 'to', magnitude? }`: the direction comes from a band in degrees instead of `u` and `v` ("where it comes from" for wind and swell, "where it goes" for currents).
- `mask`: where the field is valid. `inside` / `outside` (polygons: only the channel, only the sea), `coast` with `width` in meters (a coastal strip; with land polygons, only on the sea side) and `threshold: { band, min?, max? }` (e.g. depth > 5 cm). Particles are neither born in nor enter the masked area.
- `particles.color`: fixed, by speed (`property: 'speed'`, in the data's units) or by a band (`property: 'hs'`); by default, the theme's text color. `width`: width in px (1.5). `density`: particles per 100 × 100 px (30). `trail`: how much of the trail remains each frame, from 0 to less than 1 (0.9). `speed`: multiplies the advance (1).
- It runs on the animations' clock: `animation` applies the same way and, when static, it draws short trails that show where the field goes. The legend comes from the particles' color, like a line's.
- Leaflet draws a canvas in the layer's pane and repositions it at the end of each move. MapLibre uses a `canvas` source with a `raster` layer, which stretches with the map while it moves.

**Wave crests**: `style.crests` swaps the particles for waves that reach the coast. Offshore they run straight; in the shallow strip next to `mask.coast` they slow down, turn towards the shore, bunch up and break into foam. A layer draws particles or crests: to see both, use two layers with the same data.

```ts
{
  id: 'oleaje',
  type: 'vectorfield',
  options: {
    data: { bbox, width, height, values: { dir, hs, tp } },
    direction: { band: 'dir', convention: 'from', magnitude: 'hs' },
    mask: { coast: tierra, width: 15000 },
  },
  style: { crests: { height: 'hs', period: 'tp' } },
}
```

- `mode`: `'both'` (texture and lines, the default), `'texture'` or `'lines'`. `color`: fixed or by band (white). `width`: line width in px (1.5).
- `height`: the wave height band (`'speed'`). `period`: period in seconds or a band (10). `spacing`: px of spacing per second of period (6). `speed`: multiplies the pace (1).
- `shallow`: meters of the shallow strip where they turn (`mask.coast`'s `width`, or 2000). `foam`: foam when breaking (`true`).

**Arrows, barbs and streamlines**: the static version of a field. They are drawn once per view (good for exporting and printing) and a layer draws a single thing: for particles with arrows underneath, use two layers with the same data. Streamlines can move with `flow`.

```ts
{ id: 'viento', type: 'vectorfield', options: { data: viento }, style: { barbs: { spacing: 42, units: 'm/s' } } }
{ id: 'corrientes', type: 'vectorfield', options: { data: corrientes }, style: { arrows: { spacing: 30 } } }

// Groundwater flow: the field comes from the gradient of the hydraulic head
{
  id: 'acuifero',
  type: 'vectorfield',
  options: { data: { bbox, width, height, values: { head } }, gradient: { band: 'head', scale: 1000 } },
  style: { streamlines: { spacing: 22 } },
}
```

- `arrows`: `spacing` (30 px), `color`, `width` (1.5) and `length` (`'speed'`, from 35% to 95% of the spacing, without drawing very weak ones, or a fixed length in px). They are anchored to the map: dragging it does not move them over the ground.
- `barbs`: WMO wind barbs in knots (half barb 5, barb 10, pennant 50, a circle for calm). `spacing` (42 px), `color`, `width` (1.3) and the data's `units` (`'m/s'`, `'kt'` or `'km/h'`). In the southern hemisphere, the barbs go on the other side of the staff.
- `streamlines`: evenly spaced lines (`spacing`, 22 px), with `color`, `width` (1.5; it grows with the speed) and `arrows` (arrowheads, `true`).
- `streamlines.flow` (`true` or `{ speed }`, 1): the line stays faint and gusts with a trail travel along it, faster where the field is stronger. The map's clock drives it; with reduced motion, `animations="off"`, paused or exporting, they are drawn still with their arrowheads.
- The color of all three, by default the theme's text color, can be fixed or depend on `'speed'` or a band.
- `gradient: { band, toward?, scale? }` in `options`: the field is the gradient of a scalar band, downhill (`'lower'`, the default) or uphill; the magnitude is the slope per meter times `scale`. It cannot be combined with `direction`.

**Clouds, dust haze and ash**: `style.clouds` draws a veil whose density comes from a band (cloud cover, dust concentration) and whose texture moves with the wind at each point. The band is a snapshot; what moves is the texture inside.

```ts
{ id: 'nubes', type: 'vectorfield', options: { data: nubosidad }, style: { clouds: { band: 'cover', range: [0, 100] } } }
{ id: 'calima', type: 'vectorfield', options: { data: polvo }, style: { clouds: { look: 'haze', band: 'dust' } } }
```

- `look`: `'clouds'` (white clouds with clumps and edges, which cover more sky the higher the density, with a shadow) or `'haze'` (an ochre veil without edges, stretched along the wind; with another `color`, ash or smoke).
- `band` and `range`: the density band and its values for density 0 and 1 (by default, the data's minimum and maximum). Without a band, the veil covers the whole field.
- `color` (fixed, the same in both themes), `opacity` (0.9 / 0.85), `scale` (clump size in px, 38 / 34), `speed` (1) and `shadow` (only with `'clouds'`). When static (reduced motion, `animations="off"`, paused, exporting) the same texture is drawn still.
- The legend is a fill in the veil's color and opacity.

**Rain and snow**: `style.precipitation` draws drops or flakes that fall where a band says it rains, slanted by the wind at each point. With a snow line, each point decides whether it rains or snows.

```ts
{ id: 'lluvia', type: 'vectorfield', options: { data: precipitacion }, style: { precipitation: { band: 'rate', range: [0.5, 40] } } }
{ id: 'parte', type: 'vectorfield', options: { data: precipitacion }, style: { precipitation: { band: 'rate', snow: { band: 't2m', below: 1 } } } }
```

- `look`: `'rain'` (fast, slanted strokes) or `'snow'` (white flakes with an outline that fall slowly and sway).
- `band` and `range`: the intensity and its values for no precipitation and for the maximum (by default, 0 and the data's maximum). More intensity, more drops, longer and sharper. Without a band, it precipitates over the whole field.
- `snow: { band, below }`: it snows where that band (e.g. the temperature) drops below `below` and rains elsewhere; it overrides `look`.
- `color` (by default, the `--gb-data-seq-600` blue for rain and white for snow), `density` (1) and `speed` (1). When static (reduced motion, `animations="off"`, paused, exporting) the precipitation is drawn still.
- The legend is a line for rain and a point for snow; with a snow line, both ("Lluvia" and "Nieve" in Spanish, "Rain" and "Snow" in English).

**Fields that change over time**: instead of `data`, `options.times` holds the instants of a model run (`{ time, data }`, with the same grid and the same bands) and `options.current` the one on display. Like the `'frames'` layer, it is controlled: `GBMapTimeControls`, linked to `current`, drives the playback, and changing it does not reload the layer. The field moves from the previous instant to the new one over `style.time.transition` ms (1500), interpolating `u`, `v` and the bands cell by cell, and any effect (particles, clouds, rain, symbols...) follows it without starting over.

```vue
<GBMap :center="center" :zoom="6" :layers="[{ id: 'viento', type: 'vectorfield', options: { times: pasada, current: instante }, style: { time: { transition: 1800 } } }]">
  <GBMapTimeControls v-model:current-time-index="instante" v-model:is-playing="reproduciendo" :timeline="pasada.map((p) => new Date(p.time))" :step-ms="2000" />
</GBMap>
```

- With a transition close to the controls' step (`step-ms`), the field seems to advance without jumps; with `transition: 0`, the new instant comes in at once, and also with reduced motion, `animations="off"`, paused or exporting.
- Colors by speed or by band are spread over the range of every instant, so their meaning does not change as time advances.
- The interpolation is linear: if between two instants something moves further than its own size (a small storm in 6 hours), halfway you see two half-faded ones. With closer instants this does not happen.

**Frames (radar, satellite)**: a `'frames'` layer shows one of its frames (`options.current`) and fades into the next when it changes. It is controlled: `GBMapTimeControls`, linked to the index, drives the playback.

```vue
<GBMap :center="center" :zoom="7" :layers="[radar]">
  <GBMapTimeControls v-model:current-time-index="current" v-model:is-playing="isPlaying" :timeline="times" />
</GBMap>
```

```ts
const radar = computed<LayerConfig>(() => ({
  id: 'radar',
  type: 'frames',
  visible: true,
  options: {
    frames: times.map((time) => ({ time: time.toISOString(), url: `https://radar.example.com/${time.getTime()}/{z}/{x}/{y}.png` })),
    current: current.value,
  },
  style: { frames: { fade: 300, preload: 2 } },
}))
```

- Each frame is `{ time, url }` (XYZ tiles), `{ time, image, bbox }` (a georeferenced image) or `{ time }` with `options.wms` (a time-enabled WMS, with `TIME` = `time`). All of the same kind.
- Changing `current` does not reload the layer: it keeps `style.frames.preload` frames loaded on each side (2), in at most `2 × preload + 1` engine layers that it reuses as it advances. `fade` is the crossfade in ms (300); with reduced motion, `animations="off"` or when exporting, the change is immediate.
- `style.raster` adjusts the color of every frame. The layer is time-enabled (`capability-detected`).
- Legend: tiles or images do not say what each color means, so it is declared in `options.legend` (`LegendItem` rows, e.g. a square per rain class). Its `#rrggbb` colors are adjusted with `style.raster`, like the frames. Without it, the legend is the WMS one if the frames come from a WMS, and otherwise there is no legend.
- Any other change to the `LayerConfig` reloads the layer. Each layer can apply some changes in place with `RenderedLayer.update`, and `GBMap` tries that before reloading.

`evaluateStyleValue` and `matchesFilter` evaluate values and filters outside the map, for example for a table with the same colors. The playground's **Styles** view (`npm run dev` → `#styles`) lets you try any style live with both engines.

> `options.style`, `options.pointToLayer` (Leaflet functions) and MVT's `options.style` are deprecated: MapLibre ignores them. If a layer has no `LayerConfig.style`, Leaflet still uses them.

### Legend and thematic maps

`GBMapLegend` builds the legend of vector layers from their `LayerConfig.style`, so it always matches the map:

- **One row per rule** (its `label`) and an "Other" row for the features that match none.
- **One group per value that depends on the data**: the categories of a `match`, the classes of a `steps` ("Below 10 mm", "10 mm – 50 mm"...), a ramp for an `interpolate` color and three sizes with round values for an `interpolate` radius or width.
- **Markers**: drawn with their shape, icon and colors. Icons by category get their own group; if the color and the icon depend on the same property, they go together in each row.
- **Lines**: the swatch shows the casing and the gradient; arrows are not shown.
- **Polygons**: the swatch shows the pattern if it is fixed; if it depends on the data, it is not shown. Extrusion does not change the swatch.
- **Labels**: they are not shown in the legend, and neither is a rule that only changes the label.
- **Heatmap**: a density ramp, from "Low" to "High" (`legend.title` to change "Density"). Without `maxZoom`, it is the only thing shown.
- **COG**: a ramp, or one row per class if `colorScale` has `breaks`, with the colors adjusted by `raster` as on the map.
- **Vector fields**: the particles (or the crests, arrows, barbs or streamlines) as a line, with their color: a ramp or classes if they depend on the speed or a band; otherwise, one row with the layer's name.
- **Frames**: the WMS legend (`GetLegendGraphic`) if the frames come from a WMS; with tiles or images, none.
- **Point clusters**: one group for their color if it depends on the data (e.g. the worst alert) and another with the ring's categories, unless the points already use the same colors. With `cluster`, the legend only draws points.
- **With none of the above**, the layer's symbol with its name. If the layer mixes geometries, one row per geometry.
- Every computed value accepts `legend: { title, unit, labels }` for the group's title, the unit and the text of each category. Labels come out in the `provideLocale` language.

For the classic thematic maps there are helpers that return a normal `LayerStyle` (JSON, the same in both engines):

```ts
import { choropleth, proportionalSymbols, styleByCategory } from '@pedrocalasblasco/geoblocks/map'

// Choropleth: classes by quantiles, equal intervals or natural breaks (Jenks), with the theme's ramp.
style: choropleth('precipitacion', { data: cuencas, classes: 5, method: 'jenks', legend: { unit: 'mm' } })

// One color per category, with the categorical palette in order (from the 9th on, "Other").
style: styleByCategory('tipo', ['aforo', 'pluviometro', 'embalse'], { legend: { title: 'Tipo' } })

// Circles whose area (not radius) is proportional to the value.
style: proportionalSymbols('caudal', { data: estaciones, maxRadius: 24, legend: { unit: 'm³/s' } })
```

`legendFromStyle(style, { label })` returns the legend rows outside `GBMapLegend`, and `classify(values, method, classes)` the thresholds of a classification.

### Geocoding

The address search and "what's here?" widgets use **Nominatim** (OpenStreetMap) by default. The server is chosen with `provideGeocoder` at the app's root, or per widget with the `geocoder` prop:

```ts
import { createNominatimGeocoder, provideGeocoder } from '@pedrocalasblasco/geoblocks/map'

// Your own Nominatim (no request limit and with autocomplete)...
provideGeocoder(createNominatimGeocoder({ baseUrl: 'https://nominatim.my-domain.com' }))
// ...or a compatible service with its own parameters (e.g. LocationIQ).
provideGeocoder(createNominatimGeocoder({ baseUrl: 'https://eu1.locationiq.com/v1', params: { key: '…' } }))
```

For any other service, implement the `Geocoder` interface (`search` and `reverse`). With the public server, the library follows its [usage policy](https://operations.osmfoundation.org/policies/nominatim/): at most one request per second (shared by all widgets), a response cache, no search-as-you-type and the "© OpenStreetMap contributors" attribution.

### My location

`GBMapLocateButton` asks the Geolocation API for the position, which browsers only offer on secure pages (HTTPS or localhost). Elsewhere, the button is disabled and explains why. With your own `locate` function (an external GPS, a native app, a simulated position) it does not depend on the browser:

```vue
<GBMap v-model:center="center" v-model:zoom="zoom">
  <!-- navigation="goTo" jumps without animating; by default it flies (flyTo). -->
  <GBMapLocateButton
    v-model:following="following"
    navigation="goTo"
    :zoom="17"
    @located="({ coordinates, accuracy }) => save(coordinates, accuracy)"
    @locate-error="({ code }) => notify(code)"
  />
</GBMap>
```

- So as not to keep you waiting, it flies with the first position the browser gives (fast, without GPS) and, with `highAccuracy`, refines it afterwards in the background: the point and the circle update without flying again. The flight lasts `flyDuration` (1.5 s).
- The flight never goes past `zoom`, and zooms out if the accuracy circle does not fit (a Wi-Fi position can be kilometers off).
- With `follow` (the default), the point tracks the position while the button is active and the map re-centers keeping whatever zoom the user set.
- With `locate`, tracking calls it again every `followInterval` ms.
- `locate-error` gives the reason: `denied`, `unavailable`, `timeout`, `insecure` or `unsupported`.

### Go to coordinates

`GBMapGoToCoordinates` opens a compact panel with a field for the latitude and another for the longitude (`GBInput` from `/forms`). Each accepts four forms, with a decimal point or comma:

| Form                    | Latitude  | Longitude       |
| ----------------------- | --------- | --------------- |
| Signed decimal          | `-40.4`   | `-3.7`          |
| Decimal with hemisphere | `40.4S`   | `3.7O` or `3.7W` |
| Signed degrees          | `-30°20'` | `-3°42'`        |
| Degrees with hemisphere | `30°20'S` | `3°42'W`        |

`º` instead of `°`, seconds (`40°25'0.5"N`) and a leading hemisphere (`S 40.4`) are also accepted.

```vue
<GBMap v-model:center="center" v-model:zoom="zoom">
  <!-- navigation="goTo" jumps without animating; by default it flies (flyTo). -->
  <GBMapGoToCoordinates
    v-model:open="isPanelOpen"
    navigation="goTo"
    :zoom="17"
    @go-to="({ coordinates }) => save(coordinates)"
    @invalid="({ errors }) => track(errors)"
  />
</GBMap>
```

- As soon as both fields are valid, the panel shows where they land ("You will go to 40° 25′ 0.5″ N, 3° 42′ 13.7″ W").
- A field's error does not show until you leave it or try to go; from then on it updates with each key. It is tied to the field with `aria-invalid` and `aria-describedby`, and when you try to go, focus moves to the first field that fails.
- The hemisphere has to match the axis (N/S for latitude, E/O/W for longitude), and it does not mix with the sign: `-40.4S` is ambiguous and rejected. Minutes need the `°`: `40 3` looks like a pair typed into a single field.
- `order` decides which field comes first (`lat-lng` by default).
- `invalid` gives what was typed and the reason for each failing field: `{ latitude, longitude, errors: { latitude?, longitude? } }`, with `empty`, `format`, `hemisphere` or `range`.
- On going, the panel closes, focus returns to the button and an `aria-live` region announces the arrival. With `showMarker` (the default) it drops a marker, which is removed from the panel or with the exposed `clear()` method.

### What's here?

`GBMapReverseGeocode` is a button that turns on a mode: the cursor becomes a crosshair and a click on the map asks the geocoder for that point's address (Nominatim by default, see [Geocoding](#geocoding)). The card shows the address, its coordinates and two actions: copy the coordinates and go to the point.

```vue
<GBMap>
  <GBMapReverseGeocode
    v-model:active="isPicking"
    navigation="goTo"
    popup="coordinates"
    @address-found="({ coordinates, result }) => save(coordinates, result.label)"
    @geocode-error="({ reason }) => notify(reason)"
  />
</GBMap>
```

- Card states: waiting for a click, searching, with an address, without an address (`geocode-error` with `reason: 'not-found'`) and error (`reason: 'failed'`, with the `error`).
- "Copy coordinates" copies decimals with a point and a sign (`40.416800, -3.703800`), which any tool understands (and so does `GBMapGoToCoordinates`'s field).
- "Go to point" flies or jumps according to `navigation`, to `zoom` at least: if you are already closer, it keeps your zoom.
- With the keyboard, "Look up the map centre" does the same as a click at the center. Esc or the button leave the mode and remove the marker. While it is active, `GBMap` does not emit `map-click`.
- If the geocoder provides `attribution` (Nominatim: "© OpenStreetMap contributors"), the card shows it next to the address.
- With `popup`, the marker has the same popup as the other widgets (see [Point popup](#point-popup)), with the card's address: it is not requested twice.

### Search for an address

`GBMapAddressSearch` is a button that opens a search box. On submit (Enter or "Search"), it lists the geocoder's results (Nominatim by default, see [Geocoding](#geocoding)) with their name and type. When you pick one, the map flies to its extent (or its point), drops a marker and a card shows its coordinates with two actions: copy them and go back to the place.

```vue
<GBMap>
  <GBMapAddressSearch
    :country-codes="['es']"
    :max-results="5"
    popup="address"
    @result-selected="({ result }) => save(result)"
    @geocode-error="({ query, reason }) => notify(query, reason)"
  />
</GBMap>
```

- Each result shows its short name ("Puerta del Sol") and, below, its translated type (street, municipality, point of interest…) and the rest of the address.
- A result with an extent (a city, a river) is framed whole, without going past `zoom`; one without it (a street number) goes to its point at that `zoom`. It flies or jumps according to `navigation`.
- Keyboard: ↑/↓ move through the results, Enter picks and Esc closes the list, then empties the box and finally closes the panel (focus returns to the button).
- By default it only searches on submit. With `autocomplete` it searches as you type, unless the geocoder forbids it (`allowsAutocomplete: false`, like the public Nominatim): then it warns in the console and keeps searching on submit.
- `viewbox` and `countryCodes` bias the search towards an area or some countries.
- Events: `search` when each search starts, `result-selected` on picking, `geocode-error` with no results (`reason: 'not-found'`) or on failure (`'failed'`, with the `error`), and `cleared` when the box is emptied, which removes the marker and the card. Closing the panel keeps the marker.
- "Copy coordinates" copies the same as in `GBMapReverseGeocode` (`40.416800, -3.703800`).
- With `popup`, the marker has the other widgets' popup (see [Point popup](#point-popup)), with the result's address: it is not requested again.

### Measure

`GBMapMeasure` is a bar with four tools: line, polygon, rectangle and circle. With one active, the cursor becomes a crosshair and each click on the map adds a vertex. The measurement shows live up to the cursor: the line's length; the perimeter and area of the polygon, the rectangle and the circle, and also the circle's radius.

```vue
<GBMap>
  <GBMapMeasure
    v-model:tool="tool"
    :tools="['line', 'polygon']"
    units="metric"
    multiple
    @measure-completed="({ geometry, length, area }) => save(geometry, length ?? area)"
  />
</GBMap>
```

- **Finish**: double click, Enter or "Finish" end the line and the polygon; the rectangle (two opposite corners) and the circle (center and edge) end with the second click.
- **Keyboard**: Backspace removes the last vertex; Esc cancels the shape in progress and, with no shape, drops the tool. "Add the map centre" adds a vertex at the center, to measure without a mouse. Keys are left alone while you type in a field.
- **Geodesic measurements**, on the sphere and not in Web Mercator pixels: they are valid at any latitude. Units are picked automatically (m and km; m², ha and km²) and `units="imperial"` gives them in ft and mi; ft², ac and mi².
- `measure-changed` arrives with every vertex and every cursor move, with `{ tool, geometry, length?, perimeter?, area?, radius?, center? }` (the shape in GeoJSON, EPSG:4326); with `null`, there is no measurement in progress any more. `measure-completed` arrives on finishing.
- Without `multiple`, starting a measurement clears the previous one. Dropping the tool keeps the measurements on the map; the bar's trash button (or the `clear()` method) deletes them and emits `cleared`.
- While a tool is active, double click does not zoom and `GBMap` does not emit `map-click`.

### Zoom and view

`GBMapZoomControls` replaces Leaflet's and MapLibre's native buttons, which do not follow the theme: zoom in, zoom out, home view and, if the map rotates, a compass. Remove the native ones with `:zoom-control="false"`:

```vue
<GBMap :zoom-control="false">
  <GBMapZoomControls :home-view="{ center: { lat: 40.4, lng: -3.7 }, zoom: 6 }" />
</GBMap>
```

- Zoom in and zoom out go up or down `zoomStep` levels (1 by default) and are disabled at the maximum and minimum zoom.
- "Home view" returns to `homeView`, which can be a center with a zoom or some bounds (`{ bounds }`). Without it, it returns to the view the map was mounted with.
- `compass`: with `'auto'` the compass only shows if the map rotates (MapLibre); with `'always'` it also shows in Leaflet, always pointing north; with `'never'`, never. The needle turns with the map and a click turns it back to north. Its accessible name gives the bearing ("Reset bearing to north (currently 330°)").
- `navigation` and `flyDuration` work as in `GBMapLocateButton`: with `'goTo'` it jumps, and with reduced motion it never animates.
- `orientation="horizontal"` puts the buttons in a row.
- Events: `zoom-in` and `zoom-out` (`{ zoom }`, the target one), `home` (`{ target }`) and `north-reset`.

### Cursor coordinates

`GBMapCoordinates` shows the cursor's coordinates and the zoom live. With the cursor outside the map, it shows the center's (an icon says which is which).

```vue
<GBMap>
  <GBMapCoordinates v-model:pinned="pinned" format="decimal" />
</GBMap>
```

- `format`: `'dms'` (degrees, minutes and seconds, the default), `'decimal'` (with hemisphere) or `'signed'` (with a sign). Numbers and hemispheres follow the active language.
- A click on the map pins the coordinates, with a marker (`showMarker`), and the copy button appears. What is copied is the same as in `GBMapReverseGeocode` (`40.416800, -3.703800`). The pin button pins what is shown (with the keyboard, the center) or unpins it.
- `v-model:pinned` gives the pinned coordinates (or `null`). Without it, the widget keeps its own state. `pinOnClick: false` leaves only the button.
- While another widget captures the clicks (`GBMapMeasure` measuring, `GBMapReverseGeocode` active), a click does not pin. Widgets learn this through `MapAdapter.isCapturingClicks()`.

### Fullscreen

`GBMapFullscreenButton` puts the map in fullscreen with everything inside `GBMap`, widgets included, and brings it back. The map adjusts itself to the new size and keeps its center.

```vue
<GBMap>
  <GBMapFullscreenButton target="#visor" @fullscreen-changed="isFullscreen = $event" />
</GBMap>
```

- `target` (an element or a selector) enlarges something else: the map with its side panel, the whole page.
- Browsers that cannot put elements in fullscreen (Safari on iPhone) fill the window with CSS and hide the page's scroll. Esc also exits. With `windowFallback: false`, the button does not show on them.
- `fullscreen-changed` arrives on entering and on exiting, also if the browser exits (Esc). `fullscreen-error` arrives if the browser refuses (e.g. inside an `iframe` without `allowfullscreen`).
- It exposes `enter()`, `exit()` and `toggle()`.

### Feature info

`GBMapFeatureInfo` is a card, anchored in a corner, with the attributes of the feature clicked in a map layer. It opens with each click on a feature of the layers you choose (the same one `GBMap`'s `feature-selected` gives), marks the feature as selected in its layer and closes with its button, with Esc or with a click on a spot without features.

`layers` says which layers open the card and, for each one, the title and the attributes:

```vue
<script setup lang="ts">
import type { FeatureInfoLayer } from '@pedrocalasblasco/geoblocks/map'

const infoLayers: FeatureInfoLayer[] = [
  {
    id: 'reservoirs',
    title: 'Embalse de {name}',
    fields: [
      { key: 'volume', label: 'Volumen', unit: 'hm³', maximumFractionDigits: 1 },
      { key: 'updated', label: 'Actualizado' },
    ],
  },
  { id: 'gauges', title: 'Estación {code} · {river}' },
]
</script>

<template>
  <GBMap :layers="layers">
    <GBMapFeatureInfo v-model:feature="selected" :layers="infoLayers">
      <template #actions="{ feature }">
        <GBButton @click="openStation(feature.properties.id)">Ver ficha</GBButton>
      </template>
    </GBMapFeatureInfo>
  </GBMap>
</template>
```

- **Layers** (`layers`): only the listed ones open the card; a click on another does nothing. Without `layers`, they all open it, with the automatic title and attributes.
- **Title** (`title`): a text with attributes between braces. Numbers come out in the language's format. If none of those attributes has a value, or the layer has no `title` and there is no `name`, `nombre`, `title`, `titulo` or `label`, the title is the layer's name (`LayerConfig.name`). The layer's name also shows under the title (`showLayerName`).
- **Attributes** (`fields`): which ones, in what order and how (`label`, `unit`, `maximumFractionDigits`, `type`). Without `fields`, all of them except those already in the title.
- **Format** by type (`type: 'auto'` by default): numbers, in the language's format with their unit; `true`/`false`, as Yes/No; ISO dates, as a local date or time; `http(s)` URLs, as a link (never another scheme, e.g. `javascript:`); and with no value, "—".
- **Slots**: `default` replaces the attribute list, `value` each attribute's value and `actions` adds actions in the footer. They all receive `{ feature, rows, title, layerName, close }` (`value`, `{ row, feature }`).
- **Selected in its layer** (`highlight`, `true` by default): the feature itself lights up and grows a little (the marker, with a glow around it and above the others; the line, thicker; the polygon, with a thicker outline and more fill), without drawing anything on top. The layer draws it, with `MapAdapter.setSelectedFeature(event | null)`, which the project can also use to mark a feature without the card. It works in GeoJSON, TopoJSON, KML and WFS layers in both engines, and in MVT with MapLibre if the tiles carry an `id`. `highlight: false` does not mark it.
- `showFooter: false` hides the footer with the `actions` slot's actions (without that slot there is no footer), and `closeOnMapClick: false` does not close the card on a click on an empty spot.
- With `v-model:feature` the project knows which feature is shown, and can open the card with one (e.g. when it is picked from a list), even if its layer is not in `layers`: then it shows with everything automatic. Without `v-model`, the widget keeps its own state.
- The card stays inside the map: with many attributes, its body scrolls. The selection reaches it through the adapter (`MapAdapter.onFeatureSelected`), so there is no need to wire `GBMap`'s event. While another widget captures the clicks (measuring, for example), it does not open.

### Swipe

`GBMapSwipe` compares map layers with a draggable bar: on one side you see `leftLayers` and on the other `rightLayers` (`LayerConfig` ids). Layers that are in neither list, like the basemap, show whole.

```vue
<script setup lang="ts">
const position = ref(0.5)
</script>

<template>
  <GBMap :layers="layers">
    <GBMapSwipe
      v-model="position"
      :left-layers="['orto-2023', 'cauce']"
      :right-layers="['orto-crecida', 'inundacion']"
      left-label="Antes"
      right-label="Después"
    />
  </GBMap>
</template>
```

- **Position** (`v-model`): from 0 to 1 (0.5 by default). Without `v-model`, the widget keeps its own state.
- **Orientation** (`orientation`): `'vertical'` (left and right) or `'horizontal'` (top and bottom: `leftLayers` is the top part).
- **Labels** (`leftLabel`, `rightLabel`): optional, next to the bar, each on its side.
- **Keyboard**: the bar is a `slider`. It is focused with Tab and moved with the arrows, Page Up/Page Down, Home and End.
- **Clipping in the engine**: each layer is clipped in the engine itself (`MapAdapter.setLayerClip`), so it works with raster layers (WMS, tiles, WMTS, COG, vector fields, frames) and vector layers (GeoJSON, TopoJSON, KML, WFS and MVT). The clipped part of a layer does not receive clicks either. In Leaflet, the pane of tile layers is clipped, and so are the paths and markers of vector layers. In MapLibre, which draws every layer on a single canvas, the style layers are wrapped between two `custom` layers that turn WebGL's *scissor* on and off.
- The clip is stored per layer: a layer that loads later, or reloads when the engine changes, comes out already clipped.
- **Limitation**: with 3D relief (MapLibre's `terrain`) the clip does not apply, because MapLibre draws the layers into separate textures.

### Elevation profile

`GBMapElevationProfile` draws the elevation profile of a line. With its button you draw the line on the map: click for each vertex; double click or Enter to finish, Esc to cancel and Backspace to remove the last vertex. The project can also give it with `v-model:line`, e.g. a river's centerline. The profile shows in a full-width strip at the bottom, with the length, the minimum and maximum heights and the total ascent and descent.

The project provides the heights with the `elevation` prop: a function that receives all the profile's points at once (`[lng, lat][]`, to request them in a single batch) and an `AbortSignal`, and returns each one's height in meters (`null` where there is no data). If the line changes before it responds, the request is aborted.

```vue
<script setup lang="ts">
import type { ElevationProvider } from '@pedrocalasblasco/geoblocks/map'

const line = ref<[number, number][] | null>(null)

const elevation: ElevationProvider = async (points, signal) => {
  const response = await fetch('/api/alturas', {
    method: 'POST',
    body: JSON.stringify(points),
    signal,
  })
  return response.json()
}
</script>

<template>
  <GBMap>
    <GBMapElevationProfile v-model:line="line" :elevation="elevation" :samples="200" />
  </GBMap>
</template>
```

- **Points** (`samples`, 100 by default): spread evenly along the line, including both ends. Distance is measured on the sphere.
- **Units** (`units`): `'metric'` (m and km) or `'imperial'` (ft and mi).
- **Built-in chart**: a simple SVG, with no chart engine. When you hover it or move through it with the arrows (it is a `slider`; Home, End, Page Up and Page Down work too), the point is marked on the map and its distance and height show.
- **`chart` slot**: replaces the chart, e.g. with a `GBChart` from the `/charts` entry. The `map` domain cannot import from `charts`, so the project does the integration. It receives `{ profile, activeIndex, setActiveIndex }`: with `setActiveIndex` the point is marked on the map.
- **Events**: `update:line`, `profile-changed` (the profile `{ points, stats }`, or `null`) and `profile-error` (the function failed or returned a different number of heights).

### Export the map

`GBMapExport` is a button that downloads the map view as a PNG: the layers and the widgets' graphics (a measurement, a profile) as they look, plus what the map shows in HTML and no engine includes in its image:

- **Legend** of `layers` (the same array as `GBMap`'s `layers` prop): the visible layers with a legend, as in `GBMapLegend`. It goes in the map's bottom-right corner or, if it does not fit there, to its right.
- **Graphic scale**, in `units` (`'metric'` or `'imperial'`), measured at the center of the view.
- **Attribution** of the layers, at the bottom: what the map's attribution control shows.
- **Title** (`title`), in a band above the map.

Each piece is removed with `show-legend`, `show-scale` and `show-attribution`. The image has the screen's density (twice the pixels on a retina screen) and the panels come out in the widget theme's colors.

```vue
<GBMap :layers="layers">
  <GBMapExport
    :layers="layers"
    title="Crecida del Tajo en Aranjuez"
    file-name="crecida-aranjuez"
    @exported="(png) => subirAlInforme(png)"
  />
</GBMap>
```

- **Events**: `exported` (the PNG, as a `Blob`) and `export-error` (no map yet, or the browser does not allow reading an image).
- **Without downloading**: the component's ref exposes `exportImage()`, which returns the PNG, and `download()`.
- **CORS**: the browser does not allow reading, from a canvas, images from another origin that are not served with CORS. MapLibre always requests with CORS, and `GBMap` does too with Leaflet's tiles (basemap, Tiles, WMTS and WMS). That is why a tile server without CORS does not show in either engine. Images from another origin that are not requested with CORS (e.g. a marker's icon) show in Leaflet, but do not come out in the image.
- **Leaflet** does not draw on a single canvas: the image is put back together from its tiles, the SVG of the vector layers and the markers' icons, with their opacity and `GBMapSwipe`'s clip. Popups, tooltips and HTML icons (`divIcon`) do not come out.

### Overview map

`GBMapMinimap` is a small map, `zoom-offset` levels further out (5 by default), that follows the view and shows it as a box. It is a second instance of the same engine as the map: if `GBMap` changes engine or basemap, the minimap is recreated with it.

```vue
<GBMap>
  <GBMapMinimap v-model:collapsed="isMinimapCollapsed" :zoom-offset="4" accent-color="#16a34a" />
</GBMap>
```

- **Pointer**: a click centers the map there (without animation if the system asks for reduced motion); dragging the box moves the map live.
- **Keyboard**: when focused, the arrows move the map half a view and `+` and `−` change its zoom.
- **Base layer**: the map's active one or its own with `basemap` (`{ tileLayer }` or, in MapLibre, `{ style }`), e.g. a simpler map.
- **Box**: in the theme's primary color or `accent-color` (a concrete color, because the engine draws it). With MapLibre rotated or tilted, the box is the patch of ground in view.
- **Collapse**: its button collapses and expands it (`v-model:collapsed`; `collapsible` removes it). Collapsed, the minimap is destroyed.
- **Size**: `width` × `height` (200 × 150 by default, not counting its frame), in the `position` corner (`'bottom-right'`).

### Layer popup

`GBMap`'s `#popup` slot draws a popup over the feature clicked in any layer, with whatever content the project wants: its own components, charts, buttons... Vue draws it, not the engine, so it is the same in Leaflet and in MapLibre.

```vue
<GBMap :center="[40.77, -3.72]" :zoom="10" :layers="layers">
  <template #popup="{ layer, properties, coordinates, close }">
    <ReservoirCard
      v-if="layer.id === 'reservoirs'"
      :reservoir="properties"
      @center="flyTo(coordinates)"
      @done="close"
    />
    <p v-else-if="layer.id === 'rivers'">{{ properties.name }}</p>
  </template>
</GBMap>
```

The slot receives:

| Prop | Contents |
| --- | --- |
| `feature` | The feature (GeoJSON) |
| `properties` | Its attributes |
| `layer` | Its layer, as it is in `layers` (to choose what to draw with `layer.id`) |
| `coordinates` | The point it points to, as `[lng, lat]`: the point itself or, for lines and polygons, the click location |
| `close` | Closes the popup |

- **Per layer**: if the slot draws nothing for a feature (like the basin in the example, with no branch in the `v-if`), no popup shows. A hidden or removed layer takes its popup with it.
- **When it opens** (`popup-trigger`): with `'click'` (the default), on click. It stays open so you can use what it holds and closes with its button, with Esc, with `close()` or with a click outside any feature. While it is open, the feature is marked with its layer's selected look. With `'hover'`, it shows on hover and is informational only: it does not receive clicks.
- **Placement**: above the feature, with an arrow pointing at it, or below if it does not fit. Near the edges it shifts inwards and, if it fits neither above nor below, it adjusts to the larger gap and its content scrolls. It follows the feature when the map moves.
- **Look**: the theme's surface (`--gb-color-surface`, `--gb-color-border`), light or dark according to `provideTheme`. The maximum width (320 px) is changed with `--gb-map-popup-max-width`, and the content's maximum height (360 px), with `--gb-map-popup-max-height`.
- It is a `role="dialog"` named after the layer, and the close button has its `aria-label`.

For a ready-made attribute card, without writing the content, there is `GBMapFeatureInfo`; for a short text next to the pointer, the layer style's `tooltip`.

### Point popup

`GBMapLocateButton`, `GBMapGoToCoordinates`, `GBMapReverseGeocode` and `GBMapAddressSearch` can show a popup when the mouse hovers their point (on touch, when you tap it; another tap outside closes it). The `popup` prop says what it holds:

| `popup`         | Contents                                                        |
| --------------- | --------------------------------------------------------------- |
| `'none'`        | No popup (the default)                                          |
| `'coordinates'` | The coordinates, in degrees (and the accuracy, for the location) |
| `'address'`     | The address, from the geocoder                                  |
| `'both'`        | The address and the coordinates                                 |

```vue
<GBMap>
  <GBMapLocateButton popup="both" />
  <GBMapGoToCoordinates popup="address" :geocoder="myGeocoder" />
</GBMap>
```

- The address comes from the `geocoder` prop, from `provideGeocoder` or, if there is neither, from Nominatim (see [Geocoding](#geocoding)).
- It is only requested when needed: on opening the popup or, to announce it, on arrival. It is cached by position (about 10 m give the same one) and the previous request is cancelled, so a point that moves with `follow` does not fire one request per second.
- While it loads, the popup says "Looking up the address…"; if there is none or it fails, "Address not available".
- With an address, it is also announced through `aria-live` on arrival, for those who do not use a mouse ("… Address: Puerta del Sol, Madrid").
- The popup shows above the point and, if it does not fit, below. It moves with the point when the map moves.

### Geographic utilities

Pure functions, also for your own code:

```ts
import { distance, polygonArea, circleRing, parseCoordinates, parseCoordinate, formatCoordinates } from '@pedrocalasblasco/geoblocks/map'

distance(madrid, barcelona) // 505096.36… (meters, on the sphere)
polygonArea(anillo) // m²; also lineLength, polygonPerimeter, circleArea, rectangleRing...
parseCoordinates('40°25'0.5"N 3°42'13.7"O') // { ok: true, value: { lat: 40.4168, lng: -3.7038 } }
parseCoordinate("30°20'S", 'latitude') // { ok: true, value: -30.3333… } (a single latitude or longitude)
formatCoordinates({ lat: 40.4168, lng: -3.7038 }, { format: 'dms' }) // { lat: '40° 25′ 0,5″ N', lng: '3° 42′ 13,7″ O' } (in Spanish)
```

## Charts (`@pedrocalasblasco/geoblocks/charts`)

- **[`GBChart`](src/charts/components/GBChart.vue)**: generic cartesian chart (lines, bars, areas, bands and scatter on a time, numeric or category axis), polar bars with `polar` or a heat calendar with `calendar`.
- **[`GBHydrographChart`](src/charts/components/GBHydrographChart.vue)**: hydrograph, with precipitation at the top (bars, inverted axis) and discharge or level below. Precipitation can go aligned in its own panel (`precipitation-layout="panel"`, the default) or overlaid on the discharge with its axis on the right (`"overlay"`), hanging from the top or not (`precipitation-inverted`). Each series' name and style (observed or forecast) come from its `name` and its `style` (see below). Any generated series (axis, style, legend…) is tweaked with `seriesOverrides` by its id, and the axes with `yAxisOverrides`. It tells observed and forecast apart, accepts several forecast sources with p10–p90 and p25–p75 percentile bands, and marks the alert thresholds and the "now" line. **What it is for**: how much is the river carrying now, how did it respond to the rain and what will happen in the next hours? It is the working chart of flood monitoring and of reservoir operation during floods.

**Two engines with the same props**, just like `GBMap` with Leaflet and MapLibre. You choose with `chart-library` and install only the one you use:

```bash
npm install echarts                     # chart-library="echarts" (default)
npm install chart.js chartjs-plugin-annotation chartjs-plugin-zoom chartjs-adapter-date-fns   # "chartjs"
```

Everything is set through props:
- 1 to 4 Y axes (`yAxes`), with unit, side, inverted or logarithmic axis;
- stacked panels with a shared X axis (`panels`);
- thresholds and intervals as annotations (`annotations`), colored by alert level;
- a "now" line (`now`);
- each series' name and color (`series[i].name` / `.color`; also `'var(--gb-data-cat-N)'`) and the axis it goes on (`series[i].yAxis`);
- a toolbar (`toolbar`), the same in both engines: reset zoom, downloads (PNG, SVG, CSV) and fullscreen, plus the project's own items;
- patterns in the fills (`patterns`) so as not to rely on color;
- a legend at the top, bottom or side (`legend="bottom"`), with the values under the cursor if `legend-values` is on (with `:tooltip="false"`, instead of the tooltip);
- `tooltip`, `legend`, `zoom`, `height` and `animation`;
- polar coordinates (`polar`), for wind roses and other bars around a circle;
- a heat calendar (`calendar`), one cell per day;
- `nativeOptions`, as an escape hatch to the engine's own options.

Colors, texts and formats come from the tokens and the active language: light/dark, and Spanish (Spain) by default.

```vue
<GBChart
  :series="[{ id: 'q', name: 'Caudal', type: 'line', data: caudal }]"
  :y-axes="[{ id: 'q', label: 'Caudal', unit: 'm³/s' }]"
  :annotations="{ y: [{ value: 120, level: 'rojo', label: 'Umbral rojo' }] }"
  now
/>

<GBHydrographChart
  :discharge="{
    observed: [{ id: 'saih', name: 'Observado', values: caudal }],
    forecasts: [{ id: 'eps', name: 'EPS', values: mediana, percentiles }],
  }"
  :precipitation="{ observed: [{ id: 'saih', name: 'Lluvia', values: lluvia }] }"
  :thresholds="[{ value: 90, level: 'amarillo' }, { value: 130, level: 'naranja' }]"
/>
```

**Polar coordinates.** With `polar`, the categories of the X axis go around the circle (the first one at the top, clockwise) and the first Y axis is the radius, as in a wind rose. Only bars are drawn (series with the same `stack` pile outwards; without it, each one takes its share of the sector), in a single panel and without zoom or annotations. `polar: { centerLabel }` writes a text in the centre (each `\n` starts a line) and leaves a hole for it (`hole`, as a fraction of the radius: 0.26 by default with a label). The tooltip, legend, patterns, export, table and CSV are the same as in cartesian charts. Both engines draw it alike: ECharts with its polar system and Chart.js with a plugin of the library, from the same geometry.

```vue
<GBChart
  polar
  :x-axis="{ type: 'category' }"
  :y-axes="[{ id: 'frecuencia', unit: '%' }]"
  :series="[
    { id: 'flojo', name: '0–4 m/s', type: 'bar', stack: 'viento', data: [['N', 3], ['NE', 4] /* ... */] },
    { id: 'fuerte', name: '> 4 m/s', type: 'bar', stack: 'viento', data: [['N', 1], ['NE', 2] /* ... */] },
  ]"
/>
```

**Heat calendar.** With `calendar`, each point is a day and its cell takes the colour of its series: to colour by value bands, one series per band (`GBCalendarChart` does it for you). Each year is a row, with the weeks in columns, the days of the week downwards and a line between months (`orient: 'vertical'` puts each year in a column, for narrow screens; `'auto'`, the default, picks the one with the largest cells). `calendar: { startMonth: 10 }` starts each row in October (hydrological years), and `firstDay` sets the first day of the week (by default, the locale one: Monday in `es` and `en`, Sunday in `en-US`). A single panel, without zoom or annotations, and the tooltip of each cell. The legend (which hides a series), patterns, export, table, CSV and keyboard are the same as in the other charts. Both engines draw it alike: ECharts with its native calendar and Chart.js with a plugin of the library, from the same geometry.

```vue
<GBChart
  :calendar="{ startMonth: 10 }"
  :y-axes="[{ id: 'lluvia', label: 'Lluvia', unit: 'mm' }]"
  :series="[
    { id: 'debil', name: '0,1–5 mm', type: 'bar', color: 'var(--gb-data-seq-300)', data: [[new Date(2025, 9, 3), 2.4] /* ... */] },
    { id: 'fuerte', name: '≥ 5 mm', type: 'bar', color: 'var(--gb-data-seq-600)', data: [[new Date(2025, 9, 8), 12.5] /* ... */] },
  ]"
/>
```

**Shape of each variable.** `discharge`, `inflow`, `outflow`, `volume`, `level` and `precipitation` share the same shape (`HydroVariable`): a list of **observed** series and another of **forecasts**, and each series has its `id`, its `name` and its `style`:

```ts
{
  observed: [
    { id: 'saih', name: 'SAIH', values: caudal, style: { color: '#2a78d6' } },
    { id: 'aforos', name: 'Aforos manuales', values: aforos, style: { color: '#6250d6', type: 'dotted' } },
  ],
  forecasts: [
    { id: 'harmonie', name: 'Harmonie', values: harmonie, style: { color: '#eb6834' } },
    { id: 'eps', name: 'EPS', values: mediana, percentiles, style: { type: 'dashdot' }, bandStyle: { 'p10-p90': { opacity: 0.1 } } },
  ],
  unit: 'm³/s',
}
```

A variable can have several observed series (e.g. the SAIH station and the manual gaugings at the same point). The first one takes the variable's color and the next ones, others from the palette: with several, it is a good idea to give them a `color`.

**Hydrograph legend.** Precipitation goes on its own legend row, with its title ("Precipitation", or its `label`), below the discharge series. Its series are called "Precipitation · <name>" in the tooltip, the table and the CSV, so an "Observed" rainfall is not confused with the "Observed" discharge and each one hides separately. With `legend-values`, the rainfall values also show on that second row.

**Reservoirs and other quantities in the same chart.** Besides `discharge`, the main panel accepts:

| Prop      | What it is         | Axis                                 | Default unit                  |
| --------- | ------------------ | ------------------------------------ | ----------------------------- |
| `inflow`  | Inflow             | the discharge's (shared)             | `m³/s`                        |
| `outflow` | Outflow            | the discharge's (shared)             | `m³/s`                        |
| `volume`  | Stored volume      | its own                              | `hm³`                         |
| `level`   | Level or elevation | its own                              | `m` (`unit: 'msnm'` for elevations) |

They are all `HydroVariable` (observed and forecasts with percentiles, like `discharge`), and `discharge` is optional: a reservoir chart can have only inflow, outflow, volume and level. Volume and level put their axis on the side with fewer axes, without forcing 0; each variable has a fixed color (which does not change when forecasts are hidden) and its forecasts are called "Variable · Source". Thresholds go on the axis of their `variable`:

```vue
<GBHydrographChart
  :inflow="{
    observed: [{ id: 'saih', name: 'Entrada', values: entrada }],
    forecasts: [{ id: 'eps', name: 'EPS', values: entradaEps }],
  }"
  :outflow="{ observed: [{ id: 'saih', name: 'Salida', values: salida }] }"
  :volume="{ observed: [{ id: 'saih', name: 'Volumen', values: volumen }] }"
  :level="{ observed: [{ id: 'saih', name: 'Cota', values: cota }], unit: 'msnm' }"
  :thresholds="[
    { value: 826, level: 'amarillo', variable: 'volume', label: 'Resguardo' },
    { value: 649.9, level: 'rojo', variable: 'level', label: 'Cota máxima' },
  ]"
/>
```

**Style of each series.** Each observed series and each forecast has its `style` (`HydroLineStyle`), with `color`, `width` (px) and `type`, which can be `'solid'`, `'dashed'`, `'dotted'` or `'dashdot'`. By default, the observed series is solid and the forecasts dashed, 2 px. A forecast's color also tints its percentile bands and its rain bars; for precipitation (bars) only the color counts.

```vue
<GBHydrographChart
  :discharge="{
    observed: [{ id: 'saih', name: 'Observado', values: caudal, style: { color: '#2a78d6', width: 3 } }],
    forecasts: [
      { id: 'harmonie', name: 'Harmonie', values: harmonie, style: { color: '#eb6834', type: 'dashed' } },
      { id: 'eps', name: 'EPS', values: eps, percentiles, style: { color: '#05a873', width: 2, type: 'dashdot' } },
    ],
  }"
/>
```

**Percentiles (uncertainty bands).** An ensemble forecast (e.g. EPS) can carry, besides its median in `values`, four percentiles in `percentiles`. They are drawn as two shaded bands under the line:

| Band        | Between               | What it shows                           | Default opacity |
| ----------- | --------------------- | --------------------------------------- | --------------- |
| `'p10-p90'` | `p10` and `p90`       | 80% of the members (wider)              | 0.15            |
| `'p25-p75'` | `p25` and `p75`       | the central 50% (narrower and stronger) | 0.3             |

- **Data**: each percentile is a `[instant, value]` series like `values`, and each pair (p10 with p90, p25 with p75) has to share the same instants. If one of a pair is missing, that band is not drawn.
- **Which ones show**: the `bands` prop (`['p10-p90', 'p25-p75']` by default; `[]` hides them), which the toolbar's percentiles button changes with `v-model:bands`.
- **Look**: the forecast's `bandStyle`, per band (`HydroBandStyle`): `color` (by default, the forecast line's), `opacity`, `name` and `legend`.
- **Legend**: each band has its entry ("EPS p10–p90"), with its color and opacity; clicking it hides it. `legend: false` removes it from the legend.
- **Tooltip, table and CSV**: each band comes out with its lower and upper value.

```vue
<GBHydrographChart
  :discharge="{
    observed: [{ id: 'saih', name: 'Observado', values: caudal }],
    forecasts: [
      {
        id: 'eps',
        name: 'EPS',
        values: mediana,
        percentiles: { p10, p25, p75, p90 },
        style: { color: '#05a873', type: 'dashdot' },
        bandStyle: {
          'p10-p90': { opacity: 0.1, name: 'EPS (80 % de los miembros)' },
          'p25-p75': { color: '#047857', opacity: 0.35 },
        },
      },
    ],
  }"
/>
```

**Units.** Each variable has its `unit`, which shows in the axis title, the tooltip, the table and the CSV. Precipitation uses `mm` by default (accumulated in each interval); for intensity, `unit: 'mm/h'`. In a short panel, if the full title ("Precipitation (mm/h)") does not fit, the axis shows only the unit ("mm/h").

With precipitation, discharge, volume and level you reach the 4 Y axes `GBChart` accepts. Series ids follow the pattern `<variable>-observed-<id>`, `<variable>-<source>` and `<variable>-<source>-p10-p90` (for `seriesOverrides`), and the axes are `'precipitation'`, `'discharge'`, `'volume'` and `'level'` (for `yAxisOverrides`).

### Precipitation: `GBPrecipitationChart`

Observed precipitation (telemetry, areal precipitation...) and forecast precipitation (WRF, ECMWF...) on the left axis, and the **cumulative** total of each series that asks for it on the right one (mm). By default, the tooltip only gives the date and the values go in the legend, with the cumulative totals on their own row.

**What it is for.** How much has it rained, how intensely, and how much more will fall? It follows a rainfall event before it reaches the river: intensities against heavy rain thresholds, event totals (observed and forecast in a single curve) and the rain gauge against the catchment areal precipitation and several models.

```vue
<GBPrecipitationChart
  v-model:show-cumulative="verAcumulados"
  toolbar
  :series="[
    { id: 'tr', name: 'P. TR', values: telemetria, input: 'intensity', intervalMinutes: 10, cumulative: true },
    { id: 'areal', name: 'P. Areal', values: areal },
    { id: 'wrf', name: 'WRF', kind: 'forecast', values: wrf, cumulative: { name: 'Acumulat', style: { color: '#14b554' } } },
  ]"
/>
```

**mm or mm/h: `input` and `rate`.** Each series says how its values arrive and the chart what it shows; the library converts both ways:

| Series `input`      | Chart `rate`               | What happens                                             |
| ------------------- | -------------------------- | -------------------------------------------------------- |
| `'depth'` (default) | `'intensity'` (default)    | mm in the interval ÷ hours in the interval → mm/h        |
| `'intensity'`       | `'depth'`                  | mm/h × hours in the interval → mm                        |
| same                | same                       | sorted, and negative values become 0                     |

- `'depth'` is the mm fallen in the interval that **ends** at each instant (the usual case in SAIH and in model outputs).
- The interval's length is the distance to the previous point; the first point uses the series' typical interval (the median), so there is no false drop to 0 at the start. With gaps, set the length with `intervalMinutes`.
- The cumulative total is always computed in mm, even if the series arrives in mm/h.
- The conversions are exported as pure functions: `toIntensity`, `toDepth`, `convertPrecipitation`, `toCumulative`, `cumulativeAt`, `intervalHours` and `sortByTime`.

**Cumulative totals** (`cumulative: true` or `PrecipitationCumulative`): one per series, in its series' color (or its `style`'s), on the right axis.

- **The forecast continues the observed series**: it starts where the cumulative total of the first observed series that has one ends, linked to its last point (the episode's total in a single curve). `continueFrom: '<id>'` picks another series and `continueFrom: false` starts at 0.
- `from` starts adding at an instant; `name` and `style` customize them.
- With `toolbar`, a button shows or hides them all (`v-model:show-cumulative`); each one can also be hidden from the legend.

**Default drawing: a hyetograph.** Separate columns, each covering the interval that ends at its instant and with its outline, so series with different intervals (telemetry every 10 min, hourly or 3-hourly forecasts) each keep their width instead of becoming threads. The separation is drawing only: the tooltip, the table and the CSV carry the real data.

**Common interval** (`interval`, in minutes; e.g. `60`): the Δt of a classic hyetograph. Each series with an equal or finer interval adds its mm into that interval (aligned to local midnight) and all its columns have the same width, so with `rate="depth"` the heights compare across series. Coarser series (a 3-hourly forecast with `interval: 60`) stay as they are: spreading their rain would mean inventing how it fell. The cumulative total does not change. It is also exported as a pure function, `aggregateDepth`.

Observed series are almost opaque (0.85) and forecasts semi-transparent (0.5), so overlapping ones stay visible; change it with `opacity`. There can be **several observed and several forecast series at once** (e.g. rain gauge and areal precipitation; WRF and ECMWF), and each forecast continues the observed cumulative total. `display: 'line' | 'area'` turns them into a line or an area (the forecast as an area, with a **gradient**: `gradient`), with their `style`. Intensity or cumulative thresholds with `thresholds` (`axis: 'rate' | 'cumulative'`).

**Model selector** (as in viewers with WRF and ECMWF): a custom `select` in the toolbar; the chart fetches no data, the project swaps the series when it receives `toolbar-change`:

```vue
<GBPrecipitationChart
  :series="series"
  :toolbar="{ items: [{ type: 'select', id: 'modelo', label: 'Modelo', value: modelo, showCount: true,
    options: [{ value: 'WRF', label: 'WRF (3 días)' }, { value: 'ECMWF', label: 'ECMWF (7 días)' }] }] }"
  @toolbar-change="({ value }) => (modelo = value)"
/>
```

### Reservoir: `GBReservoirChart`

The volume of the current hydrological year against the minimum–maximum band and the mean of previous years, with the capacity as a line. The history is grey context; the current year, the most visible line.

**What it is for.** How is the reservoir compared with other years on this same date? It is the chart of water reserves for basin authorities and operation boards, of scarcity and drought indicators, and of the "we are at X % against a Y % average" of bulletins.

```vue
<GBReservoirChart :capacity="835" :history="volumenes" previous-year />
```

- **Data** (in hm³, `[date, value]` points):
  - `history`: one long series of several years, daily or weekly. The band and the mean come from it (without the drawn year), and so do the previous year and, without `current`, the current one.
  - `current`: the volumes of the drawn year, if they come apart.
  - `statistics`: the minimum, maximum and mean per day of the year (`{ month, day, min, max, mean }`), if the server already gives them. They win over `history`.
- **Year**: the hydrological year starts in October (`year-start` changes the month) and is named "2025-26". By default the chart draws the year of the last reading; `year` picks another (the year it starts). `statistics-years` (`{ from, to }`) narrows the years of the band, e.g. a 30-year normal.
- **Unit**: `display="volume"` (hm³) or `"percent"` (% of capacity, to compare reservoirs of different sizes). The legend always gives the last volume and its fill: "2025-26: 319.6 hm³ (38%)".
- **Previous year** (`previous-year`): a thin line with last year's volumes on this year's dates. `true` takes it from `history`; or pass its points.
- **Pure functions**: `reservoirStatistics` computes the band and the mean as the chart does: it turns the series into daily values (the mean of each day, interpolating weekly readings, without filling gaps of more than a month) and compares each day with the same day of the other years. Also `hydroYearOf`, `hydroYearLabel`, `hydroYearPoints`, `placeStatistics`, `shiftYears` and `statisticsYears`.
- The generated series are `'range'`, `'mean'`, `'previous'` and `'current'` (for `series-overrides`), and the axis is `'volume'`. Everything goes into the CSV, the accessible table and the description, and the band takes a `pattern` with `patterns`.

### Seasonal: `GBSeasonalChart`

The current hydrological year against percentile bands and the median of previous years, day by day: is the flow, the level or the snow above or below normal? The history is grey context, with the wide bands lighter; the current year, the most visible line.

**What it is for.** Is this year above or below normal for the season? It places today's value within the climatology of the day: hydrological drought monitoring ("flow is at the 25th percentile for the season"), snow, aquifers or temperature.

```vue
<GBSeasonalChart :history="caudales" log-scale previous-year />
```

- **Variable**: `variable` gives the axis title and unit: `'flow'` (m³/s, the default), `'level'` (m), `'volume'` (hm³), `'snow'` (snow water equivalent, mm) or `'precipitation'` (mm). For any other, `label` and `unit`.
- **Bands** (`bands`): pairs of percentiles, `[[10, 90], [25, 75]]` by default; 0 is the minimum and 100 the maximum (`[[0, 100]]` is the min–max). `median` (on by default) adds the median as a dashed line.
- **Log scale** (`log-scale`): from low water to a flood there are several orders of magnitude. Values ≤ 0 are not drawn.
- **Data, year and previous year**: as in `GBReservoirChart`: `history` (daily or weekly, several readings of a day count as their mean), `current`, `statistics` (`{ month, day, percentiles: { 10: 2.1, 50: 4.8, 90: 12.3 } }`, with the percentiles of `bands` and, with `median`, the 50th), `year`, `year-start`, `statistics-years` and `previous-year`.
- **Pure functions**: `seasonalStatistics` computes the percentiles per day of the year as the chart does, and `percentile` interpolates like NumPy's default (type 7). `dailyValuesByDay` gives the raw values of each day, for other statistics.
- The generated series are one per band (`'band-10-90'`, `'band-25-75'`...), `'median'`, `'previous'` and `'current'` (for `series-overrides`), and the axis is `'value'`. Everything goes into the CSV, the accessible table and the description, and the bands take a `pattern` with `patterns`.

### Climogram: `GBClimogramChart`

Each month's precipitation as bars (left axis) and the mean temperature as a line (right axis), with the band of mean highs and lows when the months bring them.

```vue
<GBClimogramChart :months="normales" gaussen />
```

- **Data** (`months`): the 12 months already computed, a climate normal: `{ month, precipitation, temperature, temperatureMax?, temperatureMin? }` in mm and °C. A missing month leaves a gap. The legend gives the yearly total and the mean temperature when all twelve are there.
- **Gaussen scale** (`gaussen`): the precipitation axis is worth twice the temperature one (10 °C level with 20 mm), with the ticks of both axes aligned, and the dry months, where the precipitation falls below the temperature curve (P < 2T), are shaded.
- **First month** (`year-start`): January by default; 10 starts in October, the hydrological year.
- **Pure function**: `climateNormals({ precipitation, temperature, temperatureMax?, temperatureMin? }, { from, to })` computes the 12 months from daily series: the mean over the years of each month's total precipitation and mean temperature. A month of a year only counts if it is complete: no day missing for the precipitation, at most 10 missing days for the temperature (WMO rule).
- The generated series are `'precipitation'`, `'temperature'`, `'temperature-range'` and `'dry'` (for `series-overrides`), and the axes are `'precipitation'` and `'temperature'`. Everything goes into the CSV, the accessible table and the description, and the bars and bands take a `pattern` with `patterns`.

### Anomaly: `GBAnomalyChart`

Each period (month or year) as a bar that rises or falls from the normal, warm or cool by its sign, with an optional running mean.

**What it is for.** How far is each month or year from its normal? It is the chart of monthly and annual climate balances ("November, 90 % drier than normal") and, with a running mean, of trends such as warming or a dry spell.

```vue
<GBAnomalyChart :values="temperaturasAnuales" :normal="15.2" :running-mean="10" />
```

- **Data**: `values` (`[date, value]` per month or year) and `normal`, one value (e.g. the 1991-2020 mean) or 12 monthly values from January to December. Or the anomalies already computed in `anomalies`, which win.
- **Mode** (`mode`): `'difference'` (value minus normal, in the variable's unit; the default) or `'percent'` (that difference as % of normal: +20% is 20% above).
- **Variable** (`variable`): `'temperature'` (°C, the default; above normal in red), `'precipitation'` (mm) or `'flow'` (m³/s), both with above normal in blue (wetter). For any other, `label`, `unit` and `polarity` (`'warm-positive'` or `'cool-positive'`).
- **Running mean** (`running-mean`): how many periods go into each mean (the last ones up to each point), as a line over the bars.
- The dates are written as years in a yearly series and as months in a monthly one, also in the tooltip. A line marks the normal at zero.
- **Pure functions**: `anomalies(values, normal, mode)` and `runningMean(points, window)`.
- The generated series are `'above'`, `'below'` and `'running-mean'` (for `series-overrides`), and the axis is `'anomaly'`. Everything goes into the CSV, the accessible table and the description, and the bars take a `pattern` with `patterns`.

### Flow duration curve: `GBFlowDurationChart`

For each % of the time, the flow exceeded during that time, with the characteristic flows marked and other curves to compare.

**What it is for.** What flow can be expected for what part of the time? It sums up a river's regime in one curve: environmental flows and water rights (Q90, Q95), the design flow of a hydropower plant, and comparing periods (before and after a dam), dry and wet years or stations.

```vue
<GBFlowDurationChart
  :values="caudalesDiarios"
  :compare="[{ id: 'seco', name: '2023', values: caudales2023 }]"
/>
```

- **Data**: `values`, a flow series (`[date, m³/s]`). Every value weighs the same, so a regular series such as the daily mean works best; nulls do not count. The curve goes from 0 to 100% of the time, with finer steps at both ends.
- **Compare** (`compare`): other curves (`{ id, name?, values, color? }`): another period, a dry year, another station. Each takes the next colour of the categorical palette. A curve without `name` is named after the years it spans ("2023", "1991–2020").
- **Characteristic flows** (`quantiles`): `[10, 50, 90]` by default, as % of the time each one is exceeded (Q10 is a high flow, Q90 a low flow). They are marked on the main curve with a point and a vertical line labelled with the value ("Q90: 1.2 m³/s"); `[]` marks none.
- **Flow axis**: logarithmic by default, so floods and low flows read at once; `:log-scale="false"` makes it linear. Flows ≤ 0 are not drawn on the log axis. `label` and `unit` (`'m³/s'` by default) for other variables.
- **Pure functions**: `flowDurationCurve(values)` (the `[% of time, flow]` points) and `flowQuantile(values, p)`.
- The generated series are `'curve'`, `'compare-<id>'` and `'quantiles'` (for `series-overrides`), and the axis is `'flow'`. Everything goes into the CSV, the accessible table and the description.
- `GBChart` gains `x-axis.unit` for numeric X axes: it formats the ticks, the tooltip and the table with `formatUnit` ("50 %") and goes into the CSV header.

### Rating curve: `GBRatingCurveChart`

Discharge on X and stage on Y, with the rating curves of a station, their validity and the gaugings.

```vue
<GBRatingCurveChart :curves="curvas" :gaugings="aforos" :current="1.32" :tolerance="10" />
```

- **Curves** (`curves`): each one with its segments `{ a, h0, b, from?, to? }` (Q = a·(h − h0)^b between the levels `from` and `to`, the usual form of river basin authorities) and its validity (`validFrom`, included; `validTo`, excluded). The latest one (or `active-curve`) is drawn solid and thicker; the others, dashed. A curve without `name` is named after its validity ("From Mar 2021").
- **Gaugings** (`gaugings`): `{ date, level, discharge }`. Each takes the colour of the curve in force on its date, and the tooltip gives its deviation from it ("deviation +4.2%"). Those outside every validity, in grey.
- **Tolerance** (`tolerance`): a band of ±N % of the flow around the highlighted curve (up to 90), to see which gaugings fall outside.
- **Current stage** (`current`): a point on the highlighted curve and a line with the stage and its flow ("Now: 1.32 m · 18.4 m³/s").
- **Axes**: linear by default; `log-scale` puts both on a log scale (each segment gets close to a straight line), with the curves starting at a tenth of the lowest gauged flow. `discharge-unit`/`discharge-label` and `level-unit`/`level-label` for other units. The tooltip shows the pointed item by default (`{ mode: 'item' }`).
- **Pure functions**: `ratingDischarge(segments, level)`, `ratingLevel(segments, discharge)`, `gaugingDeviation(gauging, segments)`, `curveAt(curves, date)` and `fitRatingCurve(gaugings, { h0? })`, which fits a segment by least squares on logarithms (searching for h0 if it is not given).
- The generated series are `'curve-<id>'`, `'gaugings-<id>'`, `'gaugings-other'`, `'tolerance'` and `'current'` (for `series-overrides`), and the Y axis is `'level'`. Everything goes into the CSV, the accessible table and the description, and the band takes a `pattern` with `patterns`.
- `GBChart` gains `x-axis.scale: 'log'` for numeric X axes and `notes` on a series: one text per point that the tooltip adds after its value. In Chart.js, an item tooltip now shows the pointed point even when the cursor is not exactly on its X.

### Wind rose: `GBWindRoseChart`

For each direction (N, NNE…; north at the top), a bar with the % of the time the wind comes from there, split into speed classes stacked outwards, and the % of calms in the centre. It is `GBChart` in polar coordinates (`polar`), so it works with both engines.

```vue
<GBWindRoseChart :observations="viento" />
<GBWindRoseChart :observations="viento" :sectors="8" unit="km/h" :speed-classes="[0, 10, 20, 40]" />
```

- **Data**: `observations`, `{ direction, speed }` (the direction the wind comes from, in degrees from north, and the speed in `unit`), from which the rose is computed; or `table`, the rose already computed (`{ frequencies, calm? }`: % of each class in rows and of each direction in columns, from north clockwise), which wins over the observations and whose columns set the directions.
- **Directions** (`sectors`): 16 by default, or 8. In Spanish, W is O (ONO, OSO…).
- **Speed classes** (`speed-classes`): the lower bound of each one; the last has no top ("10 m/s or more"). By default 0, 2, 4, 6, 8 and 10 m/s, or 0, 10… 50 km/h with `unit="km/h"`. Each class takes a step of the sequential palette: darker, faster.
- **Calms** (`calm`): below this speed (0.5 m/s or 2 km/h by default) the wind counts in no direction. Their % goes in the centre, the data table, the CSV and the description.
- **Scale**: rings at round steps (5, 10, 15… %). To compare several roses on the same scale, `:y-axis-overrides="{ frequency: { max: 20 } }"`.
- **Pure functions**: `windRoseTable(observations, { sectors, speedClasses, calm })`, which returns `{ frequencies, calm, count }`, plus `windSector(direction, sectors)` and `speedClassIndex(speed, classes)`.
- The generated series are `'class-<i>'`, one per class from 0 (for `series-overrides`), and the axis is `'frequency'`. `x-click` and `point-click` give the direction's name in `x`.
- `GBChart` gains `polar.center` (`{ label, value }`): a value in the centre that is written in the hole with the format of the first Y axis and goes into the data table, the CSV and the description. Polar rings now use round steps, and stacked sectors are separated by a thin line. `var(--gb-data-seq-N)` (N from 100 to 700, in steps of 50) can now be used as a series colour.

### Heat calendar: `GBCalendarChart`

One year per row (or per column), with the weeks in columns and one cell per day in the colour of its class. It is `GBChart` with `calendar`, so it works with both engines.

```vue
<GBCalendarChart :values="lluvia" unit="mm" :start-month="10" />
<GBCalendarChart :values="lluvia" unit="mm" :thresholds="[1, 10, 30]" />
<GBCalendarChart
  :values="caudal"
  aggregate="max"
  unit="m³/s"
  :classes="[{ from: 0, level: 'normal' }, { from: 120, level: 'amarillo' }, { from: 250, level: 'rojo' }]"
/>
```

- **Data**: `values`, points `[instant, value]`. If a day has several (hourly or 10-minute data), `aggregate` combines them: `'sum'` (the default, for rainfall), `'mean'`, `'max'` or `'min'`. Days are local calendar days, and `null` does not count.
- **Classes by thresholds**: `thresholds` are the limits between classes (`[1, 10]` gives "Below 1", "1 – 10" and "10 or more"). By default they are round thresholds (1, 2 or 5 times a power of 10) taken from the quantiles of the positive values, so every class has days even with skewed data such as rainfall. Each class takes a step of the sequential palette: darker, more.
- **Classes with their own name and colour**: `classes`, `{ from, level?, name?, color? }`, each from `from` up to the next one (the first also takes what is below it). `level` gives the class the name and the colour of an alert level (`var(--gb-alert-<level>)`). They win over `thresholds`.
- **Calendar**: `start-month` (1 by default; 10 for hydrological years), `first-day` (the locale one by default) and `orient` (`'auto'`, `'horizontal'` or `'vertical'`), as in `GBChart`'s `calendar`.
- **Pure functions**: `dailyValues(values, aggregate)`, `calendarThresholds(values, count?)` and `roundThreshold(value)`, plus `buildCalendar`.
- The generated series are `'class-<i>'`, one per class from 0 (for `series-overrides`), and the axis is `'value'`. Every day goes into the CSV and the accessible table, and the cells take a `pattern` with `patterns`. `x-click` and `point-click` give the day in `x`.
- `GBChart` now resolves `var(--gb-alert-<level>)` (and its `-text` and `-strong` variants) as a series colour, in light and dark.

### Props, events and methods

The two charts share names, types and default values: `GBHydrographChart` is a configuration of `GBChart`, and everything that is not specific to the hydrograph is passed through as is.

| Prop                         | `GBChart`                     | `GBHydrographChart`        | What for                                                    |
| ---------------------------- | ----------------------------- | -------------------------- | ----------------------------------------------------------- |
| `chart-library`              | `'echarts'`                   | `'echarts'`                | Engine: `'echarts'` or `'chartjs'`                          |
| `series` / `discharge`, `precipitation` | required           | `discharge` required       | Data                                                        |
| `x-axis`                     | `{ type: 'time' }`            | always time                | X axis title, date format and limits                        |
| `y-axes` / `extra-y-axes`    | one automatic axis            | the hydrograph's           | 1 to 4 Y axes                                               |
| `annotations`                | —                             | —                          | Thresholds and intervals (in the hydrograph, besides `thresholds`) |
| `now`                        | `false`                       | **`true`**                 | "Now" line (`true` = the current time, or a date)           |
| `current-time`               | —                             | —                          | Line at the selected instant (`v-model:current-time`)       |
| `sync-group`                 | —                             | —                          | Shares cursor, tooltip and zoom with other charts           |
| `tooltip`                    | `true`                        | `true`                     | Tooltip: `true` (date and values), `'time'` (date only), `false` or `{ mode: 'shared' \| 'item', content: 'values' \| 'time' }` |
| `legend`, `legend-values`    | automatic, `false`            | automatic, `false`         | Legend and values under the cursor                          |
| `zoom`                       | `false`                       | `false`                    | Horizontal zoom (and a slider in ECharts)                   |
| `toolbar`, `file-name`       | only "Reset zoom" with zoom, `'chart'` (`'grafica'` in Spanish) | same | downloads, fullscreen, custom items and, in the hydrograph, its actions |
| `patterns`                   | `false`                       | `false`                    | Patterns for color blindness                                |
| `aria-label`, `description`  | generated                     | generated                  | Accessible name and description                             |
| `data-table`                 | `true`                        | `true`                     | Hidden table for screen readers                             |
| `height`                     | `320`                         | **`420`** (two panels)     | Height in px or CSS                                         |
| `animation`, `loading`, `empty-text`, `error`, `theme`, `native-options` | same | same | States, theme and escape hatch to the engine         |

**Events** (the same in both): `point-click` `{ seriesId, x, y }`, `x-click` `{ x }`, `time-select` `{ time }`, `update:current-time`, `range-change` `{ start, end }` and `ready` `{ library, instance }`.

**Methods** (through a `ref`, type `ChartExposed`, the same in both): `exportImage(format?)`, `exportData(options?)`, `download(format)`, `toggleFullscreen()`, `resetZoom()`, `getInstance()` and `refresh()`.

### Performance

Tested with **5 series of 100,000 points** (`npm run perf:charts`):

| 5 × 100,000 points       | ECharts | Chart.js |
| ------------------------ | ------: | -------: |
| Mount and first draw     |  0.9 s  |   0.9 s  |
| Move the cursor (step)   |  33 ms  |   33 ms  |
| Export CSV (5 MB)        |  1.1 s  |   1.4 s  |

For large series, pass the data in a `shallowRef`: with `ref`, mounting takes twice as long.

### Sparkline: `GBSparkline`

A small series without axes, for tables, cards and detail panels. It is **pure SVG, with no chart engine**, so it fits in every row of a long table and needs neither ECharts nor Chart.js.

```vue
<GBSparkline :values="caudales24h" :format="(v) => formatUnit(v, 'm³/s')" area />
```

- `values` is `(number | null)[]`: a `null` breaks the line.
- `min` and `max` fix the scale, to compare several series (by default, each series uses its own).
- `width` and `height` (96 × 24 px), `color` (`--gb-data-cat-1` by default), `area` and `showLast` (a dot on the last value).
- For screen readers it is an image with a translated summary: last value, minimum, maximum and trend ("rising", "falling" or "steady"). `format` formats its values, and `label` replaces it.
- Without `theme`, it follows the colour scheme around it (the table, the card), like `GBChart`.
- The pure functions `sparklineGeometry` and `sparklineTrend` are exported too.

### Toolbar

With `toolbar`, the chart shows on the right, as icons with their accessible name and tooltip:
- "Reset zoom" (if there is `zoom`);
- a "Download" menu with PNG, SVG and CSV;
- fullscreen.

An object picks which ones: `:toolbar="{ svg: false, fullscreen: false }"`. With `downloadMenu: false`, downloads are one button per format. Files are named after `file-name` (by default, `chart` in English and `grafica` in Spanish).

**Custom items** (`toolbar.items`), on the left, for whatever each viewer needs. They are controlled: the toolbar emits `toolbar-action` and `toolbar-change`, and the project updates its state and the items.

| `type`   | What it is                                                             | Event                                    |
| -------- | ---------------------------------------------------------------------- | ---------------------------------------- |
| `button` | Button (icon only if it has `icon`); with `pressed`, a toggle          | `toolbar-action` `{ id }`                |
| `select` | Menu of checkboxes (`multiple`, with `selectAll` and `showCount`) or radios | `toolbar-change` `{ id, value }`    |
| `menu`   | Menu of actions; options with `pressed` show as checked                | `toolbar-action` `{ id, itemId }`        |
| `chip`   | A tag (e.g. the simulation date); `tone: 'primary'` highlights it      | —                                        |
| `info`   | Key figures: label / value pairs with a unit, in the language's format | —                                        |

Every item accepts `disabled` and `disabledReason` (the tooltip that explains why). For anything that does not fit, the `#toolbar-start` and `#toolbar-end` slots.

```vue
<GBHydrographChart
  :discharge="caudal"
  :toolbar="{
    items: [
      { type: 'chip', id: 'simulacion', label: '20 oct, 06:00', tone: 'primary' },
      { type: 'select', id: 'lluvia', label: 'Lluvia', icon: mdiCloudOutline, value: lluvia, showCount: true,
        options: [{ value: 'harmonie', label: 'Harmonie' }, { value: 'eps', label: 'EPS' }] },
    ],
  }"
  @toolbar-change="({ id, value }) => id === 'lluvia' && (lluvia = value)"
/>
```

**The hydrograph's own actions.** With `toolbar`, `GBHydrographChart` adds three, which only show if they make sense with the data and can be turned off one by one (`focusThreshold`, `forecastSelector` and `bandsToggle`, set to `false`):
- **Focus on threshold**: each press leaves a single threshold, from lowest to highest, and the axis fits the data and that threshold. After the last one, it returns to all of them (`threshold-focus` event).
- **Forecasts**: checkboxes to choose which sources show, in both panels (`v-model:visible-forecasts`). Hiding one does not change the others' color.
- **Percentiles**: shows or hides the bands (`v-model:bands`).

They work without writing anything; with `v-model`, the project knows and controls their state. The full example is in the playground, under "GBHydrographChart: custom toolbar".

### Export

The toolbar's downloads can also be done from outside, with a `ref` (type `ChartExposed`). It works the same for `GBChart` and `GBHydrographChart`:

```ts
const chart = ref<ChartExposed>()
const png = await chart.value!.exportImage() // data URL; also 'svg'
const csv = chart.value!.exportData() // CSV text
await chart.value!.download('csv') // downloads the file
await chart.value!.toggleFullscreen()
```

- Images carry the legend on top and respect the series hidden from it. The SVG is vector in ECharts. Chart.js only draws on canvas, so its SVG contains each panel's image.
- The CSV carries every series: one column per series, or two for bands (lower and upper), with the unit in the header. It uses the language's separators, so Excel opens it with a double click: in Spanish, `;` between columns and a decimal comma.
  - Dates are in local time, like `2026-10-18 06:00`.
  - On download, a UTF-8 BOM is added, so Excel does not mangle accents or `m³/s`.
  - A text starting with `=`, `+`, `-` or `@` is escaped, so Excel does not run it as a formula.
  - `exportData({ separator, decimalSeparator })` changes the separators.

### Accessibility

With no configuration:

- **Generated name and description**. The name gathers the type and the series: "line and bar chart: Caudal, Lluvia". The description gives the X axis range, each series' minimum and maximum (with the instant of the maximum) and the named thresholds. `aria-label` and `description` replace them.
- **Keyboard**. The data area receives focus with Tab:
  - The ← → arrows move through the values, Page Up / Page Down jump 10 at a time and Home / End go to the first and the last.
  - Enter selects that instant (it emits `time-select`, like a click) and Esc removes the cursor.
  - Each step is announced to the screen reader ("18/10/2026, 06:00: Caudal 69.2 m³/s, Lluvia 0.8 mm") and also moves the cursor of the charts in its `sync-group`.
- **Alternative data table**: hidden from view, but accessible to screen readers. With more than 500 rows it is cut (the CSV has them all). Turn it off with `:data-table="false"`.
- **Legend groups** (`legendGroup` on each series): the series of a group go on their own row, with the group's name as a title; those without a group, first. `legendLabel` is the legend text if it should be shorter than `name` (the full name is still announced and shows in the tooltip and the CSV).
- **Column areas** (`columns` on an `area` series): a hyetograph; each value, a separate column covering the interval that ends at its point (`gap`: space between columns; `width`: fixed width). Only the drawing changes: the tooltip, the legend, the table and the CSV keep the real points.
- **Gradient areas** (`gradient` on an `area` series): from opacity `from` next to the line to `to` at the base (0.5 → 0.05 by default), the same in both engines; with `patterns`, the pattern wins.
- **Date-only tooltip** (`tooltip="time"`): useful with `legend-values`, which already shows the values in the legend.
- **Patterns for color blindness** (`patterns`, optional): each fill (bars, areas and bands) gets a different pattern besides its color, and the same pattern appears in the legend and in exported images. Lines are told apart by the legend and by `lineStyle` (`'solid'`, `'dashed'`, `'dotted'` or `'dashdot'`). With very narrow bars (e.g. hourly rain over several days) the pattern barely shows: zoom helps more there.

Contrast is checked in both themes: patterns against their fill (`patterns.spec.ts`), and the toolbar's texts against the surface and the buttons' hover background (`tokens.spec.ts`).

### Linking charts, map and time controls

Time charts integrate with the rest of the library through three pieces:

- **`current-time`**: draws a vertical line at that instant. Clicking the chart emits **`time-select`** (`{ time: Date }`) and `update:current-time`, so it supports `v-model:current-time`.
- **`sync-group`**: charts with the same group name share cursor, tooltip and zoom, even if they use different engines. Good for several separate `GBChart` or `GBHydrographChart` in a panel.
- **`nearestTimeIndex(timeline, time)`** (in the root package): turns a date into the index of the nearest instant. `GBMapTimeControls` works with indexes and charts with dates.

The full pattern: selecting a feature on the map shows its series, and the chart and the time slider move together.

```vue
<script setup lang="ts">
import { computed, ref } from 'vue'
import { nearestTimeIndex } from '@pedrocalasblasco/geoblocks'
import { GBMap, GBMapTimeControls, type FeatureSelectedEvent } from '@pedrocalasblasco/geoblocks/map'
import { GBChart } from '@pedrocalasblasco/geoblocks/charts'

const timeline: Date[] = /* instants of the time layer */ []
const index = ref(0)
const playing = ref(false)
const selected = ref<FeatureSelectedEvent | null>(null)
const currentTime = computed(() => timeline[index.value])

/** Click on the chart: move the slider to the nearest instant. */
const onTimeSelect = ({ time }: { time: Date }) => (index.value = nearestTimeIndex(timeline, time))
</script>

<template>
  <GBMap :layers="layers" @feature-selected="selected = $event">
    <GBMapTimeControls
      :timeline="timeline"
      v-model:current-time-index="index"
      v-model:is-playing="playing"
    />
  </GBMap>

  <template v-if="selected">
    <GBChart
      :series="[{ id: 'q', name: 'Caudal', type: 'line', data: caudalDe(selected) }]"
      :current-time="currentTime"
      sync-group="estacion"
      @time-select="onTimeSelect"
    />
    <GBChart
      :series="[{ id: 'p', name: 'Precipitación', type: 'bar', data: lluviaDe(selected) }]"
      :current-time="currentTime"
      sync-group="estacion"
      @time-select="onTimeSelect"
    />
  </template>
</template>
```

To see it working, open the playground's composer (`#composer`). Turn on the sample GeoJSON layer, place some "Time controls" and click a feature.

## Layout (`@pedrocalasblasco/geoblocks/layout`)

**`GBAppShell`** gives map viewers their structure: the main content (the map) fills everything, with a **corporate bar** at the top, an **icon rail** on the left that opens **each section's panel**, a **detail panel** that slides in from the right and a **bottom panel** that rises below the map. It opens and closes just like the SAIH viewers:

- **Section panel** (desktop): next to the icon rail, 320 px wide, and it **pushes** the map (it does not cover it; `GBMap` readjusts on its own). With `drawer-mode="overlay"` it comes in **over** the map, which neither moves nor changes size (useful if the readjustment gets in the way, e.g. with heavy layers or running animations); the panel has a shadow and the map controls underneath are covered while it is open. Clicking the open section closes it; clicking another closes it and **reopens it with the new one after 280 ms** (`switch-delay`).
- **Detail**: slides in from the right and covers the map **from the edge of the menus**; if the section panel opens or closes, it adjusts without closing. It always has a close button (`detail-close-button`), and for now its content is an empty slot.
  - **Width**: by default it covers everything. With `v-model:detail-width` (px) it sticks to the right and the map shows on its left.
  - **Resizable** (`detail-resizable`): a handle on its left edge changes the width by dragging or with the arrows (Shift, in bigger steps); End takes it to the minimum (`detail-min-width`, 320 px) and double click or Home makes it fill everything again. It works without `v-model:detail-width`; bind it if you want to store the user's width.
  - On mobile it always fills the whole screen.
- **Bottom panel** (`v-model:bottom-open`): rises from the bottom of the main content with the `#bottom` slot, the usual place for an attribute table, a long time series or a profile.
  - By default it **pushes** the map, which gets shorter and readjusts. With `bottom-mode="overlay"` it covers the map instead.
  - **Height**: 40% of the content by default. `v-model:bottom-height` (px) fixes it, and `bottom-resizable` adds a handle on its top edge. You can drag the handle or use the arrows: Home goes back to the default height and End to the minimum (`bottom-min-height`, 120 px). It never goes past `bottom-max-height` (`'70%'` by default, or a number of px).
  - **Collapsed**: only its header shows, like a tab on the edge (`v-model:bottom-collapsed`, or its button). The `#bottom-header` slot replaces the title with your own tabs or actions. Both slots get `collapsed` and `close`.
  - **Width**: with `bottom-span="main"` (default) it stops at the detail if the detail has a fixed width, and the detail keeps its full height. With `bottom-span="full"` it takes the whole width and the detail gets shorter above it.
  - Escape with the focus inside closes it.
  - On mobile it rises like the sections (see below).
- **Mobile** (below `breakpoint`, 960 px, measured on the layout itself and not on the window):
  - the bar goes to the bottom, within thumb reach, respecting the iPhone's safe area;
  - its ☰ button opens the sections above it;
  - each section rises from the bottom, at 60% height, with a handle to expand it to fullscreen;
  - the bottom panel rises in the same place, with its title (or `#bottom-header`) and its close button, but it does not collapse. The last one opened wins: opening a section closes the bottom panel (`update:bottomOpen` with `false`) and opening the bottom panel closes the section (`update:activeSection` with `null`);
  - the detail fills the whole screen;
  - the search opens with a button in the bar.
- **Keyboard**: Escape closes whatever is on top (menu or search, then the detail and finally the panel; on mobile, the one that has risen). Closed panels are inert.

```vue
<GBAppShell
  :sections="secciones"
  v-model:active-section="seccion"
  v-model:detail-open="detalle"
  v-model:bottom-open="tabla"
>
  <template #brand><GBAppBrand :logos="logos" title="Visor" /></template>
  <template #search>
    <GBAppSearch :fetch-suggestions="buscar" @select="abrirFicha" @suggestion-action="centrar" />
  </template>
  <template #actions><GBAppUserMenu :user="usuario" @logout="cerrarSesion" /></template>

  <template #section="{ section, close, mobile }">
    <GBAppPanelHeader :title="section.label" :direction="mobile ? 'down' : 'left'" @close="close" />
    <PanelCapas v-if="section.id === 'capas'" />
    <PanelMapasBase v-else-if="section.id === 'mapasbase'" />
  </template>

  <template #detail><!-- station sheet, charts... --></template>
  <template #bottom><TablaEstaciones /></template>

  <GBMap :layers="capas" @feature-selected="detalle = true" />
</GBAppShell>
```

Each project decides its sections (`AppSection[]`): how many, in what order and whether they go at the top or the bottom of the rail (`position`). Each one can have a counter (`badge`), be hidden (`hidden`) or disabled with its reason (`disabled`, `disabledReason`), and have its own tooltip (`tooltip`). The icon is any [`IconValue`](#icons):

```ts
import { mdiLayers } from '@mdi/js'
import { Map } from 'lucide-vue-next'

const secciones = computed<AppSection[]>(() => [
  { id: 'capas', label: 'Capas', icon: mdiLayers },
  { id: 'avisos', label: 'Avisos', icon: 'mdi:alert', badge: avisosActivos.value },
  {
    id: 'simulaciones',
    label: 'Simulaciones',
    icon: 'tabler:chart-dots',
    disabled: !esAdmin,
    disabledReason: 'Solo para administradores',
  },
  { id: 'mapasbase', label: 'Mapas base', icon: Map, position: 'bottom' },
])
```

A disabled section stays focusable (with `aria-disabled`) and announces the reason, but does not open. The counter is part of its accessible name ("Avisos (3)").

**Binding it to the URL** (as in the SAIH viewers): the section goes in the path and the detail in a parameter. When the section changes, the query is kept, so the detail does not close.

```ts
const route = useRoute()
const router = useRouter()
const seccion = computed({
  get: () => (route.path === '/' ? null : route.path.slice(1)),
  set: (id) => router.push({ path: id ? `/${id}` : '/', query: route.query }),
})
const detalle = computed({
  get: () => Boolean(route.query.station),
  set: (abierto) => {
    if (abierto) return
    const { station: _station, ...query } = route.query
    router.replace({ query })
  },
})
```

### Pieces

`GBAppShell` coordinates pieces that are also public components, each with its own playground entry. How they map to the SAIH viewers' `MainLayout.vue`:

| Piece | In the SAIH viewers | What it does |
| --- | --- | --- |
| `GBAppTopBar` | `TopBar.vue` | The bar's frame, with the `brand`, `search` and `actions` slots |
| `GBAppBrand` | logos in `TopBar.vue` | Logos (`{ src, alt, href?, hideOnMobile? }`), name and subtitle; inside the shell on mobile it shrinks on its own |
| `GBAppSearch` | autocomplete in `TopBar.vue` | `GBSearchInput` shaped as a pill, with tags, actions (e.g. "Centrar en el mapa") and per-suggestion unavailability notices |
| `GBAppUserMenu` | `UserMenu.vue` | Avatar with name and email, dark theme, language, custom options and "Sign out" (it only emits `logout`) |
| `GBAppRail` | `DesktopRail.vue` | The section icon rail |
| `GBAppDrawer` | `SecondaryDrawer.vue` | Section panel that pushes the content |
| `GBAppDetailPanel` | `RightNavigation.vue` | Detail panel from the right, starting at `offset` |
| `GBAppBottomPanel` | — | Bottom panel: pushes or covers the content, collapses to its header and can be resized |
| `GBAppBottomSheet` | `MobileBottomDrawer.vue` | Mobile panel that rises from the bottom, with a handle to expand it |
| `GBAppMobileMenu` | mobile menu in `TopBar.vue` | Sections above the mobile bar |
| `GBAppPanelHeader` | — | Header of a section panel |

`GBAppUserMenu` changes the theme and language of `provideTheme` and `provideLocale`. With `v-model:theme` and `v-model:locale`, the project controls them (e.g. to store them). The bar's pieces know whether the shell is in mobile mode through `useAppShellContext()`.

If a project needs another structure, the same pieces can be assembled by hand: the "Layout assembled piece by piece" example in the playground's `GBAppShell` entry shows how. Usually, though, you use `GBAppShell`, which already coordinates reopening on section change, Escape and mobile.

**Each project's corporate color**: the bar and the icon rail use `--gb-app-chrome` (by default, the SAIH viewers' navy blue `#1d283a`) and the panels, `--gb-app-panel-*`. Each project sets its own:

```css
:root {
  --gb-app-chrome: #00594f; /* the brand color */
}
```

The bar's texts and icons have to keep contrasting with the new color: the `tokens.css` test checks the default values.

## Forms (`@pedrocalasblasco/geoblocks/forms`)

Form primitives with no UI framework, all **controlled** (`v-model`) and accessible: an associated label, help and error in `aria-describedby`, `aria-invalid`, visible focus and full keyboard support. They take their colors from the tokens, so they follow the project's theme and brand.

```vue
<script setup lang="ts">
import { mdiFilter } from '@mdi/js'
import { GBButton, GBInput, GBSelect, GBCheckbox } from '@pedrocalasblasco/geoblocks/forms'
</script>

<template>
  <form @submit.prevent="aplicar">
    <GBSelect v-model="cuenca" label="Cuenca" :options="cuencas" searchable required :error="errores.cuenca" />
    <GBSelect v-model="estaciones" label="Estaciones" :options="porRio" multiple searchable clearable />
    <GBInput v-model="umbral" type="number" label="Umbral" unit="m³/s" :min="0" :step="10" />
    <GBCheckbox v-model="soloAvisos" label="Solo estaciones con aviso activo" />
    <GBButton type="submit" variant="primary" :icon="mdiFilter">Aplicar filtro</GBButton>
  </form>
</template>
```

- **Props shared by the fields**: `label`, `hint`, `error` (a text, or `true` to mark it without a message), `required`, `disabled`, `size` (`sm`/`md`/`lg`: 28, 36 and 44 px, `--gb-control-height-*` tokens), `id` (generated if missing) and `theme`. In `GBInput` and `GBSelect`, `hide-label` hides the label from view and keeps it as the accessible name (e.g. in a toolbar).
- **`GBInput` with `type="number"`** emits `number | null`, accepts a decimal comma or point while typing (it does not depend on the browser's language) and shows the value with the active language's separator. ↑/↓ add or subtract `step` within `min`/`max`.
- **`GBSelect`** follows the WAI-ARIA combobox pattern:
  - single options or groups (`{ label, options }`);
  - `multiple` with chips (`max-chips` sums up the rest as "+N");
  - `searchable`, ignoring case and accents, or with your own `filter`, and the `search` event to ask the server for options;
  - keyboard: ↑/↓, Home/End, Page Up/Page Down, Enter, Escape (it does not close the panel that contains it), Tab and Backspace. Without search, typing jumps to the option that starts with those letters.
- **`GBDatePicker`** is typed in the language's short format (`dd/mm/yyyy` in Spanish, or `dd/mm/yyyy hh:mm` with `with-time`) or picked in a calendar (the WAI-ARIA "date picker dialog" pattern):
  - in the grid: arrows, Home/End, Page Up/Page Down (with Shift, a year), Enter and Escape;
  - `min`/`max` disable the days outside;
  - typed text that is not a date, or falls out of range, is not emitted and is marked as an error.
- **`GBDateRangePicker`** emits `{ start, end }`:
  - predefined periods applied on click (`presets`: `'today'`, `'last24h'`, `'last7d'`, `'last30d'`, `'hydroYear'` or your own `{ id, label, range: (now) => ({ start, end }) }`);
  - or start and end in the calendar, with "Apply";
  - the hydrological year starts on October 1 (`hydrologicalYearStart`);
  - without time, the period runs from 00:00 on the first day to the end of the last.
- **`GBSearchInput`** asks for suggestions from `fetchSuggestions(query, signal)`, the function the project provides:
  - after `debounce` ms and with `minChars` characters, or, with `search-on="submit"`, only on pressing Enter or calling `search()` (services that forbid autocomplete, like the public Nominatim);
  - it aborts the previous request with the `signal`, and a late response never overwrites the new one;
  - it groups by `group`, highlights the query and announces "Searching…" and the number of results;
  - Enter with no active suggestion emits `submit` (a free search, e.g. for addresses);
  - each suggestion can carry `tags` (text and color; the text turns white or dark depending on the background), `actions` (icon buttons that emit `suggestion-action`; Shift + Enter runs the first) and `unavailable` with its reason. For a free design, the `#suggestion` slot;
  - `hide-label` hides the label from view without removing it as the accessible name.

  ```ts
  const buscar: FetchSuggestions = async (q, signal) =>
    (await (await fetch(`/api/buscar?q=${encodeURIComponent(q)}`, { signal })).json()).map((r) => ({
      id: r.codigo, label: r.nombre, description: r.tipo, group: r.grupo, data: r,
    }))
  ```
- **`GBSlider`** is a native `<input type="range">`: `format` gives the value's text, on screen and in `aria-valuetext`; it emits `update:modelValue` while moving and `change` on release.
- **Theme**: without a `theme` prop or `provideTheme`, they force none and inherit the container's (a form in a dark panel looks dark).
- **Custom controls**: `GBFormField` gives any control the same label, help and error, and passes it the `id` and the `aria-describedby` through its slot.

### Layer panels: `GBCollapsible` + `GBTreeList`

For side panels (a `GBAppShell` section, a `GBAppDrawer`) or any hierarchical list with selection. No stores: everything through props and events.

```vue
<GBCollapsible title="Estaciones" :badge="visibles.length">
  <GBTreeList
    v-model="visibles"
    v-model:opacities="opacidades"
    :items="estaciones"
    label="Capas de estaciones"
    @node-action="onAccion"
  />
</GBCollapsible>
```

```ts
const estaciones: TreeNode[] = [
  {
    id: 'saih',
    label: 'Estaciones SAIH',
    children: [
      { id: 'AR', label: 'Aforo en río', swatch: '#2a78d6', badge: 42, opacity: true },
      { id: 'E', label: 'Embalses', icon: mdiWater, opacity: true },
      { id: 'piezo', label: 'Piezómetros', disabled: true, disabledReason: 'Sin datos' },
    ],
  },
  { id: 'eventos', label: 'Eventos pasados', children: [], emptyText: 'No hay eventos guardados' },
]
```

- **`v-model`** holds the ids of the selected **leaves**; each group's state (checked, unchecked or partial) comes from them. `v-model:expanded` and `v-model:opacities` (from 0 to 1) are optional.
- **`selection`**: `'multiple'` (checkboxes; a group's checkbox checks or unchecks its selectable leaves), `'single'` (one leaf at a time; clicking it again clears it, unless `:deselectable="false"`) or `'none'` (list only: `node-click`).
- **Each `TreeNode`** can carry `description`, `icon`, `swatch` (a color sample), `badge`, `disabled` with `disabledReason`, `loading` (an indicator instead of the checkbox), `opacity` (a slider under the selected leaf) and `actions` (buttons that emit `node-action`). The `expand` event lets you load a group's children when it opens.
- **Keyboard** (the WAI-ARIA *tree* pattern): ↑/↓ between rows, → expands or enters, ← collapses or goes up to the group, Home/End, Space selects and Enter expands. Tab moves to the focused row's slider and buttons.
- **The project's logic** (stores, layers exclusive across groups) goes in the `get`/`set` of a `computed` passed as `v-model`. To compute the same outside the component, `leafIds`, `checkState`, `toggleNode`, `findNode` and `isGroup` are exported.
- `GBCollapsible` follows the *disclosure* pattern (a button with `aria-expanded` inside a `headingLevel` heading); closed, the content stays mounted but inert. An `#actions` slot for buttons in the header.

**Icons.** Icon props accept any [`IconValue`](#icons). For logos or multicolor SVG, the components have slots (`#icon`, `#prefix`, `#suffix`).

## Icons

The library depends on no icon library: the project picks its own. Every icon prop (`icon`, `prefixIcon`, `AppSection.icon`, `SelectOption.icon`...) accepts an `IconValue`, which can be:

- **An SVG path** of 24 × 24 (`@mdi/js`). It works with no configuration, and the bundle only carries the icons you import: `:icon="mdiLayers"`.
- **A component** from any library (Lucide, Font Awesome, Heroicons...), which receives `width` and `height`: `:icon="Map"`. If it needs props, pass it as `{ component, props }`.
- **A name** (`icon="mdi:layers"`), which the resolver registered with `provideIcons` at the app's root translates:

```ts
// App.vue
import { Icon } from '@iconify/vue'
import { provideIcons } from '@pedrocalasblasco/geoblocks'

provideIcons((name) => {
  if (name.startsWith('mdi-')) return { class: `mdi ${name}` } // @mdi/font font (as in Vuetify)
  if (name.includes(':')) return { component: Icon, props: { icon: name } } // Iconify: 'mdi:…', 'tabler:…'
})
```

The resolver returns `{ path }`, `{ component, props? }` or `{ class }`. If it does not know a name, `GBIcon` leaves a gap of the same size and warns once in the console. To draw a single icon: `<GBIcon icon="tabler:map" :size="20" label="Map" />` (without `label`, it is decorative).

In the playground, the **GBIcon** entry shows the same bar with `@mdi/js`, Lucide, Iconify and `@mdi/font`, and the `provideIcons` examples for each case.

## Detail (`@pedrocalasblasco/geoblocks/detail`)

Pieces for a station's sheet. The cards **do not read any project's API**: they receive the series and thresholds already prepared, and each project writes a small adapter from its API to these types.

```ts
import type { AlertThresholds, MeasureSeries } from '@pedrocalasblasco/geoblocks/detail'

const observado: MeasureSeries = {
  id: 'observado',
  label: 'Observado',
  unit: 'm³/s',
  data: api.historico.results.map((r) => [new Date(r.date), Number(r.value)]),
}
const umbrales: AlertThresholds = { amarillo: 90, naranja: 130, rojo: 180 }
```

```vue
<GBDetailHeader :title="estacion.codigo" :subtitle="estacion.nombre" :tags="etiquetas" @close="cerrar" />
<GBAlertStatus :series="[observado]" :thresholds="umbrales" />
<GBAlertStatus :series="[harmonie, eps]" :thresholds="umbrales" mode="max" />
<GBObservedSummary :series="[entrada, salida, volumen]" :thresholds="umbrales" v-model:active="vista" />
<GBThresholdSummary :series="[harmonie, eps]" :thresholds="umbrales" mode="forecast" />
<GBThresholdLegend :thresholds="umbrales" unit="m³/s" v-model:selected="umbral" />
<GBValueMatrix :series="[observado, harmonie, eps]" :thresholds="umbrales" v-model:aggregate="agregado" />
```

- **Levels**: a value is at the highest level whose threshold it reaches, threshold included (`alertLevelOf`). With several series, the most severe wins. A series can carry its own thresholds (e.g. a reservoir's volume), which override the component's.
- **Pure functions** the cards also use:
  - `summarizeSeries`: latest value, maximum and minimum;
  - `exceedanceSegments`: consecutive stretches at the same level;
  - `aggregateByInterval`: minimum, mean and maximum per interval (if the interval divides the day, from local 00:00).
- **Alert colors** from the `--gb-alert-*` tokens, always with text: the level never depends on color alone.
- **Matrix**:
  - each cell announces its level to screen readers;
  - below, a legend with the thresholds;
  - the table area takes focus so it can be scrolled with the keyboard.
- **Link with the hydrograph**: `GBThresholdLegend` emits the highlighted threshold; the project passes it to `GBHydrographChart` (in the playground, the "Example station detail").

## Tables (`@pedrocalasblasco/geoblocks/table`)

`GBTable` is a data table on a native `<table>`, with no dependencies. Each column says **what** its data is, not how it is painted, and the table formats it with the active language.

```ts
import { GBTable, useTableState, type TableColumn } from '@pedrocalasblasco/geoblocks/table'

const columns: TableColumn<Estacion>[] = [
  { id: 'nombre', label: 'Estación', field: 'nombre', sortable: true },
  { id: 'caudal', label: 'Caudal', field: 'caudal', format: { unit: 'm³/s' }, sortable: true },
  { id: 'fecha', label: 'Actualizado', value: (e) => e.lectura.fecha, format: 'datetime' },
]

// In the client, useTableState sorts the rows.
const { rows, sort } = useTableState(() => estaciones.value, { columns })
```

```vue
<GBTable
  :columns="columns"
  :rows="rows"
  row-key="id"
  caption="Estaciones de aforo"
  v-model:sort="sort"
  v-model:selection="seleccion"
  selection-mode="multiple"
  clickable-rows
  @row-clicked="abrirFicha"
  @row-hovered="resaltarEnMapa"
/>
```

- **Controlled**: it paints the rows as they arrive and emits what the user asks for (`update:sort`, `update:selection`, `row-clicked`, `row-hovered`, `row-action`). In the client, `useTableState` sorts them. With data on a server, handle `update:sort` and pass the rows the server returns.
- **Typed rows**: `GBTable` is generic. `field` and `row-key` only accept properties of the row, and `row-clicked` gives the row with its type.
- **Columns**:
  - The data comes from `field` (a property of the row) or `value(row)`.
  - `format` is `'number'`, `'date'`, `'datetime'`, `{ unit, decimals? }`, `{ decimals }` or `{ date }` (a preset, Intl options or a date-fns pattern). Without it, numbers and dates are detected.
  - Numbers align to the end, and missing values show "—".
  - `width` and `align` are optional.
  - The `#cell-<id>` slot paints a cell of your own; it gets `row`, `column`, `value` and `formatted`.
- **Sorting**: a sortable header goes ascending, descending and unsorted, with `aria-sort` and an announcement for screen readers. `sortRows`, which `useTableState` uses, compares:
  - numbers as numbers;
  - dates by their time;
  - text with the language (`Intl.Collator`): "Ávila" next to "Avilés", and "Estación 9" before "Estación 10".

  Empty values always go last.
- **Selection** (`v-model:selection`, with the keys from `row-key`):
  - `selection-mode="single"` selects the row on click.
  - `"multiple"` adds a checkbox per row and one in the header for all the visible rows. Selected rows that are not in view stay selected.
- **Keyboard**: with selection, `clickable-rows` or an actions column, the table becomes a `role="grid"` with a single tab stop.
  - The arrows move between cells. In an actions cell, left and right go through its buttons first.
  - Home and End go to the edges of the row, or of the table with Ctrl.
  - Page Up and Page Down jump 10 rows.
  - Enter clicks the row, and Space selects it.
- **States**:
  - `loading`: with no rows, the `#loading` slot shows. With rows, they stay and the table is announced as busy.
  - `error`: the message replaces the rows (`#error` slot).
  - Empty: `empty-text` or the `#empty` slot.
- **Many rows**: with `virtual`, the table only paints the visible rows plus a margin, and puts spacers of the same height in place of the rest, so the scrollbar is the same.
  - It needs a limited height (`max-height` or a container with a height), and rows of a fixed height: a cell slot must not make its row grow.
  - The table tells screen readers the total (`aria-rowcount`) and the position of each row (`aria-rowindex`). The keyboard reaches every row: Page Down or Ctrl+End scroll to the row before focusing it.
  - The header checkbox selects every row, painted or not. The browser's Ctrl+F only finds the painted rows.

  Tested with **10,000 rows** and `useTableState` (`npm run perf:table`; `?virtual=0` measures without virtualizing):

  | 10,000 rows             | `virtual` | Without |
  | ----------------------- | --------: | ------: |
  | Mount and first draw    |   0.15 s  |   5.5 s |
  | Sort by a number column |    85 ms  |   3.4 s |
  | Search                  |   120 ms  |   2.1 s |
  | Memory                  |    21 MB  |  262 MB |
- **Narrow spaces**: the table is as wide as its content needs, and at least as wide as its container. If it does not fit, it scrolls horizontally instead of squeezing the cells onto several lines.
  - **Pinned columns**: the first column stays in view while scrolling. `pinned: 'start'` or `'end'` pins other columns, and `pinned: false` on the first one unpins it. The pinned edge only shows a border when something passes beneath it.
  - **Resizing**: with `resizable` (or `resizable` on a column), drag the edge of a header to change its width. With the focus on it, ←/→ move 16 px (64 px with Shift) and Home goes to the minimum (`minWidth`, 64 px by default). A double click goes back to the automatic width. The widths are a `v-model:column-widths` (px by column `id`), and `useTableState` keeps them in `columnWidths`. A cell narrower than its text cuts it with "…".
  - **Cards**: with `cards-below` (px), when the **container** is narrower than that, each row becomes a card. The first column is the title, and the rest are label–value pairs in the order of each column's `priority` (lowest first; the ones without it go after, in their order). A select replaces the sortable headers, and multiple selection keeps a "select all" checkbox. The table follows its own width with a `ResizeObserver`, so it works in a side panel as well as on a phone. Cards are not virtualized: paginate if there are many rows.

  ```vue
  <GBTable
    :columns="columns"
    :rows="rows"
    row-key="id"
    resizable
    v-model:column-widths="anchos"
    :cards-below="520"
  />
  ```
- **Rich cells**: `cell` says how a column is painted. The value still comes from `field` or `value`, and its text from `format`.

  ```ts
  { id: 'rio', label: 'Río', field: 'rio', cell: 'badge' },
  { id: 'aviso', label: 'Aviso', field: 'nivel', cell: 'alert', sortable: true },
  { id: 'caudal', label: 'Caudal', field: 'caudal', format: { unit: 'm³/s' }, cell: 'bar' },
  { id: 'serie', label: 'Últimas 24 h', field: 'serie', format: { unit: 'm³/s' }, cell: 'sparkline' },
  { id: 'ficha', label: 'Ficha', field: 'nombre', cell: { type: 'link', href: (e) => e.url } },
  {
    id: 'acciones',
    label: 'Acciones',
    cell: {
      type: 'actions',
      actions: [
        { id: 'centrar', label: 'Centrar en el mapa', icon: mdiCrosshairsGps },
        { id: 'borrar', label: 'Borrar', icon: mdiDelete, disabled: (e) => e.bloqueada },
      ],
    },
  },
  ```

  - `'badge'`: the formatted value in a neutral pill.
  - `'alert'`: the value is an alert level (`'normal'`, `'amarillo'`, `'naranja'`, `'rojo'`), shown by name in the pill of its colour (`GBStatusBadge`, now also exported from the root). It sorts by severity. `{ type: 'alert', level: (row) => ... }` puts the formatted value in the pill of the row's level instead (e.g. the discharge, in the colour of its alert).
  - `'bar'`: the value next to a bar in the sequential data colour (`--gb-data-seq-*`). The scale goes from 0 (or the column minimum, if it is negative) to the column maximum over all the rows; `{ type: 'bar', min, max }` fixes it.
  - `'sparkline'`: the value is a series (`(number | null)[]`) shown as a `GBSparkline`. `{ type: 'sparkline', scale: 'column' }` gives every row the same scale; `min`, `max`, `color` and `area` too. Sparkline columns are left out of the search and the CSV.
  - `'link'`: the value is a URL. `{ type: 'link', href, external }` links the formatted value to `href(row)`; `external` opens a new tab and says so to screen readers. Only relative, `http(s)`, `mailto` and `tel` addresses are linked. Clicking a link does not click the row.
  - `{ type: 'actions', actions }`: a button per action that acts on the row. With `icon`, an icon-only button whose `label` is its accessible name and tooltip; without it, a button with the text. `disabled(row)` disables an action and `hidden(row)` leaves it out for that row. Clicking one emits `row-action` with the action `id` and the row, without clicking or selecting the row. The column has no value: it is left out of the search and the CSV. In the cards, the actions go at the foot.
  - Rich cells show in the cards too. The `#cell-<id>` slot still wins over `cell`. The cell types (`TableCell`, `TableBarCell`, `TableActionsCell`, `TableRowAction`...) are exported for typing your columns.
- **Look**: the header stays fixed when the table scrolls (`max-height`). There is also `density="compact"`, and `theme`, inherited from `provideTheme`.

### Toolbar, filters and pagination

`GBTableToolbar` and `GBTablePagination` go above and below the table. They are controlled too, and `useTableState` keeps all the state in the client:

```ts
import { downloadCsv } from '@pedrocalasblasco/geoblocks'
import { useTableState } from '@pedrocalasblasco/geoblocks/table'

const columns: TableColumn<Estacion>[] = [
  { id: 'nombre', label: 'Estación', field: 'nombre', sortable: true },
  { id: 'rio', label: 'Río', field: 'rio', filter: 'select' },
  { id: 'caudal', label: 'Caudal', field: 'caudal', format: { unit: 'm³/s' }, sortable: true },
]

const table = useTableState(() => estaciones.value, { columns, pageSize: 50 })
const { rows, total, sort, search, filters, filterOptions, hiddenColumns, visibleColumns, page, pageSize } = table
```

```vue
<GBTableToolbar
  v-model:search="search"
  v-model:filters="filters"
  v-model:hidden-columns="hiddenColumns"
  :columns="columns"
  :filter-options="filterOptions"
  :total="total"
  exportable
  @export="downloadCsv(table.toCsv(), 'estaciones')"
/>
<GBTable :columns="visibleColumns" :rows="rows" row-key="id" v-model:sort="sort" />
<GBTablePagination v-model:page="page" v-model:page-size="pageSize" :total="total" />
```

- **Search**: it looks in the text the cell shows (the formatted value) of the visible columns, ignoring case and accents ("avila" finds "Ávila"). Every word has to appear. `searchable: false` leaves a column out.
- **Filters**: a column with `filter: 'select'` gets a multiple select with its distinct values and how many rows have each one. The counts take the search and the other filters into account. `filters` is a `Record<columnId, string[]>`.
- **Toolbar**: it also has the row count (announced when it changes), "Clear filters", a menu to show or hide columns (the last visible one cannot be hidden) and, with `exportable`, an export button that emits `export`. The `#actions` slot adds your own buttons.
- **Pagination**: the visible range ("1–50 of 12,500", announced), first, previous, next and last page, and a rows-per-page select (`page-sizes`, `[25, 50, 100]` by default). `useTableState` goes back to page 1 when the search, filters, sort or page size change, and keeps the page within range when the rows shrink. Without `pageSize`, it does not paginate.
- **Hidden columns** are left out of the search, the filters and the CSV. Sorting by a hidden column keeps working.
- **CSV**: `tableToCsv(rows, columns, { locale })` and `toCsv()` in `useTableState` write the raw data so a spreadsheet understands it: numbers without thousands separators, dates as `yyyy-mm-dd hh:mm` and the unit in the header ("Caudal (m³/s)"). In Spanish, `;` between columns and a decimal comma. Text that starts like a formula (`=`, `+`, `-`, `@`) is prefixed with `'`. `downloadCsv(csv, name)` (root) downloads it with a BOM so Excel keeps accents. Charts use the same helpers.
- **With a server**: do not use `useTableState`. Handle `update:search`, `update:filters`, `update:sort` and `update:page`, and pass the page of rows, `total` and `filter-options` the server returns.
- The pure functions `filterRows`, `filterOptions`, `paginate`, `pageRange` and `tableToCsv` are exported from `/table`.

## Structure

```
src/
├── index.ts          # Root entry: re-exports core
├── core/             # Theme, tokens (styles/tokens.css) and shared utilities. Depends on no domain
├── map/              # /map entry: components/, composables/, layers/, legend/, types/, utils/
├── charts/  layout/  forms/  detail/  table/   # /charts, /layout, /forms, /detail and /table entries, with the same internal shape
└── playground/       # Interactive app: component gallery + widget composer over a map
    ├── registry.ts              # Single component registry (gallery + composer)
    └── utils/widgetRegistry.ts  # The composer's list, derived from registry.ts
scripts/check-entries.mjs        # Guardrail: each entry only reaches its allowed domains and packages
```

Each domain can only import from the domains that `DOMAIN_DEPENDENCIES` in [eslint.config.js](eslint.config.js) allows it (e.g. `core` from none, `map` from `core` and `forms`). ESLint checks it in the source code and `npm run check:entries`, in the build.

## Theme system

Every component is styled with CSS variables (`--gb-*`) defined in [`src/core/styles/tokens.css`](src/core/styles/tokens.css), with inline fallback values in each component, so they work even if you don't import the CSS. The playground's [**Design tokens**](https://pedrocalasblasco.github.io/geoblocks/#tokens) page explains step by step how to use them, has an editor that generates your `theme.css`, and shows them all in both themes, with their contrast.

| Group | Tokens |
| --- | --- |
| Interface | `--gb-color-{primary,surface,surface-muted,text,text-muted,border,danger}` |
| Typography | `--gb-font-family`, `--gb-font-family-mono`, `--gb-font-size-{xs…3xl}`, `--gb-font-weight-*`, `--gb-line-height-*` |
| Spacing and shape | `--gb-space-{1…16}` (multiples of `--gb-spacing-unit`), `--gb-radius-{sm,md,lg,full}`, `--gb-shadow-{sm,md,lg}` |
| Layers | `--gb-z-{base,map-control,dropdown,sticky,drawer,modal,toast,tooltip}` |
| Map overlays | `--gb-overlay-{bg,text,text-muted,surface-muted,border}`: panels of the `GBMap*` widgets |
| Data | `--gb-data-cat-{1…8}` (series), `--gb-data-seq-{100…700}` (magnitude), `--gb-data-div-*` (polarity), `--gb-data-grid`, `--gb-data-axis` |
| Warnings | `--gb-alert-{normal,amarillo,naranja,rojo}` and their `-text` / `-strong` variants |

Every color meets WCAG AA against the surface in light and dark mode (text ≥ 4.5:1, marks ≥ 3:1), and the categorical palette is validated for color blindness. A test checks it.

To customize, override the variables in your own CSS, imported after the library's:

```ts
// main.ts
import '@pedrocalasblasco/geoblocks/style.css'
import './theme.css'
```

```css
/* theme.css */
:root {
  --gb-color-primary: light-dark(#15803d, #4ade80); /* light theme, dark theme */
  --gb-radius: 4px;
}
```

To switch between light and dark, call `provideTheme` once at the root of your app. Every widget inherits it:

```ts
import { provideTheme } from '@pedrocalasblasco/geoblocks'

const { setMode, resolvedMode } = provideTheme('auto') // 'light' | 'dark' | 'auto' (follows the system)
```

If you use the tokens in your own styles, also put the theme class on the root, so they change too:

```vue
<div :class="resolvedMode === 'dark' ? 'gb-dark' : 'gb-light'">...</div>
```

Libraries that don't understand `var(--x)` (chart engines, canvas) get the resolved values with `readTokens()`, or with `useTokens()` so they update when the theme changes:

```ts
import { useTokens } from '@pedrocalasblasco/geoblocks'

const container = ref<HTMLElement | null>(null)
const { tokens } = useTokens(container)
watch(tokens, (t) => t && chart.setOption({ color: t.data.categorical }))
```

Each widget also accepts a `theme` prop (`'dark' | 'light'`) that takes priority over the global theme. With no `provideTheme` and no prop, `'dark'` is used. Those that support it also accept `accentColor`, to tint the widget with a one-off color (e.g. the result of your own color scale). The buttons of `GBMapLocateButton`, `GBMapGoToCoordinates`, `GBMapReverseGeocode`, `GBMapAddressSearch`, `GBMapMeasure`, `GBMapZoomControls`, `GBMapCoordinates`, `GBMapFullscreenButton`, `GBMapFeatureInfo`, `GBMapSwipe`, `GBMapElevationProfile`, `GBMapExport` and `GBMapMinimap` also accept `iconColor`, the color of their icon at rest (any CSS color, `var()` included). When active or holding a marker, the icon takes `accentColor` so the state shows.

## Language and formats

Component texts (including screen reader labels) and the formatting of numbers, dates and units follow the language of `provideLocale`. Spanish is the default; British English and US English are included too:

```ts
import { provideLocale } from '@pedrocalasblasco/geoblocks'

const { setLocale } = provideLocale('es') // 'es' | 'en' | 'en-US'
```

`en` is British English (`en-GB`: "centre", day before month and 24-hour clock); `en-US` uses the same texts with American spelling ("center"), month before day (`10/18/2026`), a 12-hour clock and weeks starting on Sunday. Both always translate the hydrological terms the same way (caudal → *discharge*, aforo → *gauging station*, aviso → *warning*...). The full glossary is at the top of the English texts, in `src/core/i18n/messages.ts`.

For another language (Catalan, Basque, Galician...), define it when you provide it. Keys you don't translate are shown in Spanish:

```ts
import { ca } from 'date-fns/locale'

provideLocale('ca', {
  locales: { ca: { intl: 'ca-ES', dateFns: ca, messages: { 'legend.title': 'Llegenda' } } },
})
```

Texts that depend on a number have one form per `Intl.PluralRules` plural category (`one`, `few`, `other`...; `other` always), and the one for the active language is picked with the `count` parameter, which is also formatted ("12,500 results"). A fixed text still works, and a category with no form uses `other`:

```ts
messages: {
  'search.results': { one: '{count} resultat', other: '{count} resultats' },
}

t('search.results', { count: 1 }) // "1 resultat"
```

To use the library's texts outside a component, `createTranslator(messages, intl)` returns the same `t` without Vue (Spanish by default).

Console warnings for the developer (missing engine CSS, an unresolved icon...) are shown only once, prefixed with `[GeoBlocks]` so you can filter them, and in the language of the last `provideLocale`. Errors thrown by style validation are, for now, still in Spanish.

The same formatters are available for your own code, bound to the active language with `useLocale()` or as pure functions. The pure functions format in Spanish unless you pass `{ locale }` (e.g. `formatNumber(12345.6, { locale: 'en-GB' })` → `"12,345.6"`):

```ts
import {
  formatUnit,
  formatLength,
  formatArea,
  formatDate,
  formatDuration,
  formatNumber,
} from '@pedrocalasblasco/geoblocks'

formatUnit(12.4, 'm³/s') // "12,4 m³/s"  (also 'mm', 'hm³', 'm', 'km', 'm²', 'ha', 'km²', '%', '°C')
formatLength(12_345) // "12,3 km"  (m or km depending on size)
formatArea(25_000) // "2,5 ha"  (m², ha or km² depending on size)
formatLength(20_000, { units: 'imperial' }) // "12,4 mi"  (ft or mi; formatArea: ft², ac or mi²)
formatDate(fecha, 'datetime') // "18/10/2026, 06:00"  (presets, Intl options or { pattern })
formatDuration(5_400_000) // "1 h 30 min"
formatNumber(12345.6) // "12.345,6"
```

## Scripts

| Script                     | Description                                                                                                   |
| -------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `npm run dev`              | Interactive playground in development mode (imports the source code).                                         |
| `npm run build`            | Type-check + library build (ESM + `.d.ts`, one entry per domain) into `dist/`. Runs with 4 GB of memory for Node: bundling the `.d.ts` of the six entries doesn't fit in the default ~2 GB. |
| `npm run check:entries`    | After the build: checks that each entry only reaches its allowed domains and packages, and prints its size. |
| `npm run check:types`      | After the build: checks that the published `.d.ts` compile in a strict project without `skipLibCheck`. |
| `npm run build:playground` | Static build of the playground into `dist-playground/`, with relative paths (it can be served from any subpath). |
| `npm run lint`             | ESLint over the whole project.                                                                                |
| `npm run lint:fix`         | ESLint with auto-fix.                                                                                         |
| `npm run format`           | Formats with Prettier.                                                                                        |
| `npm run type-check`       | Type checking with `vue-tsc` (no emit), of the app (`tsconfig.app.json`) and of the configs (`tsconfig.node.json`). |
| `npm run test`             | Tests (Vitest + @vue/test-utils + jsdom), co-located as `*.spec.ts`.                                          |
| `npm run test:watch`       | Tests in watch mode.                                                                                          |
| `npm run test:coverage`    | Tests with a coverage report in `coverage/`. Fails if `src/charts` drops below 80 %.                          |
| `npm run perf:charts`      | Chart performance test in the browser.                                                                        |
| `npm run perf:table`       | Table performance test in the browser (10,000 rows).                                                          |

## Playground

It is published at **https://pedrocalasblasco.github.io/geoblocks/**: [`.github/workflows/pages.yml`](.github/workflows/pages.yml) deploys it on every change to `main`, so it shows what is published on npm. Locally, `npm run dev` starts an app at `http://localhost:5173` with five views, switchable from the top bar: the gallery, the composer, the basics, the design tokens and the style testbed.

**Component gallery** (default mode): every component and layer type, grouped by domain (Map, Map controls, Layers, Charts, Tables, Detail and Layout), each with:

- **Component picker** grouped by category (sidebar).
- **Live props editor**: change values and see the widget update instantly.
- **Inline documentation**: props table (type/default) and emitted events.
- **Event log**: watch the events the widget emits in real time.
- **Copyable code**: a Vue template snippet generated from the editor's current state.
- **Preview suited to the component type**: map widgets on their stage; the rest on a neutral resizable canvas (Mobile 375 px, Tablet 768 px, Desktop 1280 px or dragging the corner) that shows the real width, to test responsive behavior.
- **Global theme** (light/dark/auto) **and language** (ES/EN) **picker** in the top bar, applied to every view.

**Map composer** (`WidgetPlayground.vue`):

- **Left panel**: pick the map engine (Leaflet/MapLibre, via `GBMap`) and add instances of any `GBMap*` widget registered with `composer` in a corner or centered edge (`top-left`/`top-center`/`top-right`/`bottom-left`/`bottom-center`/`bottom-right`).
- **Center** (`MapCanvas.vue`): the map with every placed widget, each selectable with a click.
- **Right panel** (`WidgetPanel.vue`): list of placed widgets (select/remove), live props editor for the selected one, generated code and emitted events monitor.
- Meant for testing real compositions, e.g. `GBMapTimeControls` + `GBMapDayIntervalControls` together on the same map.

**Basics** (`#basics/<component>`): the components of the `forms` domain (buttons, fields, dates...), with the same page as those in the gallery.

**Styles** (`StylesPage.vue`, `#styles/<preset>`): a `LayerStyle` testbed over synthetic data (stations, rivers and sub-basins).

- **Catalog** (`utils/stylePresets.ts`): one preset per piece of the language (fixed values, `match`, rules, `interpolate`, `steps`, zoom, compound filters, markers and icons, labels, thematic helpers), grouped by type, each with an SVG thumbnail (`StyleThumbnail.vue`) drawn with the style itself, which follows the theme.
- **Live JSON editor** for the style, with a choice of engine (Leaflet, MapLibre or **Compare**: both side by side, with the view in sync), data, basemap and layer opacity.
- **Performance**: the "10,000 points", "10,000 markers" and "10,000 labels" presets use a deterministic dataset; under each map you see how long the engine takes to load the layer.
- **Selection**: clicking a feature shows its selected state and its properties.
- **Code**: the resulting `LayerConfig`, ready to copy. The theme and language are those of the top bar.

### `GBMap` and map dependencies

`GBMap` instantiates Leaflet or MapLibre GL JS and shows, by default, an **OpenStreetMap** basemap (raster tiles) in either engine — in MapLibre a minimal `style` is built with a `raster` source pointing to `tileLayer`, since OSM doesn't publish a vector style of its own.

Neither library is a required dependency of the package: they are [optional engines](#optional-engines), loaded with a dynamic `import()` only when `<GBMap>` is used, and excluded (`external`) from the library bundle — so a project that doesn't use `GBMap` pulls in neither. To use it, install the one you need:

```bash
npm install leaflet      # if you use mapLibrary="leaflet"
npm install maplibre-gl  # if you use mapLibrary="maplibre"
```

And in the app, the engine's CSS (`import 'leaflet/dist/leaflet.css'` or `import 'maplibre-gl/dist/maplibre-gl.css'`).

If the chosen library isn't installed, `GBMap` shows a readable error message in its place instead of failing silently.

### The MapLibre worker

MapLibre processes layers in a Web Worker that it looks for next to its own file. When a bundler bundles MapLibre, that file is no longer there, so **the project's bundler prepares the worker** and `GBMap` receives its URL. Give it once in the `setup` of the root component (`App.vue`): `provideMaplibreWorker` uses Vue's `provide`, which only works inside a component, so from `main.ts` it would never reach any `GBMap`.

```ts
// App.vue, in <script setup> (Vite): `?worker&url` bundles the worker with its imports
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import { provideMaplibreWorker } from '@pedrocalasblasco/geoblocks/map'

provideMaplibreWorker(workerUrl) // or, per map, the maplibre-worker-url prop
```

With another bundler, pass the URL it gives for `maplibre-gl/dist/maplibre-gl-worker.mjs` bundled as a module worker, with its imports. Without a URL, `GBMap` warns once in the console and lets MapLibre look for its own, which only works if MapLibre is served unbundled. Leaflet needs nothing.

The library imports neither the worker nor the engines' CSS: inside a dependency, importing a worker breaks Vite's pre-bundling (`optimizeDeps`) in every project, and so does importing the `.css` of an engine that isn't installed. That way, whoever uses a single engine installs only that one.

## Versioning and publishing

### Versioning (Changesets)

This repo uses [Changesets](https://github.com/changesets/changesets) for semantic versioning and automatic `CHANGELOG.md` generation.

Every change that affects the package comes with its changeset (`npx changeset`), describing the impact. Publishing is done by [`.github/workflows/release.yml`](.github/workflows/release.yml), never by hand:

1. When changes with pending changesets reach `main`, the workflow opens (or updates) the **"chore: release"** PR, which bumps the version, writes `CHANGELOG.md` and deletes the changesets.
2. When that PR is merged, it builds again, runs `check:entries` and `check:types`, **stages the version on npm** (`npm stage publish`, with verifiable [provenance](https://docs.npmjs.com/generating-provenance-statements)) and creates the `v<version>` tag and the GitHub release ([`scripts/publish-staged.mjs`](scripts/publish-staged.mjs)).
3. A maintainer **approves it on npmjs.com with their 2FA** (or with `npm stage approve <id>`), and then it is published.

npm accepts the workflow's publishes through [trusted publishing](https://docs.npmjs.com/trusted-publishers) (OIDC): no token is stored in the repo, and the Trusted Publisher only allows *staged publish*, so nothing is published without a maintainer's 2FA.

- **patch**: a fix that doesn't change the public API.
- **minor**: a new prop/event/widget, compatible with what exists.
- **major**: an incompatible change (renaming/removing an existing prop or event).

### CI

Every push/PR to `main`/`develop` runs [`.github/workflows/ci.yml`](.github/workflows/ci.yml): `lint` → `type-check` → `test:coverage` → `build` → `check:entries` → `check:types` → `build:playground`. You can require that workflow to pass before merging from the repo's Settings → Branches. The version PR is opened by GitHub Actions and doesn't trigger this workflow (GitHub doesn't chain workflows with `GITHUB_TOKEN`), but it only changes the version and the CHANGELOG.

## Conventions for new widgets

- `GBMap*` prefix for components that depend on the map (placed on it or needing its state) and `GB*` for the rest (charts, tables, layout...).
- Each component lives in its domain (`src/<domain>/components/`), with its props typed in an interface in `src/<domain>/types/` (e.g. `TimelineProps`), reused by `defineProps<T>()` in the `.vue` itself.
- Events declared with `defineEmits<T>()` (type exported next to the props) and documented with JSDoc.
- JSDoc on the props interface and in the `<script setup>` block explaining the widget's purpose and, where it applies, an `@example`.
- `scoped` and **self-contained** styles (no shared base components): icons through `GBIcon`, buttons as a native `<button>` styled with `var(--gb-*, <fallback>)` to inherit the theme without depending on `tokens.css` being imported.
- No heavy external dependencies. Map and chart engines are optional `peerDependencies` (see [Optional engines](#optional-engines)) loaded with a dynamic `import()` — never as a required dependency of the bundle (see `vite.config.ts` → `rollupOptions.external`).
- Accessibility: correct roles/aria, keyboard support and visible focus.
- Controlled and agnostic of any store: it receives already resolved data through props and emits `update:*`/`*-changed` events, never reads a store directly.
- Theme: optional `theme` prop resolved with `useResolvedTheme(() => props.theme)`, to inherit `provideTheme` when it isn't passed.
- Texts through `t()` with the key in `es` and `en`, and numbers, dates and units through the `useLocale()` formatters.
- Add the component to its domain's `index.ts` and register it in `src/playground/registry.ts`. If it can be placed on the map, also add `composer` to its entry so it shows up in the composer (`utils/widgetRegistry.ts` is derived from there).

## License

[MIT](LICENSE) © 2026 Pedro Calas. You may use, copy, modify and distribute GeoBlocks, commercial projects included, as long as you keep the copyright notice and the license text. It is provided as is, without warranty.

The optional engines have their own licenses: Leaflet (BSD-2-Clause), MapLibre GL JS (BSD-3-Clause), ECharts (Apache-2.0) and Chart.js (MIT).
