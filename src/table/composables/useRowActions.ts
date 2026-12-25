import { inject, provide, type InjectionKey } from 'vue'

/**
 * Lo que la tabla da a sus celdas de acciones. La fila va como `object`
 * porque la inyección no conoce el tipo de fila de la tabla; `run` se
 * declara como método para que la tabla pueda dar uno con su `Row`.
 */
export interface RowActions {
  /** Ejecuta una acción sobre una fila: la tabla emite `row-action`. */
  run(action: string, row: object): void
  /** Tema de la tabla, para que sus botones lo sigan. */
  theme: () => 'light' | 'dark'
}

const ROW_ACTIONS_KEY: InjectionKey<RowActions> = Symbol('gb-table-row-actions')

/**
 * Da a las celdas de acciones de la tabla (en sus filas y en sus tarjetas)
 * qué hacer al pulsar un botón, sin pasarlo de pieza en pieza. Uso interno
 * de `GBTable`.
 *
 * @param actions - Qué hacer con una acción y el tema de la tabla.
 */
export function provideRowActions(actions: RowActions): void {
  provide(ROW_ACTIONS_KEY, actions)
}

/**
 * Las acciones de la tabla que contiene la celda. Uso interno de `GBTableActions`.
 *
 * @returns Lo que dio `provideRowActions`, o `undefined` fuera de una tabla.
 */
export function useRowActions(): RowActions | undefined {
  return inject(ROW_ACTIONS_KEY, undefined)
}
