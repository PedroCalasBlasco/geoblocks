/**
 * Tramas para los rellenos, comunes a las gráficas (cada serie rellena lleva
 * una, además de su color) y a los mapas (`PolygonStyle.pattern`): así se
 * distinguen sin depender del color (daltonismo, impresión en B/N). Todos los
 * motores pintan la misma tesela, así que se ven iguales.
 */

/** Tramas, en el orden en que se asignan a las series rellenas. */
export const PATTERN_KINDS = [
  'diagonal',
  'dots',
  'diagonal-reverse',
  'horizontal',
  'vertical',
  'grid',
] as const

/** Una trama. */
export type PatternKind = (typeof PATTERN_KINDS)[number]

/** Colores de una tesela: el fondo y la trama. */
export interface PatternColors {
  background: string
  stroke: string
}

/** Lado de la tesela, en px. */
export const PATTERN_SIZE = 10

/** Grosor de las líneas de la trama, en px. */
const PATTERN_LINE_WIDTH = 1.5
/** Radio de los puntos de la trama, en px. */
const PATTERN_DOT_RADIUS = 1.8

/** Lo que se dibuja de una trama: líneas `[x1, y1, x2, y2]` y puntos `[cx, cy, r]`. */
export interface PatternShapes {
  lines: [number, number, number, number][]
  dots: [number, number, number][]
}

/**
 * Las líneas y los puntos de una trama en su tesela, los mismos en canvas y
 * en SVG. Las diagonales llevan sus trozos de esquina para que la tesela case
 * con sus vecinas.
 *
 * @param kind - La trama.
 */
export function patternShapes(kind: PatternKind): PatternShapes {
  const s = PATTERN_SIZE
  const half = s / 2
  switch (kind) {
    case 'diagonal':
      return {
        lines: [
          [0, s, s, 0],
          [-half, half, half, -half],
          [half, s * 1.5, s * 1.5, half],
        ],
        dots: [],
      }
    case 'diagonal-reverse':
      return {
        lines: [
          [0, 0, s, s],
          [-half, half, half, s * 1.5],
          [half, -half, s * 1.5, half],
        ],
        dots: [],
      }
    case 'horizontal':
      return { lines: [[0, half, s, half]], dots: [] }
    case 'vertical':
      return { lines: [[half, 0, half, s]], dots: [] }
    case 'grid':
      return {
        lines: [
          [0, half, s, half],
          [half, 0, half, s],
        ],
        dots: [],
      }
    case 'dots':
      return { lines: [], dots: [[half, half, PATTERN_DOT_RADIUS]] }
  }
}

/** Dibuja la trama `kind` en una tesela de `PATTERN_SIZE` × `PATTERN_SIZE` (ya escalada). */
export function drawPattern(
  ctx: CanvasRenderingContext2D,
  kind: PatternKind,
  colors: PatternColors,
): void {
  const s = PATTERN_SIZE
  ctx.clearRect(0, 0, s, s)
  ctx.fillStyle = colors.background
  ctx.fillRect(0, 0, s, s)
  ctx.strokeStyle = colors.stroke
  ctx.fillStyle = colors.stroke
  ctx.lineWidth = PATTERN_LINE_WIDTH
  ctx.lineCap = 'square'
  const { lines, dots } = patternShapes(kind)
  for (const [x1, y1, x2, y2] of lines) {
    ctx.beginPath()
    ctx.moveTo(x1, y1)
    ctx.lineTo(x2, y2)
    ctx.stroke()
  }
  for (const [cx, cy, r] of dots) {
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, Math.PI * 2)
    ctx.fill()
  }
}

/**
 * La trama como elemento `<pattern>` de SVG (para el renderer SVG de Leaflet),
 * con la misma tesela que {@link drawPattern}.
 *
 * @param id - Id del elemento, al que apunta `fill="url(#id)"`.
 * @param kind - La trama.
 * @param colors - Fondo y trama.
 * @returns El marcado del elemento.
 */
export function patternSvg(id: string, kind: PatternKind, colors: PatternColors): string {
  const s = PATTERN_SIZE
  const { lines, dots } = patternShapes(kind)
  const stroke = escapeAttribute(colors.stroke)
  const parts = [
    `<rect width="${s}" height="${s}" fill="${escapeAttribute(colors.background)}"/>`,
    ...lines.map(
      ([x1, y1, x2, y2]) =>
        `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" ` +
        `stroke-width="${PATTERN_LINE_WIDTH}" stroke-linecap="square"/>`,
    ),
    ...dots.map(([cx, cy, r]) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${stroke}"/>`),
  ]
  return (
    `<pattern id="${escapeAttribute(id)}" patternUnits="userSpaceOnUse" ` +
    `width="${s}" height="${s}">${parts.join('')}</pattern>`
  )
}

function escapeAttribute(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
}

const tiles = new Map<string, HTMLCanvasElement | null>()

/**
 * Tesela del patrón como canvas (cacheada), o `null` si no se puede dibujar
 * (sin canvas, p. ej. en tests con jsdom): entonces se rellena con el color liso.
 *
 * @param scale Píxeles por px CSS (2 = nítida en pantallas de alta densidad).
 */
export function patternTile(
  kind: PatternKind,
  colors: PatternColors,
  scale = 1,
): HTMLCanvasElement | null {
  const key = `${kind}|${colors.background}|${colors.stroke}|${scale}`
  // La caché también guarda `null` (sin canvas): por eso `has` y no comprobar el valor.
  if (tiles.has(key)) return tiles.get(key) ?? null
  let tile: HTMLCanvasElement | null = null
  try {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = PATTERN_SIZE * scale
    const ctx = canvas.getContext('2d')
    if (ctx) {
      ctx.scale(scale, scale)
      drawPattern(ctx, kind, colors)
      tile = canvas
    }
  } catch {
    tile = null
  }
  tiles.set(key, tile)
  return tile
}

/** La tesela como data URL (para SVG, CSS y ApexCharts), o `null` si no se puede dibujar. */
export function patternDataUrl(kind: PatternKind, colors: PatternColors, scale = 1): string | null {
  try {
    return patternTile(kind, colors, scale)?.toDataURL('image/png') ?? null
  } catch {
    return null
  }
}
