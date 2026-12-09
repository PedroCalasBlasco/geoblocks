import { vi } from 'vitest'

/**
 * Contexto 2D falso para los tests de las partículas, las crestas y los símbolos (jsdom no
 * tiene canvas): apunta lo que se le pide, y en `strokes` el color de cada trazo (y en `strokeAlphas` su opacidad).
 */
export function fakeContext() {
  const context = {
    globalCompositeOperation: 'source-over',
    globalAlpha: 1,
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'butt',
    setTransform: vi.fn(),
    clearRect: vi.fn(),
    fillRect: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    stroke: vi.fn(),
    fill: vi.fn(),
    closePath: vi.fn(),
    arc: vi.fn(),
    lineJoin: 'miter',
    imageSmoothingEnabled: false,
    createImageData: vi.fn((width: number, height: number) => ({
      width,
      height,
      data: new Uint8ClampedArray(width * height * 4),
    })),
    putImageData: vi.fn(),
    drawImage: vi.fn(),
    strokes: [] as string[],
    /** La opacidad de cada trazo, en el mismo orden que `strokes`. */
    strokeAlphas: [] as number[],
  }
  context.stroke.mockImplementation(() => {
    context.strokes.push(context.strokeStyle)
    context.strokeAlphas.push(context.globalAlpha)
  })
  return context
}

/** Hace que todo `<canvas>` devuelva un contexto falso; devuelve el último creado. */
export function stubCanvasContext() {
  const contexts: ReturnType<typeof fakeContext>[] = []
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => {
    const context = fakeContext()
    contexts.push(context)
    return context as unknown as CanvasRenderingContext2D
  })
  return { last: () => contexts.at(-1) }
}
