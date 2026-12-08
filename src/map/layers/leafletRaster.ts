import type * as L from 'leaflet'
import { changesRasterColor, rasterColorMatrix, type ResolvedRaster } from './style/raster'

/**
 * Ajustes de `LayerStyle.raster` en Leaflet. Cada capa ráster tiene su propio
 * pane, así que basta con ponerle un filtro: un `<feColorMatrix>` SVG con la
 * matriz que reproduce el shader ráster de MapLibre (`rasterColorMatrix`). Los
 * filtros CSS (`brightness()`, `contrast()`...) no sirven: hacen otras cuentas
 * y el color no coincidiría con el de MapLibre.
 *
 * El remuestreo `'nearest'` es `image-rendering: pixelated` en el pane, que lo
 * heredan sus teselas.
 */

const SVG_NS = 'http://www.w3.org/2000/svg'

/** Para que cada filtro tenga un id único en la página, aunque haya varios mapas. */
let filterCount = 0

/**
 * Aplica los ajustes al pane de una capa ráster.
 *
 * @param map - El mapa.
 * @param paneId - El pane de la capa (ya creado).
 * @param raster - Los ajustes resueltos.
 * @returns Cómo quitarlos, al quitar la capa.
 */
export function applyLeafletRasterStyle(
  map: L.Map,
  paneId: string,
  raster: ResolvedRaster,
): () => void {
  const pane = map.getPane(paneId)
  if (!pane) return () => {}
  const filterSvg = changesRasterColor(raster) ? createFilterSvg(rasterColorMatrix(raster)) : null
  if (filterSvg) {
    // Fuera de `mapPane`: así la captura al exportar no lo toma por una capa más.
    map.getContainer().appendChild(filterSvg.svg)
    pane.style.filter = `url(#${filterSvg.id})`
  }
  if (raster.resampling === 'nearest') pane.style.imageRendering = 'pixelated'
  return () => {
    pane.style.filter = ''
    pane.style.imageRendering = ''
    filterSvg?.svg.remove()
  }
}

/**
 * Un `<svg>` sin tamaño con el filtro. No puede ir con `display: none`:
 * algunos navegadores no aplican los filtros que están dentro.
 */
function createFilterSvg(matrix: number[]): { svg: SVGSVGElement; id: string } {
  const id = `gb-raster-filter-${++filterCount}`
  const svg = document.createElementNS(SVG_NS, 'svg')
  svg.setAttribute('width', '0')
  svg.setAttribute('height', '0')
  svg.setAttribute('aria-hidden', 'true')
  svg.setAttribute('class', 'gb-raster-filter')
  svg.style.position = 'absolute'
  const filter = document.createElementNS(SVG_NS, 'filter')
  filter.setAttribute('id', id)
  // El shader de MapLibre trabaja con los valores sRGB tal cual, no en RGB lineal (el defecto de SVG).
  filter.setAttribute('color-interpolation-filters', 'sRGB')
  const colorMatrix = document.createElementNS(SVG_NS, 'feColorMatrix')
  colorMatrix.setAttribute('type', 'matrix')
  colorMatrix.setAttribute('values', matrix.map((value) => String(value)).join(' '))
  filter.appendChild(colorMatrix)
  svg.appendChild(filter)
  return { svg, id }
}
