/**
 * Devuelve `value` con su tipo sin `null` ni `undefined`, y lanza un error si
 * aun así falta. Sustituye al `!` (non-null assertion) donde el valor está
 * garantizado por la lógica pero TypeScript no lo sabe; sobre todo en los
 * accesos por índice, que `noUncheckedIndexedAccess` tipa como posible
 * `undefined` aunque el índice esté dentro del array.
 *
 * Si la garantía se rompe, el fallo salta aquí con un mensaje claro, en vez de
 * seguir con un `undefined` que acabaría en un `NaN` o un error lejos del origen.
 *
 * @param value - El valor que debería existir.
 * @param what - Qué es, para el mensaje de error (p. ej. `'eje Y de la serie'`).
 * @returns El mismo valor, ya sin `null` ni `undefined` en su tipo.
 *
 * @example
 * ```ts
 * const last = defined(rows.at(-1))
 * const axis = defined(yAxes[series.yAxisIndex], 'eje Y de la serie')
 * ```
 */
export function defined<T>(value: T | null | undefined, what = 'valor'): T {
  if (value === null || value === undefined) {
    throw new Error(`GeoBlocks: falta un ${what} que debía existir.`)
  }
  return value
}
