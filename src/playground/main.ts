import { createApp } from 'vue'
import App from './App.vue'
import '@/core/styles/tokens.css'
// Como en cualquier proyecto: el CSS de los motores de mapas lo importa la app.
import 'leaflet/dist/leaflet.css'
import 'maplibre-gl/dist/maplibre-gl.css'
// Fuente de iconos para el ejemplo de clases ('mdi-layers') de provideIcons.
import '@mdi/font/css/materialdesignicons.css'
import './styles.css'

createApp(App).mount('#app')
