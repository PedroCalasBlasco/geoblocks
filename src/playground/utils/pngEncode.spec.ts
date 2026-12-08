import { describe, expect, it } from 'vitest'
import { inflateSync } from 'node:zlib'
import { encodePng } from './pngEncode'

function bytesOf(url: string): Buffer {
  return Buffer.from(url.replace('data:image/png;base64,', ''), 'base64')
}

describe('encodePng', () => {
  it('writes a PNG data URL with the size in its header', () => {
    const url = encodePng(3, 2, new Array(3 * 2 * 4).fill(255))
    expect(url.startsWith('data:image/png;base64,')).toBe(true)
    const bytes = bytesOf(url)
    expect([...bytes.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10])
    expect(bytes.readUInt32BE(16)).toBe(3)
    expect(bytes.readUInt32BE(20)).toBe(2)
  })

  it('stores the pixels so that zlib reads them back, row by row with filter 0', () => {
    const rgba = [255, 0, 0, 255, 0, 0, 255, 128]
    const bytes = bytesOf(encodePng(2, 1, rgba))
    const idat = bytes.indexOf('IDAT')
    const length = bytes.readUInt32BE(idat - 4)
    const pixels = inflateSync(bytes.subarray(idat + 4, idat + 4 + length))
    expect([...pixels]).toEqual([0, ...rgba])
  })

  it('splits a large image into several stored blocks', () => {
    const size = 200
    const bytes = bytesOf(encodePng(size, size, new Array(size * size * 4).fill(7)))
    const idat = bytes.indexOf('IDAT')
    const length = bytes.readUInt32BE(idat - 4)
    const pixels = inflateSync(bytes.subarray(idat + 4, idat + 4 + length))
    expect(pixels.length).toBe(size * (size * 4 + 1))
  })
})
