import type { VectorFieldData, VectorFieldImage, VectorFieldOptions } from '@/map/types/layers'
import { prepareFieldMask } from '@/map/utils/fieldMask'
import { assertSameGrid, createFieldTimeline, type FieldTimeline } from '@/map/utils/fieldTimeline'
import {
  decodeVectorFieldImage,
  parseVectorField,
  vectorFieldSettings,
  type VectorField,
  type VectorFieldSettings,
} from '@/map/utils/vectorField'

/**
 * Carga los datos de una capa `'vectorfield'`, igual en los dos motores: la
 * URL de un JSON (rejilla propia o grib2json), los datos ya resueltos o un PNG
 * codificado, que se lee en un canvas. Aplica la dirección por grados y la
 * máscara de las opciones. Un campo que cambia en el tiempo (`times`) lee
 * todos sus instantes.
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
 * Lee el campo de una capa, con su dirección y su máscara.
 *
 * @param options - `VectorFieldOptions`: los datos, la dirección y la máscara.
 * @param readPixels - Cómo leer los píxeles de un PNG. @default Con un canvas
 * @returns El campo listo para muestrear, con la máscara ya en Mercator.
 * @throws Si no se puede descargar, no tiene un formato conocido o la
 *   dirección o la máscara piden algo que no está.
 */
export async function loadVectorField(
  options: Pick<VectorFieldOptions, 'data' | 'direction' | 'gradient' | 'mask'>,
  readPixels: ImagePixelsReader = readImagePixels,
): Promise<VectorField> {
  // La geometría se comprueba antes de descargar: un error de la máscara sale sin esperar a la red.
  const mask = prepareFieldMask(options.mask)
  const field = await readField(options.data, vectorFieldSettings(options), readPixels)
  return { ...field, mask }
}

/** Las opciones que cuentan para leer los datos de una capa. */
export type VectorFieldDataOptions = Pick<
  VectorFieldOptions,
  'data' | 'times' | 'current' | 'direction' | 'gradient' | 'mask'
>

/**
 * Lee los datos de una capa como una línea de tiempo: la de un campo en el
 * tiempo (`times`), o una de un solo instante para `data`. Así los dos
 * motores pintan siempre el campo vivo de la línea.
 *
 * @param options - `VectorFieldOptions`: los datos o los instantes, el actual, la dirección y la máscara.
 * @param readPixels - Cómo leer los píxeles de un PNG. @default Con un canvas
 * @returns La línea de tiempo, en el instante `current`.
 * @throws Si no trae `data` ni `times` (o trae los dos), si `current` no es un
 *   instante de la lista, si algún instante no se puede leer o si los
 *   instantes no tienen la misma rejilla y las mismas bandas.
 */
export async function loadFieldTimeline(
  options: VectorFieldDataOptions,
  readPixels: ImagePixelsReader = readImagePixels,
): Promise<FieldTimeline> {
  const times = timesOf(options)
  const current = options.current ?? 0
  assertCurrent(current, times.length)
  const mask = prepareFieldMask(options.mask)
  const settings = vectorFieldSettings(options)
  const instants = await Promise.all(
    times.map(async ({ data }) => ({ ...(await readField(data, settings, readPixels)), mask })),
  )
  assertSameGrid(
    instants,
    times.map(({ time }) => time),
  )
  return createFieldTimeline(instants, current)
}

/** Los instantes de la capa: los de `times`, o uno solo con `data`. */
function timesOf(options: VectorFieldDataOptions): { time: string; data: VectorFieldData }[] {
  if (options.data !== undefined && options.times !== undefined) {
    throw new Error(
      'Una capa vectorfield lleva `data` (un campo quieto) o `times` (un campo en el tiempo), no los dos.',
    )
  }
  if (options.times !== undefined) {
    if (options.times.length === 0) {
      throw new Error('Un campo en el tiempo (`times`) necesita al menos un instante.')
    }
    return options.times
  }
  if (options.data === undefined) {
    throw new Error('Una capa vectorfield necesita los datos del campo: `data` o `times`.')
  }
  return [{ time: '', data: options.data }]
}

/**
 * Comprueba que `current` es un instante de la lista.
 *
 * @param current - `VectorFieldOptions.current`.
 * @param count - Cuántos instantes hay.
 * @throws Si no es un entero entre 0 y `count - 1`.
 */
export function assertCurrent(current: number, count: number): void {
  if (!Number.isInteger(current) || current < 0 || current >= count) {
    throw new Error(
      `El instante que se ve (\`current\`) tiene que ser un entero entre 0 y ${count - 1}, y es ${current}.`,
    )
  }
}

async function readField(
  data: VectorFieldData | undefined,
  settings: VectorFieldSettings,
  readPixels: ImagePixelsReader,
): Promise<VectorField> {
  if (typeof data === 'string') {
    const response = await fetch(data)
    if (!response.ok) {
      throw new Error(`No se pudo descargar el campo de vectores (${response.status}): ${data}`)
    }
    return parseVectorField(await response.json(), settings)
  }
  if (isImage(data)) {
    const pixels = await readPixels(data.image)
    return decodeVectorFieldImage(pixels.data, pixels.width, pixels.height, data, settings)
  }
  return parseVectorField(data, settings)
}

function isImage(data: VectorFieldData | undefined): data is VectorFieldImage {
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
