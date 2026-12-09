import { describe, expect, it } from 'vitest'
import { MinHeap } from './minHeap'

function drain(heap: MinHeap): [number, number][] {
  const out: [number, number][] = []
  for (let next = heap.pop(); next; next = heap.pop()) out.push(next)
  return out
}

describe('MinHeap', () => {
  it('is empty at first and pops null', () => {
    const heap = new MinHeap()
    expect(heap.size).toBe(0)
    expect(heap.pop()).toBeNull()
  })

  it('pops the ids in ascending order of their keys', () => {
    const heap = new MinHeap()
    const keys = [5, 1, 9, 3, 7, 2, 8, 0, 6, 4]
    keys.forEach((key, id) => heap.push(id, key))
    expect(heap.size).toBe(keys.length)
    expect(drain(heap).map(([, key]) => key)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9])
    expect(heap.size).toBe(0)
  })

  it('returns each id with its own key', () => {
    const heap = new MinHeap()
    heap.push(10, 2.5)
    heap.push(20, -1)
    expect(drain(heap)).toEqual([
      [20, -1],
      [10, 2.5],
    ])
  })

  it('keeps repeated ids, so the caller can skip the stale ones', () => {
    const heap = new MinHeap()
    heap.push(1, 5)
    heap.push(1, 3)
    expect(drain(heap)).toEqual([
      [1, 3],
      [1, 5],
    ])
  })

  it('stays ordered when pushing between pops', () => {
    const heap = new MinHeap()
    heap.push(0, 4)
    heap.push(1, 2)
    expect(heap.pop()).toEqual([1, 2])
    heap.push(2, 1)
    heap.push(3, 6)
    expect(drain(heap).map(([id]) => id)).toEqual([2, 0, 3])
  })
})
