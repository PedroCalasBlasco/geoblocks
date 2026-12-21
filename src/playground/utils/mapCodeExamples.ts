import type { CodeExample } from '../registry'

/**
 * Ejemplos de uso completos de `GBMap` para la galería: el snippet generado
 * a partir de las props no enseña cómo pasar capas ni cómo colocar widgets.
 */
export const mapCodeExamples: CodeExample[] = [
  {
    title: { es: 'GBMap con capas', en: 'GBMap with layers' },
    description: {
      es: 'Las capas van en la prop `layers`: un array de `LayerConfig` ({ id, name, type, visible, options }). Las de GeoJSON, WFS y MVT son vectoriales (sus features emiten feature-selected); WMS, teselas, WMTS y COG son imágenes. Para GeoServer, `geoServerLayer()` arma la URL y el nombre de la capa. El detalle de cada tipo está en la categoría "Capas".',
      en: 'Layers go in the `layers` prop: an array of `LayerConfig` ({ id, name, type, visible, options }). GeoJSON, WFS and MVT are vector layers (their features emit feature-selected); WMS, tiles, WMTS and COG are images. For GeoServer, `geoServerLayer()` builds the URL and the layer name. Each type is detailed in the "Layers" category.',
    },
    code: `<script setup lang="ts">
import { ref } from 'vue'
import {
  GBMap,
  geoServerLayer,
  type FeatureSelectedEvent,
  type LayerConfig,
} from '@pedrocalasblasco/geoblocks/map'
import '@pedrocalasblasco/geoblocks/style.css'

const center = ref<[number, number]>([40.4168, -3.7038])
const zoom = ref(7)

const layers = ref<LayerConfig[]>([
  // GeoJSON: los datos en línea o la URL de un .geojson.
  {
    id: 'estaciones',
    name: 'Estaciones SAIH',
    type: 'geojson',
    visible: true,
    options: { data: '/datos/estaciones.geojson' },
  },
  // WMS de cualquier servidor OGC (aquí, la ortofoto del IGN).
  {
    id: 'ortofoto',
    name: 'Ortofoto PNOA',
    type: 'wms',
    visible: true,
    opacity: 0.7,
    zIndex: 1,
    options: {
      url: 'https://www.ign.es/wms-inspire/pnoa-ma',
      layers: 'OI.OrthoimageCoverage',
      transparent: true,
    },
  },
  // GeoServer: el helper arma la URL de /wms (o /wfs) y "workspace:capa".
  geoServerLayer({
    id: 'cuencas',
    name: 'Cuencas',
    visible: true,
    zIndex: 2,
    options: {
      url: 'https://mi-servidor/geoserver',
      workspace: 'saih',
      layer: 'cuencas',
      mode: 'wms',
    },
  }),
])

function onFeatureSelected(event: FeatureSelectedEvent) {
  console.log(event.layerId, event.properties)
}

// Mostrar u ocultar una capa: se cambia su \`visible\` (el array es reactivo).
function toggle(id: string) {
  const layer = layers.value.find((l) => l.id === id)
  if (layer) layer.visible = !layer.visible
}
</script>

<template>
  <button type="button" @click="toggle('ortofoto')">Mostrar u ocultar la ortofoto</button>
  <!-- GBMap ocupa el alto de su contenedor: dale uno. -->
  <GBMap
    v-model:center="center"
    v-model:zoom="zoom"
    :layers="layers"
    style="height: 500px"
    @feature-selected="onFeatureSelected"
  />
</template>`,
  },
  {
    title: { es: 'GBMap con widgets', en: 'GBMap with widgets' },
    description: {
      es: 'Los widgets GBMap* van en el slot por defecto de GBMap y se colocan sobre él con `position` (y `offset`). Son controlados: cada uno recibe su estado por props y lo devuelve con v-model, así que se enlazan entre sí a través del componente padre (p. ej. la escala usa el mismo center/zoom que el mapa).',
      en: "GBMap* widgets go in GBMap's default slot and are placed over it with `position` (and `offset`). They are controlled: each one receives its state through props and returns it with v-model, so they are linked to each other through the parent component (e.g. the scale uses the same center/zoom as the map).",
    },
    code: `<script setup lang="ts">
import { ref } from 'vue'
import {
  GBMap,
  GBMapBasemapsSelector,
  GBMapLegend,
  GBMapScale,
  GBMapTimeControls,
  type BasemapOption,
  type LayerConfig,
} from '@pedrocalasblasco/geoblocks/map'
import '@pedrocalasblasco/geoblocks/style.css'

const center = ref<[number, number]>([40.4168, -3.7038])
const zoom = ref(6)

const basemaps: BasemapOption[] = [
  {
    id: 'osm',
    name: 'OpenStreetMap',
    tileLayer: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
  },
  {
    id: 'positron',
    name: 'CARTO Positron',
    tileLayer: 'https://basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap &copy; CARTO',
  },
]
const basemap = ref('osm')

const layers = ref<LayerConfig[]>([
  {
    id: 'precipitacion',
    name: 'Precipitación prevista',
    type: 'wms',
    visible: true,
    options: { url: 'https://mi-servidor/wms', layers: 'precipitacion', transparent: true },
  },
])

// Pasos horarios de las próximas 24 h.
const timeline = Array.from({ length: 24 }, (_, h) => new Date(Date.now() + h * 3_600_000))
const timeIndex = ref(0)
const playing = ref(false)
</script>

<template>
  <GBMap
    v-model:center="center"
    v-model:zoom="zoom"
    v-model:basemap="basemap"
    :basemaps="basemaps"
    :layers="layers"
    style="height: 500px"
  >
    <GBMapBasemapsSelector v-model:basemap="basemap" :basemaps="basemaps" position="top-right" />
    <GBMapLegend :layers="layers" position="bottom-right" />
    <GBMapScale :center="center" :zoom="zoom" position="bottom-left" />
    <GBMapTimeControls
      v-model:current-time-index="timeIndex"
      v-model:is-playing="playing"
      :timeline="timeline"
      position="top"
    />
  </GBMap>
</template>`,
  },
]
