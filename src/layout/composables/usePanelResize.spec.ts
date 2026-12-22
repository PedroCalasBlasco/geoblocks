import { describe, expect, it, vi } from 'vitest'
import { nextTick, ref } from 'vue'
import { usePanelResize, type PanelResizeAxis } from './usePanelResize'

/** Panel dentro de un contenedor de 1000 × 600 px (jsdom no mide). */
function setup(
  axis: PanelResizeAxis,
  size?: number,
  offset = 100,
  maxSize?: (containerSize: number) => number,
) {
  const container = document.createElement('div')
  const element = document.createElement('div')
  container.append(element)
  Object.defineProperty(container, 'clientWidth', { value: 1000 })
  Object.defineProperty(container, 'clientHeight', { value: 600 })
  container.getBoundingClientRect = () => ({ right: 1000, bottom: 600 }) as DOMRect

  const propSize = ref<number | undefined>(size)
  const onChange = vi.fn()
  const resize = usePanelResize({
    axis,
    panel: ref(element),
    size: () => propSize.value,
    minSize: () => 200,
    offset: () => offset,
    maxSize,
    onChange,
  })
  return { resize, propSize, onChange }
}

function pointer(type: string, init: PointerEventInit): PointerEvent {
  // jsdom no tiene PointerEvent: un MouseEvent con pointerId basta para el composable.
  return Object.assign(new MouseEvent(type, init), { pointerId: 1 }) as PointerEvent
}

function key(name: string, shiftKey = false): KeyboardEvent {
  return new KeyboardEvent('keydown', { key: name, shiftKey, cancelable: true })
}

describe('usePanelResize', () => {
  describe('setSize', () => {
    it('clamps the size between the minimum and the space after the offset', () => {
      const { resize, onChange } = setup('x')
      resize.setSize(450.4)
      resize.setSize(50)
      resize.setSize(5000)
      expect(onChange.mock.calls).toEqual([[450], [200], [900]])
      expect(resize.currentSize.value).toBe(900)
    })

    it('measures the height on the y axis', () => {
      const { resize, onChange } = setup('y')
      resize.setSize(5000)
      expect(onChange).toHaveBeenCalledWith(500)
    })

    it('does not go past the maximum, which gets the container size', () => {
      const maxSize = vi.fn((containerSize: number) => containerSize * 0.7)
      const { resize, onChange } = setup('y', undefined, 0, maxSize)
      resize.setSize(5000)
      expect(maxSize).toHaveBeenCalledWith(600)
      expect(onChange).toHaveBeenCalledWith(420)
    })

    it('does not notify when the size does not change', () => {
      const { resize, onChange } = setup('x', 400)
      resize.setSize(400)
      expect(onChange).not.toHaveBeenCalled()
    })

    it('never goes below the space left, even if the minimum does not fit', () => {
      const { resize, onChange } = setup('x', undefined, 900)
      resize.setSize(50)
      expect(onChange).toHaveBeenCalledWith(100)
    })

    it('follows the prop when it changes', async () => {
      const { resize, propSize } = setup('x', 400)
      propSize.value = 600
      await nextTick()
      expect(resize.currentSize.value).toBe(600)
    })
  })

  describe('pointer', () => {
    it.each<[PanelResizeAxis, PointerEventInit, number]>([
      ['x', { clientX: 400 }, 600],
      ['y', { clientY: 250 }, 350],
    ])('on the %s axis, sizes the panel from the pointer to the far edge', (axis, init, size) => {
      const { resize, onChange } = setup(axis)
      resize.handlePointerDown(pointer('pointerdown', { button: 0 }))
      expect(resize.isResizing.value).toBe(true)
      resize.handlePointerMove(pointer('pointermove', init))
      resize.handlePointerUp()
      expect(onChange).toHaveBeenCalledWith(size)
      expect(resize.isResizing.value).toBe(false)
    })

    it('ignores moves without a drag and presses of other buttons', () => {
      const { resize, onChange } = setup('x')
      resize.handlePointerMove(pointer('pointermove', { clientX: 400 }))
      resize.handlePointerDown(pointer('pointerdown', { button: 2 }))
      resize.handlePointerMove(pointer('pointermove', { clientX: 400 }))
      expect(resize.isResizing.value).toBe(false)
      expect(onChange).not.toHaveBeenCalled()
    })
  })

  describe('keyboard', () => {
    it.each<[PanelResizeAxis, string, string]>([
      ['x', 'ArrowLeft', 'ArrowRight'],
      ['y', 'ArrowUp', 'ArrowDown'],
    ])('on the %s axis, %s grows and %s shrinks (×4 with Shift)', (axis, grow, shrink) => {
      const { resize, onChange } = setup(axis, 400)
      resize.handleKeydown(key(grow))
      resize.handleKeydown(key(shrink, true))
      expect(onChange.mock.calls).toEqual([[416], [352]])
    })

    it('Home goes back to the default size and End to the minimum', () => {
      const { resize, onChange } = setup('y', 400)
      resize.handleKeydown(key('End'))
      resize.handleKeydown(key('Home'))
      expect(onChange.mock.calls).toEqual([[200], [undefined]])
    })

    it('without a size, the arrows start from all the space available', () => {
      const { resize, onChange } = setup('x')
      resize.handleKeydown(key('ArrowRight'))
      expect(onChange).toHaveBeenCalledWith(884)
    })

    it('prevents the default action only for its own keys', () => {
      const { resize } = setup('x', 400)
      const own = key('ArrowLeft')
      const other = key('ArrowUp')
      resize.handleKeydown(own)
      resize.handleKeydown(other)
      expect(own.defaultPrevented).toBe(true)
      expect(other.defaultPrevented).toBe(false)
    })
  })
})
