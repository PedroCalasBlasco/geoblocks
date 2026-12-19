<template>
  <!-- Lista posicional: los trozos impares son código. -->
  <template v-for="(chunk, index) in chunks" :key="index">
    <code v-if="index % 2 === 1">{{ chunk }}</code>
    <template v-else>{{ chunk }}</template>
  </template>
</template>

<script setup lang="ts">
import { computed } from 'vue'

/**
 * Un texto del playground con el código entre comillas invertidas
 * (`` 'Con `cluster: true`...' ``), pintado con `<code>`. Así un texto
 * traducido es una sola cadena en cada idioma y no se parte alrededor del
 * código, que cambia de sitio de un idioma a otro.
 *
 * @example
 * <p><CodeText :text="tx(TEXT.intro)" /></p>
 */

const props = defineProps<{
  /** Texto ya traducido, con el código entre comillas invertidas. */
  text: string
}>()

const chunks = computed(() => props.text.split('`'))
</script>
