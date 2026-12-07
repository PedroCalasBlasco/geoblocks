import { afterEach, describe, expect, it, vi } from 'vitest'
import { attachMinimapPointer } from './minimapPointer'

/** Minimapa de 200 × 100 en (10, 20): 1 px = 0,01°, con (0, 0) en lat 41, lng -4. */
function setup() {
  const container = document.createElement('div')
  container.getBoundingClientRect = () =>
    ({ left: 10, top: 20, width: 200, height: 100 }) as DOMRect
  const options = {
    toLatLng: ({ x, y }: { x: number; y: number }) => ({ lat: 41 - y / 100, lng: -4 + x / 100 }),
    toPoint: ({ lat, lng }: { lat: number; lng: number }) => ({
      x: (lng + 4) * 100,
      y: (41 - lat) * 100,
    }),
    // El recuadro de la vista, de (80, 30) a (120, 70), con el centro en (100, 50).
    footprint: () => [
      { x: 80, y: 30 },
      { x: 120, y: 30 },
      { x: 120, y: 70 },
      { x: 80, y: 70 },
    ],
    mainCenter: () => ({ lat: 40.5, lng: -3 }),
    moveMain: vi.fn(),
    onDragEnd: vi.fn(),
  }
  const pointer = attachMinimapPointer(container, options)
  return { container, options, pointer }
}

function fire(target: HTMLElement, type: string, x: number, y: number) {
  const event = new MouseEvent(type, { clientX: x + 10, clientY: y + 20, button: 0, bubbles: true })
  Object.defineProperty(event, 'pointerId', { value: 1 })
  target.dispatchEvent(event)
}

afterEach(() => vi.restoreAllMocks())

describe('attachMinimapPointer', () => {
  it('centers the main map where the minimap is clicked', () => {
    const { container, options } = setup()
    fire(container, 'pointerdown', 20, 10)
    fire(container, 'pointerup', 20, 10)
    expect(options.moveMain).toHaveBeenCalledWith({ lat: 40.9, lng: -3.8 }, true)
  })

  it('centers it without animation when the system asks for less motion', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    const { container, options } = setup()
    fire(container, 'pointerdown', 20, 10)
    fire(container, 'pointerup', 20, 10)
    expect(options.moveMain).toHaveBeenCalledWith({ lat: 40.9, lng: -3.8 }, false)
    vi.unstubAllGlobals()
  })

  it('moves the main map with the footprint while it is dragged', () => {
    const { container, options, pointer } = setup()
    fire(container, 'pointerdown', 100, 50)
    fire(container, 'pointermove', 130, 60)
    expect(pointer.isDragging()).toBe(true)
    // El centro empieza en el píxel (100, 50) y se mueve lo mismo que el puntero.
    expect(options.moveMain).toHaveBeenLastCalledWith({ lat: 40.4, lng: -2.7 }, false)
    expect(container.style.cursor).toBe('grabbing')
    fire(container, 'pointerup', 130, 60)
    expect(pointer.isDragging()).toBe(false)
    expect(options.onDragEnd).toHaveBeenCalledTimes(1)
    expect(options.moveMain).toHaveBeenCalledTimes(1)
  })

  it('does nothing when the background is dragged', () => {
    const { container, options } = setup()
    fire(container, 'pointerdown', 20, 10)
    fire(container, 'pointermove', 60, 40)
    fire(container, 'pointerup', 60, 40)
    expect(options.moveMain).not.toHaveBeenCalled()
    expect(options.onDragEnd).not.toHaveBeenCalled()
  })

  it('also centers the main map on a click inside the footprint', () => {
    const { container, options } = setup()
    fire(container, 'pointerdown', 100, 50)
    fire(container, 'pointerup', 100, 50)
    expect(options.moveMain).toHaveBeenCalledWith({ lat: 40.5, lng: -3 }, true)
  })

  it('shows a grab cursor over the footprint and a pointer elsewhere', () => {
    const { container } = setup()
    fire(container, 'pointermove', 100, 50)
    expect(container.style.cursor).toBe('grab')
    fire(container, 'pointermove', 10, 10)
    expect(container.style.cursor).toBe('pointer')
  })

  it('ends the drag when the browser cancels the pointer', () => {
    const { container, options } = setup()
    fire(container, 'pointerdown', 100, 50)
    fire(container, 'pointermove', 130, 60)
    fire(container, 'pointercancel', 130, 60)
    expect(options.onDragEnd).toHaveBeenCalledTimes(1)
  })

  it('stops listening when destroyed', () => {
    const { container, options, pointer } = setup()
    pointer.destroy()
    fire(container, 'pointerdown', 20, 10)
    fire(container, 'pointerup', 20, 10)
    expect(options.moveMain).not.toHaveBeenCalled()
  })
})
