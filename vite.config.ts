import { readFileSync } from 'node:fs'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import dts from 'vite-plugin-dts'

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf-8')) as {
  dependencies?: Record<string, string>
  peerDependencies?: Record<string, string>
}

/**
 * Lo que nunca se empaqueta dentro de la librería: las `dependencies` (las
 * instala el proyecto consumidor junto al paquete) y las `peerDependencies`
 * (`vue` y los motores de mapas y gráficas, opcionales: el proyecto instala
 * solo los que use). Se deriva de package.json para que añadir un motor allí
 * baste para excluirlo.
 */
const externalPackages = [
  ...Object.keys(pkg.dependencies ?? {}),
  ...Object.keys(pkg.peerDependencies ?? {}),
]

function isExternal(id: string): boolean {
  return externalPackages.some((dep) => id === dep || id.startsWith(`${dep}/`))
}

/**
 * Un entry por dominio. Al añadir
 * uno, declara también su subpath en `exports` y `typesVersions` de package.json.
 */
const entries = {
  index: 'src/index.ts',
  map: 'src/map/index.ts',
  charts: 'src/charts/index.ts',
  layout: 'src/layout/index.ts',
  forms: 'src/forms/index.ts',
  detail: 'src/detail/index.ts',
  table: 'src/table/index.ts',
}

/**
 * Configuración de build de la librería (modo "lib", multi-entry).
 * Genera ESM + CJS por entry, con el código compartido en chunks, y un
 * `.d.ts` por entry. Para desarrollo interactivo usa `vite.config.playground.ts`.
 */
export default defineConfig({
  plugins: [
    vue(),
    dts({
      tsconfigPath: './tsconfig.build.json',
      include: [
        'src/index.ts',
        'src/core/**/*',
        'src/map/**/*',
        'src/charts/**/*',
        'src/layout/**/*',
        'src/forms/**/*',
        'src/detail/**/*',
        'src/table/**/*',
      ],
      exclude: ['src/playground/**/*', 'src/**/*.spec.ts', 'src/**/*.fixtures.ts'],
      rollupTypes: true,
    }),
  ],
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
    lib: {
      entry: Object.fromEntries(
        Object.entries(entries).map(([name, path]) => [
          name,
          fileURLToPath(new URL(`./${path}`, import.meta.url)),
        ]),
      ),
      // Solo ESM: los proyectos Vue 3 (Vite, Nuxt, Vitest) importan ESM, y los
      // `.d.ts` son ESM, así que un build CJS tendría tipos incorrectos.
      formats: ['es'],
      fileName: (_format, entryName) => `${entryName}.js`,
    },
    rollupOptions: {
      external: isExternal,
      output: {
        chunkFileNames: 'chunks/[name]-[hash].js',
        // `core` lo comparten todos los entries: un chunk con nombre estable.
        manualChunks: (id: string) => (id.includes('/src/core/') ? 'core' : undefined),
      },
    },
    // Un único dist/style.css con el CSS de todos los dominios.
    cssCodeSplit: false,
    // Se generan porque `check:entries` los lee, pero no se publican (`files` de package.json).
    sourcemap: 'hidden',
    emptyOutDir: true,
  },
})
