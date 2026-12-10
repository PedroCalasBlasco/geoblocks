import { afterEach, describe, expect, it, vi } from 'vitest'
import type { VectorFieldGrid } from '@/map/types/layers'
import { sampleVectorField } from '@/map/utils/vectorField'
import { loadFieldTimeline, loadVectorField } from './vectorFieldData'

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
    const field = await loadVectorField({ data: GRID })
    expect(sampleVectorField(field, -5, 40)).toEqual([1, 2])
  })

  it('downloads the JSON of a URL', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify(GRID)))
    vi.stubGlobal('fetch', fetchMock)
    const field = await loadVectorField({ data: 'https://example.com/wind.json' })
    expect(fetchMock).toHaveBeenCalledWith('https://example.com/wind.json')
    expect(field.maxSpeed).toBeCloseTo(Math.hypot(1, 2))
  })

  it('fails with the status of a failed download', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('', { status: 404 })),
    )
    await expect(loadVectorField({ data: 'https://example.com/none.json' })).rejects.toThrow('404')
  })

  it('decodes the pixels of an encoded image', async () => {
    // Columna oeste con dato (rojo = u máximo, verde = v mínimo) y columna este transparente.
    const readPixels = vi.fn(async () => ({
      data: [255, 0, 0, 255, 0, 0, 0, 0, 255, 0, 0, 255, 0, 0, 0, 0],
      width: 2,
      height: 2,
    }))
    const field = await loadVectorField(
      { data: { image: 'wind.png', bbox: [-10, 36, 0, 44], u: [-10, 10], v: [-5, 5] } },
      readPixels,
    )
    expect(readPixels).toHaveBeenCalledWith('wind.png')
    expect(sampleVectorField(field, -10, 40)).toEqual([10, -5])
    expect(sampleVectorField(field, 0, 40)).toBeNull()
  })

  it('applies the direction and the threshold of the options', async () => {
    const field = await loadVectorField({
      data: {
        ...GRID,
        u: undefined,
        v: undefined,
        values: { dir: [90, 90, 90, 90], depth: [0, 1, 1, 1] },
      },
      direction: { band: 'dir', convention: 'to' },
      mask: { threshold: { band: 'depth', min: 0.05 } },
    })
    expect(Number.isNaN(field.u[0])).toBe(true)
    expect(field.u[1]).toBeCloseTo(1)
    expect(field.mask).toBeNull()
  })

  it('prepares the geometric mask', async () => {
    const land = {
      type: 'Polygon',
      coordinates: [
        [
          [-10, 36],
          [-5, 36],
          [-5, 44],
          [-10, 36],
        ],
      ],
    }
    const field = await loadVectorField({ data: GRID, mask: { outside: land } })
    expect(field.mask?.outside).toHaveLength(1)
  })

  it('rejects a wrong mask before downloading anything', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify(GRID)))
    vi.stubGlobal('fetch', fetchMock)
    await expect(
      loadVectorField({
        data: 'https://example.com/wind.json',
        mask: { inside: { type: 'Point', coordinates: [0, 0] } },
      }),
    ).rejects.toThrow('`mask.inside`')
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

describe('loadFieldTimeline', () => {
  const LATER: VectorFieldGrid = { ...GRID, u: [5, 5, 5, 5] }
  const TIMES = [
    { time: '2026-12-10T00:00Z', data: GRID },
    { time: '2026-12-10T03:00Z', data: LATER },
  ]

  it('reads a still field as a timeline of one instant', async () => {
    const timeline = await loadFieldTimeline({ data: GRID })
    expect(timeline.count).toBe(1)
    expect(sampleVectorField(timeline.field, -5, 40)).toEqual([1, 2])
  })

  it('reads every instant and starts on current', async () => {
    const timeline = await loadFieldTimeline({ times: TIMES, current: 1 })
    expect(timeline.count).toBe(2)
    expect(sampleVectorField(timeline.field, -5, 40)).toEqual([5, 2])
    timeline.jump(0)
    expect(sampleVectorField(timeline.field, -5, 40)).toEqual([1, 2])
  })

  it('starts on the first instant without current', async () => {
    const timeline = await loadFieldTimeline({ times: TIMES })
    expect(timeline.current()).toBe(0)
  })

  it('puts the mask on the field it paints', async () => {
    const square = {
      type: 'Polygon' as const,
      coordinates: [
        [
          [-9, 37],
          [-1, 37],
          [-1, 43],
          [-9, 37],
        ],
      ],
    }
    const timeline = await loadFieldTimeline({ times: TIMES, mask: { inside: square } })
    expect(timeline.field.mask).not.toBeNull()
  })

  it('refuses data and times together, and neither', async () => {
    await expect(loadFieldTimeline({ data: GRID, times: TIMES })).rejects.toThrow('no los dos')
    await expect(loadFieldTimeline({})).rejects.toThrow('`data` o `times`')
    await expect(loadFieldTimeline({ times: [] })).rejects.toThrow('al menos un instante')
  })

  it.each([2, -1, 0.5])('refuses a current of %s', async (current) => {
    await expect(loadFieldTimeline({ times: TIMES, current })).rejects.toThrow('entre 0 y 1')
  })

  it('refuses instants with another grid, naming the instant', async () => {
    const wider = { time: '2026-12-10T06:00Z', data: { ...GRID, bbox: [-20, 36, 0, 44] } }
    await expect(
      loadFieldTimeline({ times: [...TIMES, wider as (typeof TIMES)[number]] }),
    ).rejects.toThrow('2026-12-10T06:00Z')
  })
})
