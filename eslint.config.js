import js from '@eslint/js'
import pluginVue from 'eslint-plugin-vue'
import vueTsEslintConfig from '@vue/eslint-config-typescript'
import eslintConfigPrettier from '@vue/eslint-config-prettier'

/**
 * De qué otros dominios puede importar cada dominio de `src/` (ADR 0000).
 * Los imports entre dominios van siempre por `@/<dominio>/...`.
 */
const DOMAIN_DEPENDENCIES = {
  core: [],
  map: ['core', 'forms'],
  charts: ['core', 'forms'],
  table: ['core', 'forms', 'charts'],
  forms: ['core'],
  detail: ['core', 'forms', 'charts'],
  layout: ['core', 'forms'],
}

const domainBoundaries = Object.entries(DOMAIN_DEPENDENCIES).map(([domain, allowed]) => {
  const forbidden = [
    ...Object.keys(DOMAIN_DEPENDENCIES).filter((d) => d !== domain && !allowed.includes(d)),
    'playground',
  ]
  return {
    files: [`src/${domain}/**/*.{ts,vue}`],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: forbidden.flatMap((d) => [`@/${d}`, `@/${d}/**`]),
              message: `El dominio "${domain}" solo puede importar de: ${allowed.join(', ') || 'ningún otro dominio'}.`,
            },
          ],
        },
      ],
    },
  }
})

export default [
  {
    ignores: ['dist/**', 'dist-playground/**', 'coverage/**', 'node_modules/**', '*.d.ts'],
  },
  js.configs.recommended,
  ...pluginVue.configs['flat/recommended'],
  ...vueTsEslintConfig(),
  eslintConfigPrettier,
  {
    rules: {
      'vue/require-default-prop': 'off',
      // `style="..."` estático va a una clase; `:style` se permite para valores calculados.
      'vue/no-static-inline-styles': 'error',
      // Normas de código: el HTML primero.
      'vue/block-order': ['error', { order: ['template', 'script', 'style'] }],
      // Un ref por nombre sobre un componente mete su instancia en el `.d.ts` publicado, que
      // deja de compilar sin `skipLibCheck`: se usa un ref de función con `exposedOf`.
      'vue/no-restricted-static-attribute': [
        'error',
        {
          key: 'ref',
          element: '/^[A-Z]/',
          message:
            'Sobre un componente, usa un ref de función (`:ref="setX"`) con `exposedOf` de @/core/utils/componentRef.',
        },
      ],
      '@typescript-eslint/no-unused-vars': [
        'warn',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  },
  {
    // La librería solo avisa por consola (p. ej. un icono sin resolver); los scripts de Node
    // de scripts/ sí imprimen su informe con console.log.
    files: ['src/**/*.{ts,vue}'],
    rules: {
      'no-console': ['error', { allow: ['warn', 'error'] }],
      'no-restricted-syntax': [
        'error',
        {
          // Excepción: `import('x').then((m) => m.y)` dentro de una expresión (carga perezosa).
          selector:
            "CallExpression[callee.property.name='then']:not([callee.object.type='ImportExpression'])",
          message: 'Usa async/await en vez de encadenar .then().',
        },
      ],
    },
  },
  {
    // Normas de TypeScript del código (no de los tests ni de sus datos: ahí `querySelector()!` y
    // los helpers sin tipo de retorno son idiomáticos, y un fallo ya lo señala el propio test).
    files: ['src/**/*.{ts,vue}'],
    ignores: ['**/*.spec.ts', '**/*.fixtures.ts'],
    rules: {
      // `function f() {}`, nunca `const f = () => {}`. Los callbacks en línea no cuentan, y una
      // variable con tipo explícito (`let onReady: () => void = () => {}`) guarda una función, no la declara.
      'func-style': ['error', 'declaration', { allowTypeAnnotation: true }],
      // Donde el valor está garantizado pero TypeScript no lo sabe, `defined()` de core/utils.
      '@typescript-eslint/no-non-null-assertion': 'error',
      '@typescript-eslint/explicit-function-return-type': [
        'error',
        {
          // Los callbacks en línea (`map`, `computed`, `watch`...) infieren su tipo del contexto.
          allowExpressions: true,
          allowTypedFunctionExpressions: true,
          allowHigherOrderFunctions: true,
        },
      ],
    },
  },
  {
    // Los tests montan componentes auxiliares junto al que prueban.
    files: ['**/*.spec.ts'],
    rules: { 'vue/one-component-per-file': 'off' },
  },
  {
    // El playground no se publica: sus tipos no llegan a ningún `.d.ts`.
    files: ['src/playground/**'],
    rules: { 'vue/no-restricted-static-attribute': 'off' },
  },
  {
    // Scripts de Node (p. ej. scripts/check-entries.mjs).
    files: ['scripts/**/*.mjs'],
    languageOptions: { globals: { console: 'readonly', process: 'readonly' } },
  },
  ...domainBoundaries,
]
