/**
 * @pedrocalasblasco/geoblocks
 *
 * GeoBlocks: componentes Vue 3 + TypeScript para visores de mapas. El entry
 * raíz solo expone `core` (tema, tokens y utilidades comunes); cada dominio
 * tiene su propio subpath para que un proyecto solo cargue lo que usa
 * (ver docs/adr/0000-estructura-paquete.md):
 *
 * ```ts
 * import { provideTheme } from '@pedrocalasblasco/geoblocks'
 * import { ASMap, ASMapLegend } from '@pedrocalasblasco/geoblocks/map'
 * import '@pedrocalasblasco/geoblocks/style.css'
 * ```
 */

export * from './core'
