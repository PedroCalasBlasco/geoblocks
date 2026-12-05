/**
 * Qué enseña el popup del punto que pinta un widget (la ubicación de
 * `GBMapLocateButton`, el marcador de `GBMapGoToCoordinates`) al pasar el
 * ratón por encima o al tocarlo:
 * - `'none'`: no hay popup;
 * - `'coordinates'`: las coordenadas del punto;
 * - `'address'`: su dirección, del geocodificador (Nominatim por defecto);
 * - `'both'`: las coordenadas y la dirección.
 */
export type PointPopupContent = 'none' | 'coordinates' | 'address' | 'both'

/** Estado de la dirección del punto en el popup. */
export type PointAddressStatus = 'idle' | 'loading' | 'ready' | 'missing'

/** La dirección del punto, mientras se busca y cuando llega. */
export interface PointAddress {
  /**
   * `'idle'` sin pedir, `'loading'` buscándola, `'ready'` encontrada y
   * `'missing'` si el geocodificador no la tiene o falló.
   */
  status: PointAddressStatus
  /** La dirección, con `status: 'ready'`. */
  label?: string
}
