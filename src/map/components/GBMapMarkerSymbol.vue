<template>
  <svg
    class="gb-marker-symbol"
    :width="box.width"
    :height="box.height"
    :viewBox="`0 0 ${geometry.width} ${geometry.height}`"
    :opacity="opacity"
    overflow="visible"
    aria-hidden="true"
    focusable="false"
  >
    <g :transform="transform">
      <!-- Forma e icono: lista posicional fija, la posición es la identidad. -->
      <path v-for="(part, index) in parts" :key="index" v-bind="part" />
    </g>
  </svg>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { markerGeometry, markerSvgParts, type MarkerSymbol } from '@/map/utils/markerSymbol'

/**
 * Un marcador de `LayerStyle` dibujado en plantilla (pieza interna de la
 * leyenda; el playground lo usa en sus miniaturas). Usa la misma geometría
 * que el `divIcon` de Leaflet y la imagen de MapLibre, así que se ve igual
 * que en el mapa. Es el símbolo de un mapa, no un icono de interfaz: por eso
 * no pasa por `GBIcon`. Decorativo: el texto de la fila le da nombre.
 *
 * @example
 * ```vue
 * <GBMapMarkerSymbol :symbol="marker" :width="20" />
 * ```
 */

const props = withDefaults(
  defineProps<{
    /** El marcador. */
    symbol: MarkerSymbol
    /** Ancho con que se dibuja la forma, en píxeles. @default El del marcador */
    width?: number
    /** Opacidad del marcador entero. @default 1 */
    opacity?: number
    /** Giro en grados, en el sentido de las agujas del reloj, alrededor del ancla. @default 0 */
    rotation?: number
  }>(),
  { width: undefined, opacity: 1, rotation: 0 },
)

const geometry = computed(() => markerGeometry(props.symbol))
const parts = computed(() => markerSvgParts(props.symbol, geometry.value))
/** El giro, alrededor del centro de la caja, que es el ancla. */
const transform = computed(() => {
  if (!props.rotation) return undefined
  return `rotate(${props.rotation} ${geometry.value.width / 2} ${geometry.value.height / 2})`
})
/** La caja escalada para que la forma mida `width` (el borde escala con ella). */
const box = computed(() => {
  const scale = props.width && props.symbol.size > 0 ? props.width / props.symbol.size : 1
  return { width: geometry.value.width * scale, height: geometry.value.height * scale }
})
</script>

<style scoped lang="scss">
.gb-marker-symbol {
  display: block;
  flex-shrink: 0;
}
</style>
