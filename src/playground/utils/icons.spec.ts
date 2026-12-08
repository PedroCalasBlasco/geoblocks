import * as mdi from '@mdi/js'
import { describe, expect, it, vi } from 'vitest'
import { mdiIconNames, mdiName, mdiNameOfPath, playgroundIcons } from './icons'

describe('mdiName', () => {
  it.each([
    ['mdiMapMarker', 'map-marker'],
    ['mdiWaves', 'waves'],
    ['mdiNumeric1Box', 'numeric-1-box'],
    ['mdiAlphaABox', 'alpha-a-box'],
    ['mdiVideo4kBox', 'video-4k-box'],
  ])('%s → %s', (exportName, expected) => {
    expect(mdiName(exportName)).toBe(expected)
  })
})

describe('MDI names once loaded', () => {
  it('lists every MDI icon by a name the resolver turns back into its path', async () => {
    await vi.waitFor(() => expect(mdiIconNames.value).not.toBeNull())
    const names = mdiIconNames.value ?? []
    const paths = mdi as unknown as Record<string, string>
    expect(names.length).toBe(Object.keys(paths).filter((key) => key.startsWith('mdi')).length)
    for (const name of names) {
      const resolved = playgroundIcons(`mdi:${name}`)
      expect(resolved && 'path' in resolved && resolved.path, name).toBeTruthy()
    }
  })

  it('finds the name of an MDI path and nothing for other paths', async () => {
    await vi.waitFor(() => expect(mdiIconNames.value).not.toBeNull())
    expect(mdiNameOfPath(mdi.mdiWaves)).toBe('waves')
    expect(mdiNameOfPath('M0 0L1 1Z')).toBeUndefined()
  })
})
