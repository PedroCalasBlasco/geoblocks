import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, nextTick, ref } from 'vue'
import { useMeasureDrawing, type MeasureDrawing } from './useMeasureDrawing'
import type { LatLng } from '@/map/types/map'
import type { MeasureTool } from '@/map/types/MeasureProps'

const A: LatLng = { lat: 40, lng: -4 }
const B: LatLng = { lat: 40, lng: -3.9 }
const C: LatLng = { lat: 40.1, lng: -3.9 }
const mounted: VueWrapper[] = []

function setup(initialTool: MeasureTool | null = 'line', multiple = false) {
  const tool = ref<MeasureTool | null>(initialTool)
  const onChange = vi.fn()
  const onComplete = vi.fn()
  let drawing: MeasureDrawing | undefined
  mounted.push(
    mount(
      defineComponent({
        setup() {
          drawing = useMeasureDrawing({
            tool: () => tool.value,
            multiple: () => multiple,
            isNear: (a, b) => Math.abs(a.lat - b.lat) + Math.abs(a.lng - b.lng) < 1e-4,
            onChange,
            onComplete,
          })
          return () => h('div')
        },
      }),
    ),
  )
  if (!drawing) throw new Error('useMeasureDrawing no se ejecutó')
  return { drawing, tool, onChange, onComplete }
}

afterEach(() => {
  mounted.splice(0).forEach((wrapper) => wrapper.unmount())
})

describe('useMeasureDrawing', () => {
  it('ignores points without a tool', () => {
    const { drawing } = setup(null)
    drawing.addPoint(A)
    expect(drawing.vertices.value).toEqual([])
  })

  it('measures live up to the cursor and reports each change', async () => {
    const { drawing, onChange } = setup('line')
    drawing.addPoint(A)
    drawing.moveCursor(B)
    await nextTick()
    expect(drawing.current.value?.length).toBeGreaterThan(8000)
    expect(onChange).toHaveBeenLastCalledWith(drawing.current.value)
  })

  it('ignores a point repeated by the second click of a double click', () => {
    const { drawing } = setup('line')
    drawing.addPoint(A)
    drawing.addPoint(B)
    drawing.addPoint({ lat: B.lat + 1e-6, lng: B.lng })
    expect(drawing.vertices.value).toHaveLength(2)
  })

  it('finishes a line only with two vertices, without the cursor', () => {
    const { drawing, onComplete } = setup('line')
    drawing.addPoint(A)
    expect(drawing.finish()).toBe(false)
    drawing.addPoint(B)
    drawing.moveCursor(C)
    expect(drawing.finish()).toBe(true)
    expect(onComplete).toHaveBeenCalledWith(
      expect.objectContaining({
        tool: 'line',
        geometry: expect.objectContaining({ type: 'LineString' }),
      }),
    )
    expect(onComplete.mock.calls[0]?.[0].geometry.coordinates).toHaveLength(2)
    expect(drawing.vertices.value).toEqual([])
    expect(drawing.completed.value).toHaveLength(1)
  })

  it('needs three vertices for a polygon', () => {
    const { drawing } = setup('polygon')
    drawing.addPoint(A)
    drawing.addPoint(B)
    expect(drawing.canFinish.value).toBe(false)
    drawing.addPoint(C)
    expect(drawing.finish()).toBe(true)
  })

  it.each(['rectangle', 'circle'] as const)('completes a %s with the second point', (tool) => {
    const { drawing, onComplete } = setup(tool)
    drawing.addPoint(A)
    expect(onComplete).not.toHaveBeenCalled()
    drawing.addPoint(C)
    expect(onComplete).toHaveBeenCalledWith(expect.objectContaining({ tool }))
    expect(drawing.isDrawing.value).toBe(false)
  })

  it('undoes the last vertex', () => {
    const { drawing } = setup('polygon')
    drawing.addPoint(A)
    drawing.addPoint(B)
    drawing.undo()
    expect(drawing.vertices.value).toEqual([A])
  })

  it('cancels the shape in progress and reports there is none', async () => {
    const { drawing, onChange } = setup('line')
    drawing.addPoint(A)
    drawing.moveCursor(B)
    await nextTick()
    expect(drawing.cancel()).toBe(true)
    await nextTick()
    expect(onChange).toHaveBeenLastCalledWith(null)
    expect(drawing.cancel()).toBe(false)
  })

  it('removes the previous measure when the next one starts, unless multiple', () => {
    const single = setup('circle').drawing
    single.addPoint(A)
    single.addPoint(B)
    expect(single.completed.value).toHaveLength(1)
    single.addPoint(C)
    expect(single.completed.value).toHaveLength(0)
    single.addPoint(A)
    expect(single.completed.value).toHaveLength(1)

    const many = setup('circle', true).drawing
    many.addPoint(A)
    many.addPoint(B)
    many.addPoint(C)
    many.addPoint(A)
    expect(many.completed.value).toHaveLength(2)
  })

  it('drops the shape in progress when the tool changes, keeping the measures', async () => {
    const { drawing, tool } = setup('rectangle', true)
    drawing.addPoint(A)
    drawing.addPoint(C)
    drawing.addPoint(B)
    tool.value = 'line'
    await nextTick()
    expect(drawing.vertices.value).toEqual([])
    expect(drawing.completed.value).toHaveLength(1)
  })

  it('clears everything', () => {
    const { drawing } = setup('circle')
    drawing.addPoint(A)
    drawing.addPoint(B)
    drawing.addPoint(C)
    drawing.clearAll()
    expect(drawing.completed.value).toEqual([])
    expect(drawing.vertices.value).toEqual([])
  })
})
