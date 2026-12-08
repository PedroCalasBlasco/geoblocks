/**
 * Codificador PNG mínimo para los datos sintéticos del playground: convierte
 * píxeles RGBA en una URL `data:image/png`. Sin canvas (los tests corren en
 * jsdom, que no lo tiene) y sin comprimir (bloques `stored` de deflate): las
 * imágenes de ejemplo son pequeñas.
 */

/** Firma de todo PNG. */
const PNG_SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10]
/** Profundidad de 8 bits y tipo de color 6 (RGBA). */
const BIT_DEPTH = 8
const COLOR_TYPE_RGBA = 6
/** Bytes por píxel en RGBA. */
const CHANNELS = 4
/** Tamaño máximo de un bloque `stored` de deflate. */
const MAX_STORED_BLOCK = 65_535
const ADLER_MODULO = 65_521

const CRC_TABLE = Array.from({ length: 256 }, (_, index) => {
  let crc = index
  for (let bit = 0; bit < 8; bit++) crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1
  return crc >>> 0
})

/**
 * Codifica una imagen RGBA como PNG.
 *
 * @param width - Ancho, en píxeles.
 * @param height - Alto, en píxeles.
 * @param rgba - Cuatro valores de 0 a 255 por píxel, fila a fila desde arriba.
 * @returns Una URL `data:image/png;base64,...`.
 */
export function encodePng(width: number, height: number, rgba: ArrayLike<number>): string {
  // Cada fila empieza con su filtro (0, ninguno).
  const raw = new Uint8Array(height * (width * CHANNELS + 1))
  for (let row = 0; row < height; row++) {
    const start = row * (width * CHANNELS + 1)
    for (let index = 0; index < width * CHANNELS; index++) {
      raw[start + 1 + index] = rgba[row * width * CHANNELS + index] ?? 0
    }
  }
  const header = [...uint32(width), ...uint32(height), BIT_DEPTH, COLOR_TYPE_RGBA, 0, 0, 0]
  const bytes = [
    ...PNG_SIGNATURE,
    ...chunk('IHDR', header),
    ...chunk('IDAT', zlibStored(raw)),
    ...chunk('IEND', []),
  ]
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return `data:image/png;base64,${btoa(binary)}`
}

function chunk(type: string, data: ArrayLike<number>): number[] {
  const typeBytes = [...type].map((char) => char.charCodeAt(0))
  const body = [...typeBytes, ...Array.from(data)]
  return [...uint32(data.length), ...body, ...uint32(crc32(body))]
}

/** Un flujo zlib con los datos en bloques sin comprimir. */
function zlibStored(data: Uint8Array): number[] {
  const out = [0x78, 0x01]
  for (let offset = 0; offset < data.length || offset === 0; offset += MAX_STORED_BLOCK) {
    const block = data.subarray(offset, offset + MAX_STORED_BLOCK)
    const isLast = offset + MAX_STORED_BLOCK >= data.length ? 1 : 0
    const length = block.length
    out.push(isLast, length & 0xff, length >>> 8, ~length & 0xff, (~length >>> 8) & 0xff, ...block)
  }
  return [...out, ...uint32(adler32(data))]
}

function crc32(bytes: readonly number[]): number {
  let crc = 0xffffffff
  for (const byte of bytes) crc = (CRC_TABLE[(crc ^ byte) & 0xff] ?? 0) ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

function adler32(bytes: Uint8Array): number {
  let a = 1
  let b = 0
  for (const byte of bytes) {
    a = (a + byte) % ADLER_MODULO
    b = (b + a) % ADLER_MODULO
  }
  return ((b << 16) | a) >>> 0
}

function uint32(value: number): number[] {
  return [(value >>> 24) & 0xff, (value >>> 16) & 0xff, (value >>> 8) & 0xff, value & 0xff]
}
