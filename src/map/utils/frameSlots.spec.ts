import { describe, expect, it } from 'vitest'
import { assignFrameSlots, frameSlotCount, frameWindow } from './frameSlots'

describe('frameSlotCount', () => {
  it.each([
    [12, 2, 5],
    [3, 2, 3],
    [5, 2, 5],
    [12, 0, 1],
    [0, 2, 0],
  ])('%d frames with preload %d need %d slots', (count, preload, slots) => {
    expect(frameSlotCount(count, preload)).toBe(slots)
  })
})

describe('frameWindow', () => {
  it('puts the current frame first and then the nearest on each side', () => {
    expect(frameWindow(5, 12, 2)).toEqual([5, 6, 4, 7, 3])
  })

  it('goes around the ends, as the playback loops', () => {
    expect(frameWindow(0, 12, 2)).toEqual([0, 1, 11, 2, 10])
    expect(frameWindow(11, 12, 1)).toEqual([11, 0, 10])
  })

  it('lists every frame once when they all fit', () => {
    expect(frameWindow(1, 3, 2)).toEqual([1, 2, 0])
  })

  it('wraps an index out of range, and is empty without frames', () => {
    expect(frameWindow(13, 12, 0)).toEqual([1])
    expect(frameWindow(-1, 12, 0)).toEqual([11])
    expect(frameWindow(0, 0, 2)).toEqual([])
  })
})

describe('assignFrameSlots', () => {
  it('fills empty slots with the window', () => {
    expect(assignFrameSlots([null, null, null], [5, 6, 4])).toEqual([5, 6, 4])
  })

  it('keeps the loaded frames in their slots and loads the new one in the freed slot', () => {
    // Avanzar de 5 a 6: sale el 4 y entra el 7, en el hueco del 4.
    expect(assignFrameSlots([5, 6, 4], frameWindow(6, 12, 1))).toEqual([5, 6, 7])
  })

  it('never puts the same frame in two slots, also across the end of the loop', () => {
    let slots: (number | null)[] = [null, null, null, null, null]
    for (let step = 0; step < 30; step++) {
      const window = frameWindow(step, 12, 2)
      slots = assignFrameSlots(slots, window)
      expect(new Set(slots).size).toBe(slots.length)
      expect([...slots].sort()).toEqual([...window].sort())
    }
  })

  it('reloads every slot after a jump far away', () => {
    expect(assignFrameSlots([0, 1, 11], frameWindow(6, 12, 1))).toEqual([6, 7, 5])
  })
})
