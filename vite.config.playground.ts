import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

/**
 * Configuración para desarrollar (`npm run dev`) y compilar (`npm run build:playground`)
 * la aplicación interactiva que documenta y prueba los widgets en `src/playground`.
 * Importa los componentes directamente desde el código fuente (no desde `dist`),
 * para poder iterar sin reconstruir la librería.
 */
export default defineConfig(({ command }) => ({
  // Rutas relativas en el build: la demo se publica en GitHub Pages bajo `/geoblocks/`, y como el
  // playground navega con `#`, así funciona en cualquier subruta sin configurarla.
  base: command === 'build' ? './' : '/',
  root: fileURLToPath(new URL('.', import.meta.url)),
  plugins: [vue()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  css: {
    preprocessorOptions: {
      // SCSS solo anida y comparte parciales; los valores salen de los tokens `--gb-*`. API moderna
      // de Sass (la antigua está obsoleta) y sin `@charset`, que Sass añade por los acentos.
      scss: { api: 'modern-compiler', charset: false },
    },
  },
  build: {
    outDir: 'dist-playground',
    emptyOutDir: true,
  },
}))
