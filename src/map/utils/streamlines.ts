/**
 * Líneas de corriente repartidas a la misma distancia unas de otras (Jobard
 * y Lefer, 1997), en píxeles de la vista y sin canvas. Cada línea se traza
 * hacia atrás y hacia delante desde una semilla con pasos de Runge-Kutta de
 * orden 2 y se para al salir de la vista, al quedarse sin campo o al
 * acercarse a menos de `spacing / 2` de otra línea (o de sí misma, en un
 * remolino). Las semillas nuevas se toman a `spacing` a los dos lados de las
 * líneas ya trazadas; cuando se acaban, de una rejilla que cubre la vista.
 */

/** Dirección unitaria en pantalla (y hacia abajo) y módulo en un punto, o `null` sin campo. */
export type StreamlineSampler = (x: number, y: number) => [number, number, number] | null

/** Un punto de una línea, con el módulo del campo en él. */
export interface StreamlinePoint {
  x: number
  y: number
  value: number
}

/** Qué cubrir y cada cuánto. */
export interface StreamlineOptions {
  width: number
  height: number
  /** Píxeles entre dos líneas. */
  spacing: number
}

/** Píxeles de cada paso. */
const STEP = 1.5
/** Fracción de `spacing` a la que se para una línea al acercarse a otra. */
const STOP_RATIO = 0.5
/** Pasos propios que no cuentan al buscar si una línea se cierra sobre sí misma. */
const SELF_SKIP = 12
/** Puntos mínimos de una línea: las más cortas no se guardan. */
const MIN_POINTS = 8
/** Pasos máximos de cada mitad: corta los ciclos que no llegan a cerrarse. */
const MAX_STEPS = 4000
/** Cada cuántos puntos de una línea se prueban semillas a sus lados. */
const SEED_EVERY = 6

/** Traza líneas guardando sus puntos para que las siguientes se aparten. */
interface StreamlineTracer {
  /** La línea que pasa por una semilla, o `null` si cae fuera, sin campo, cerca de otra o es corta. */
  lineFrom: (x: number, y: number, line: number) => StreamlinePoint[] | null
}

interface StoredPoint {
  x: number
  y: number
  line: number
  order: number
}

/**
 * Traza las líneas de corriente de una vista.
 *
 * @param sample - El campo en cada punto de la vista.
 * @param options - El tamaño de la vista y la separación entre líneas.
 * @returns Las líneas, cada una como sus puntos en el sentido del campo.
 */
export function traceStreamlines(
  sample: StreamlineSampler,
  options: StreamlineOptions,
): StreamlinePoint[][] {
  const tracer = createTracer(sample, options)
  const queue: StreamlinePoint[][] = []
  const lines: StreamlinePoint[][] = []
  function seed(x: number, y: number): void {
    const line = tracer.lineFrom(x, y, lines.length)
    if (!line) return
    lines.push(line)
    queue.push(line)
  }
  seed(options.width / 2, options.height / 2)
  const grid = seedGrid(options)
  let next = 0
  while (queue.length > 0 || next < grid.length) {
    const line = queue.shift()
    if (line) seedBeside(line, sample, options.spacing, seed)
    else {
      const [x, y] = grid[next++] ?? [0, 0]
      seed(x, y)
    }
  }
  return lines
}

/** Prueba semillas a `spacing` a los dos lados de una línea, cada pocos puntos. */
function seedBeside(
  line: StreamlinePoint[],
  sample: StreamlineSampler,
  spacing: number,
  seed: (x: number, y: number) => void,
): void {
  for (let index = 0; index < line.length; index += SEED_EVERY) {
    const point = line[index]
    const direction = point ? sample(point.x, point.y) : null
    if (!point || !direction) continue
    const [dx, dy] = direction
    seed(point.x - dy * spacing, point.y + dx * spacing)
    seed(point.x + dy * spacing, point.y - dx * spacing)
  }
}

function seedGrid({ width, height, spacing }: StreamlineOptions): [number, number][] {
  const seeds: [number, number][] = []
  for (let y = spacing / 2; y < height; y += spacing) {
    for (let x = spacing / 2; x < width; x += spacing) seeds.push([x, y])
  }
  return seeds
}

/** Las líneas ya trazadas, en cubos de `spacing` para buscar vecinas deprisa, y cómo trazar más. */
function createTracer(sample: StreamlineSampler, options: StreamlineOptions): StreamlineTracer {
  const { width, height, spacing } = options
  const columns = Math.max(1, Math.ceil(width / spacing))
  const rows = Math.max(1, Math.ceil(height / spacing))
  const buckets: StoredPoint[][] = Array.from({ length: columns * rows }, () => [])
  const stop = spacing * STOP_RATIO

  function store(point: StoredPoint): void {
    const column = Math.floor(point.x / spacing)
    const row = Math.floor(point.y / spacing)
    if (column < 0 || row < 0 || column >= columns || row >= rows) return
    buckets[row * columns + column]?.push(point)
  }

  /** Si hay un punto a menos de `distance`, sin contar los últimos de la línea que se traza. */
  function isNear(x: number, y: number, distance: number, line: number, order: number): boolean {
    const column = Math.floor(x / spacing)
    const row = Math.floor(y / spacing)
    for (let r = row - 1; r <= row + 1; r++) {
      for (let c = column - 1; c <= column + 1; c++) {
        if (r < 0 || c < 0 || r >= rows || c >= columns) continue
        for (const point of buckets[r * columns + c] ?? []) {
          if (point.line === line && Math.abs(point.order - order) <= SELF_SKIP) continue
          if ((point.x - x) ** 2 + (point.y - y) ** 2 < distance * distance) return true
        }
      }
    }
    return false
  }

  function step(x: number, y: number, sign: number): [number, number, number] | null {
    const first = sample(x, y)
    if (!first) return null
    const middle = sample(x + (sign * first[0] * STEP) / 2, y + (sign * first[1] * STEP) / 2)
    if (!middle) return null
    return [x + sign * middle[0] * STEP, y + sign * middle[1] * STEP, middle[2]]
  }

  /** Media línea desde la semilla; los puntos se guardan según se trazan, para verse a sí misma. */
  function half(x0: number, y0: number, sign: number, line: number): StreamlinePoint[] {
    const points: StreamlinePoint[] = []
    let x = x0
    let y = y0
    for (let count = 1; count <= MAX_STEPS; count++) {
      const next = step(x, y, sign)
      if (!next) break
      ;[x, y] = next
      if (x < 0 || y < 0 || x >= width || y >= height) break
      const order = sign * count
      if (isNear(x, y, stop, line, order)) break
      points.push({ x, y, value: next[2] })
      store({ x, y, line, order })
    }
    return points
  }

  function lineFrom(x: number, y: number, line: number): StreamlinePoint[] | null {
    if (x < 0 || y < 0 || x >= width || y >= height) return null
    const start = sample(x, y)
    if (!start || isNear(x, y, spacing, -1, 0)) return null
    store({ x, y, line, order: 0 })
    const backward = half(x, y, -1, line).reverse()
    const forward = half(x, y, 1, line)
    const points = [...backward, { x, y, value: start[2] }, ...forward]
    // Una línea demasiado corta se queda en los cubos: es poca cosa y aparta a las demás igual.
    return points.length >= MIN_POINTS ? points : null
  }

  return { lineFrom }
}
