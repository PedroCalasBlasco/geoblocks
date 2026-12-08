import { afterEach, describe, expect, it, vi } from 'vitest'
import type { VectorFieldGrid } from '@/map/types/layers'
import { sampleVectorField } from '@/map/utils/vectorField'
import { loadVectorField } from './vectorFieldData'

const GRID: VectorFieldGrid = {
  bbox: [-10, 36, 0, 44],
  width: 2,
  height: 2,
  u: [1, 1, 1, 1],
  v: [2, 2, 2, 2],
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('loadVectorField', () => {
  it('reads data already resolved', async () => {
    const field = await loadVectorField(GRID)
    expect(sampleVectorField(field, -5, 40)).toEqual([1, 2])
  })

  it('downloads the JSON of a URL', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify(GRID)))
    vi.stubGlobal('fetch', fetchMock)
    const field = await loadVectorField('https://example.com/wind.json')
    expect(fetchMock).toHaveBeenCalledWith('https://example.com/wind.json')
    expect(field.maxSpeed).toBeCloseTo(Math.hypot(1, 2))
  })

  it('fails with the status of a failed download', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('', { status: 404 })),
    )
    await expect(loadVectorField('https://example.com/none.json')).rejects.toThrow('404')
  })

  it('decodes the pixels of an encoded image', async () => {
    // Columna oeste con dato (rojo = u máximo, verde = v mínimo) y columna este transparente.
    const readPixels = vi.fn(async () => ({
      data: [255, 0, 0, 255, 0, 0, 0, 0, 255, 0, 0, 255, 0, 0, 0, 0],
      width: 2,
      height: 2,
    }))
    const field = await loadVectorField(
      { image: 'wind.png', bbox: [-10, 36, 0, 44], u: [-10, 10], v: [-5, 5] },
      readPixels,
    )
    expect(readPixels).toHaveBeenCalledWith('wind.png')
    expect(sampleVectorField(field, -10, 40)).toEqual([10, -5])
    expect(sampleVectorField(field, 0, 40)).toBeNull()
  })
})
