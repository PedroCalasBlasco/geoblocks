/**
 * Comprueba que los `.d.ts` publicados compilan en un proyecto estricto sin
 * `skipLibCheck`, como lo haría el de un usuario. Ejecutar tras `npm run build`.
 *
 * `npm run type-check` valida el código fuente, pero no lo que genera el
 * build: vue-tsc y api-extractor pueden producir declaraciones que no
 * compilan (p. ej. al meter en el tipo de un componente la instancia entera de
 * un hijo con `ref="..."`). Solo cuentan los errores de `dist/`: los de los
 * tipos de terceros no los arregla este paquete.
 */
import { readFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const dist = join(root, 'dist')
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf-8'))

/** Las opciones de un proyecto Vite + Vue típico, pero sin `skipLibCheck`. */
const COMPILER_OPTIONS = {
  noEmit: true,
  strict: true,
  skipLibCheck: false,
  target: ts.ScriptTarget.ES2022,
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler,
  lib: ['lib.es2022.d.ts', 'lib.dom.d.ts', 'lib.dom.iterable.d.ts'],
  types: [],
}

const entryTypes = Object.values(pkg.exports)
  .filter((target) => typeof target === 'object' && target.types)
  .map((target) => join(root, target.types))

const program = ts.createProgram(entryTypes, COMPILER_OPTIONS)
const errors = ts
  .getPreEmitDiagnostics(program)
  .filter((diagnostic) => diagnostic.file && resolve(diagnostic.file.fileName).startsWith(dist))

for (const diagnostic of errors) {
  const { line, character } = diagnostic.file.getLineAndCharacterOfPosition(diagnostic.start ?? 0)
  const message = ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n')
  const file = relative(root, diagnostic.file.fileName)
  console.error(`${file}:${line + 1}:${character + 1} TS${diagnostic.code}: ${message}`)
}

if (errors.length) {
  console.error(
    `\n✗ ${errors.length} errores en los .d.ts publicados (${entryTypes.length} entries).`,
  )
  process.exit(1)
}
console.log(`✓ Los .d.ts de los ${entryTypes.length} entries compilan sin skipLibCheck.`)
