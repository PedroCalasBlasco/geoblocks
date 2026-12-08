import type { VectorFieldImage, VectorFieldOptions } from '@/map/types/layers'
import { decodeVectorFieldImage, parseVectorField, type VectorField } from '@/map/utils/vectorField'

/**
 * Carga los datos de una capa `'vectorfield'`, igual en los dos motores: la
 * URL de un JSON (rejilla propia o grib2json), los datos ya resueltos o un PNG
 * codificado, que se lee en un canvas.
 */

/** Píxeles RGBA de una imagen. */
export interface ImagePixels {
  data: ArrayLike<number>
  width: number
  height: number
}

/** Cómo se leen los píxeles de una imagen: con un canvas en el navegador; uno falso en los tests. */
export type ImagePixelsReader = (url: string) => Promise<ImagePixels>

/**
 * Lee el campo de una capa.
 *
 * @param data - `VectorFieldOptions.data`.
 * @param readPixels - Cómo leer los píxeles de un PNG. @default Con un canvas
 * @returns El campo listo para muestrear.
 * @throws Si no se puede descargar o no tiene un formato conocido.
 */
export async function loadVectorField(
  data: VectorFieldOptions['data'],
  readPixels: ImagePixelsReader = readImagePixels,
): Promise<VectorField> {
  if (typeof data === 'string') {
    const response = await fetch(data)
    if (!response.ok) {
      throw new Error(`No se pudo descargar el campo de vectores (${response.status}): ${data}`)
    }
    return parseVectorField(await response.json())
  }
  if (isImage(data)) {
    const pixels = await readPixels(data.image)
    return decodeVectorFieldImage(pixels.data, pixels.width, pixels.height, data)
  }
  return parseVectorField(data)
}

function isImage(data: VectorFieldOptions['data']): data is VectorFieldImage {
  return typeof data === 'object' && !Array.isArray(data) && 'image' in data
}

/**
 * Los píxeles de una imagen, dibujándola en un canvas. Pide la imagen con
 * CORS: sin él, el canvas quedaría marcado y no dejaría leerla.
 */
async function readImagePixels(url: string): Promise<ImagePixels> {
  const image = new Image()
  image.crossOrigin = 'anonymous'
  image.src = url
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = image.naturalWidth
  canvas.height = image.naturalHeight
  const context = canvas.getContext('2d')
  if (!context) throw new Error('El navegador no puede leer la imagen del campo de vectores.')
  context.drawImage(image, 0, 0)
  const { data, width, height } = context.getImageData(0, 0, canvas.width, canvas.height)
  return { data, width, height }
}
