/** Código de los pasos de la guía de la página "Tokens de diseño". */

export const GUIDE_MAIN = `import '@pedrocalasblasco/geoblocks/style.css'
import './theme.css' // después: el último gana`

export const GUIDE_APP = `<template>
  <div :class="resolvedMode === 'dark' ? 'gb-dark' : 'gb-light'">
    <RouterView />
  </div>
</template>

<script setup lang="ts">
import { provideTheme } from '@pedrocalasblasco/geoblocks'

const { resolvedMode, setMode } = provideTheme('auto') // o 'light' / 'dark'
// setMode('dark') lo cambia, por ejemplo desde un botón
</script>`

export const GUIDE_OWN = `.mi-panel {
  padding: var(--gb-space-4);
  color: var(--gb-color-text);
  background: var(--gb-color-surface);
  border: 1px solid var(--gb-color-border);
  border-radius: var(--gb-radius);
}`
