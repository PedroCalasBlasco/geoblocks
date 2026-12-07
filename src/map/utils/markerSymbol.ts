import { isSvgPath } from '@/core/composables/useIcons'
import type { IconResolver } from '@/core/types/icon'
import type { LegendSymbol } from '@/map/types/legend'
import type { MarkerAnchor, MarkerShape } from '@/map/types/style'

/**
 * Geometría y dibujo de los marcadores de `LayerStyle` (una forma con un icono
 * dentro, o solo un icono), comunes a los dos motores, la leyenda y el
 * playground. Leaflet los pinta como SVG (`markerSvg`) y MapLibre como imagen
 * (`drawMarker`) a partir del mismo `MarkerSymbol`, así que salen iguales.
 *
 * La caja del marcador está centrada en su ancla (la punta del pin o el
 * centro): así los dos motores lo colocan y lo giran con el ancla en el
 * centro de la imagen, sin desplazamientos que dependan del borde.
 */

/** Forma del marcador; `'none'` es un icono suelto. */
export type MarkerSymbolShape = MarkerShape | 'none'

/** Un marcador con todo resuelto: lo que hace falta para dibujarlo. */
export interface MarkerSymbol {
  shape: MarkerSymbolShape
  /** Ancho de la forma (o del icono, sin forma), en píxeles. */
  size: number
  color: string
  strokeColor: string
  /** Grosor del borde, en píxeles. Con 0, sin borde. */
  strokeWidth: number
  /** Trazado SVG de 24 × 24 del icono; vacío, sin icono. */
  icon: string
  /** Color del icono dentro de la forma (sin forma, el icono usa `color`). */
  iconColor: string
  anchor: MarkerAnchor
  /** Color del brillo del elemento seleccionado; vacío, sin brillo. */
  glow: string
}

/** Dónde va cada parte del marcador dentro de su caja. */
export interface MarkerGeometry {
  /** Ancho y alto de la caja, en píxeles enteros. El ancla está en su centro. */
  width: number
  height: number
  /** Trazado de la forma en coordenadas de la caja; vacío sin forma. */
  shape: string
  /** Cómo se coloca el icono de 24 × 24: desplazamiento y escala. */
  icon: { x: number; y: number; scale: number }
}

/** Brillo del elemento seleccionado: el mismo que pone GBMap con CSS en Leaflet. */
export const MARKER_GLOW = {
  /** Difuminado del brillo de color, en píxeles. */
  blur: 6,
  /** Difuminado del halo blanco que lo separa del fondo. */
  haloBlur: 1,
  haloColor: '#ffffff',
  /** Margen que se reserva alrededor para que el brillo no se corte. */
  padding: 8,
} as const

/** Prefijo de los ids de imagen de marcador en MapLibre. */
export const MARKER_IMAGE_PREFIX = 'gb-marker'

/**
 * Campos del id de imagen de un marcador, en orden. MapLibre construye el id
 * con una expresión (`concat`) y lo vuelve a leer al dibujar la imagen.
 */
export const MARKER_IMAGE_FIELDS = [
  'shape',
  'size',
  'color',
  'strokeColor',
  'strokeWidth',
  'icon',
  'iconColor',
  'anchor',
  'glow',
] as const

/** Un campo del id de imagen de un marcador. */
export type MarkerImageField = (typeof MARKER_IMAGE_FIELDS)[number]

/** Separador de los campos del id (no aparece en colores ni en claves de icono). */
export const MARKER_IMAGE_SEPARATOR = '|'

/** Lo que mide la caja del icono de origen (`@mdi/js` y compañía). */
const ICON_BOX = 24
/** Alto del pin respecto a su ancho. */
export const PIN_HEIGHT = 1.35
/** Radio de las esquinas del cuadrado, respecto a su lado. */
const SQUARE_RADIUS = 0.18
/** Lado del icono respecto al ancho de cada forma. */
const ICON_RATIO: Record<MarkerSymbolShape, number> = {
  pin: 0.6,
  circle: 0.62,
  square: 0.66,
  diamond: 0.5,
  none: 1,
}
/** Margen para el suavizado de los bordes. */
const ANTIALIAS_PADDING = 1
/** Decimales de las coordenadas de los trazados: de sobra para píxeles. */
const PATH_DECIMALS = 100
const SVG_NS = 'http://www.w3.org/2000/svg'
const SHAPES: readonly string[] = ['pin', 'circle', 'square', 'diamond', 'none']
const ANCHORS: readonly string[] = ['center', 'bottom']

/**
 * Calcula la caja del marcador y dónde va cada parte.
 *
 * @param symbol - El marcador.
 * @returns La caja (con el ancla en su centro), el trazado de la forma y la
 *   colocación del icono.
 */
export function markerGeometry(symbol: MarkerSymbol): MarkerGeometry {
  const size = symbol.size
  const shapeHeight = symbol.shape === 'pin' ? size * PIN_HEIGHT : size
  const anchorY = symbol.anchor === 'bottom' ? shapeHeight : shapeHeight / 2
  const padding =
    symbol.strokeWidth / 2 + (symbol.glow ? MARKER_GLOW.padding : 0) + ANTIALIAS_PADDING
  const halfWidth = Math.ceil(size / 2 + padding)
  const halfHeight = Math.ceil(Math.max(anchorY, shapeHeight - anchorY) + padding)
  const origin = { x: halfWidth - size / 2, y: halfHeight - anchorY }
  const side = size * ICON_RATIO[symbol.shape]
  const iconCenterY = symbol.shape === 'pin' ? size / 2 : shapeHeight / 2
  return {
    width: 2 * halfWidth,
    height: 2 * halfHeight,
    shape: shapePath(symbol.shape, size, origin),
    icon: {
      x: round(origin.x + size / 2 - side / 2),
      y: round(origin.y + iconCenterY - side / 2),
      scale: side / ICON_BOX,
    },
  }
}

/** Trazado de una forma de ancho `size`, con su esquina superior izquierda en `origin`. */
function shapePath(
  shape: MarkerSymbolShape,
  size: number,
  origin: { x: number; y: number },
): string {
  const { x, y } = origin
  const r = size / 2
  switch (shape) {
    case 'circle':
      return `M ${point(x, y + r)} ${arc(r, 1, 0, x + size, y + r)} ${arc(r, 1, 0, x, y + r)} Z`
    case 'square':
      return roundedSquare(x, y, size)
    case 'diamond':
      return `M ${point(x + r, y)} L ${point(x + size, y + r)} L ${point(x + r, y + size)} L ${point(x, y + r)} Z`
    case 'pin':
      return pinPath(x, y, size)
    default:
      return ''
  }
}

function roundedSquare(x: number, y: number, size: number): string {
  const k = size * SQUARE_RADIUS
  const end = size - k
  return [
    `M ${point(x + k, y)} H ${round(x + end)} ${arc(k, 0, 1, x + size, y + k)}`,
    `V ${round(y + end)} ${arc(k, 0, 1, x + end, y + size)}`,
    `H ${round(x + k)} ${arc(k, 0, 1, x, y + end)}`,
    `V ${round(y + k)} ${arc(k, 0, 1, x + k, y)} Z`,
  ].join(' ')
}

/**
 * Pin: una cabeza circular y dos tangentes que bajan hasta la punta. El arco
 * grande va por arriba (sentido antihorario en pantalla).
 */
function pinPath(x: number, y: number, size: number): string {
  const r = size / 2
  const center = { x: x + r, y: y + r }
  const tipY = y + size * PIN_HEIGHT
  const angle = Math.acos(r / (tipY - center.y))
  const dx = r * Math.sin(angle)
  const dy = r * Math.cos(angle)
  return (
    `M ${point(center.x, tipY)} L ${point(center.x + dx, center.y + dy)} ` +
    `${arc(r, 1, 0, center.x - dx, center.y + dy)} Z`
  )
}

function point(x: number, y: number): string {
  return `${round(x)} ${round(y)}`
}

/** Arco SVG de radio `r` hasta `(x, y)`. */
function arc(r: number, largeArc: 0 | 1, sweep: 0 | 1, x: number, y: number): string {
  return `A ${round(r)} ${round(r)} 0 ${largeArc} ${sweep} ${point(x, y)}`
}

function round(value: number): number {
  return Math.round(value * PATH_DECIMALS) / PATH_DECIMALS
}

/** Opciones de {@link markerSvg}. */
export interface MarkerSvgOptions {
  /** Escala de dibujo (p. ej. un tamaño que cambia con el zoom). @default 1 */
  scale?: number
  /** Giro en grados, en el sentido de las agujas del reloj, alrededor del ancla. @default 0 */
  rotation?: number
}

/**
 * El marcador como SVG en texto (para `L.divIcon`). Los colores y los trazados
 * se escapan: el estilo puede venir de un backend. El brillo no se dibuja:
 * en Leaflet lo pone el CSS de selección de GBMap.
 *
 * @param symbol - El marcador.
 * @param options - Escala y giro.
 * @returns Un `<svg>` del tamaño de la caja por la escala, con el ancla en su centro.
 */
export function markerSvg(symbol: MarkerSymbol, options: MarkerSvgOptions = {}): string {
  const geometry = markerGeometry(symbol)
  const scale = options.scale ?? 1
  const rotation = options.rotation ?? 0
  const { width, height } = geometry
  const parts = markerSvgParts(symbol, geometry).map(
    (part) =>
      `<path ${Object.entries(part)
        .map(([name, value]) => `${name}="${escapeXml(String(value))}"`)
        .join(' ')}/>`,
  )
  const body = rotation
    ? `<g transform="rotate(${round(rotation)} ${width / 2} ${height / 2})">${parts.join('')}</g>`
    : parts.join('')
  return (
    `<svg xmlns="${SVG_NS}" width="${round(width * scale)}" height="${round(height * scale)}" ` +
    `viewBox="0 0 ${width} ${height}" overflow="visible" aria-hidden="true">${body}</svg>`
  )
}

/** Atributos de un `<path>` del marcador, en orden de pintado. */
export type MarkerSvgPart = Record<string, string | number>

/**
 * Los `<path>` del marcador con sus atributos SVG: la forma y el icono. Lo
 * usan `markerSvg` y los componentes que lo pintan en plantilla.
 *
 * @param symbol - El marcador.
 * @param geometry - Su geometría (`markerGeometry`).
 */
export function markerSvgParts(symbol: MarkerSymbol, geometry: MarkerGeometry): MarkerSvgPart[] {
  const parts: MarkerSvgPart[] = []
  const hasStroke = symbol.strokeWidth > 0
  if (geometry.shape) {
    parts.push({
      d: geometry.shape,
      fill: symbol.color,
      ...(hasStroke ? { stroke: symbol.strokeColor, 'stroke-width': symbol.strokeWidth } : {}),
    })
  }
  if (!symbol.icon) return parts
  const { x, y, scale } = geometry.icon
  const isBare = symbol.shape === 'none'
  parts.push({
    d: symbol.icon,
    transform: `translate(${x} ${y}) scale(${round(scale * PATH_DECIMALS) / PATH_DECIMALS})`,
    fill: isBare ? symbol.color : symbol.iconColor,
    // Sin forma, el borde es el contorno del icono, por fuera (en sus unidades de 24 × 24).
    ...(isBare && hasStroke
      ? {
          stroke: symbol.strokeColor,
          'stroke-width': round(symbol.strokeWidth / scale),
          'stroke-linejoin': 'round',
          'paint-order': 'stroke',
        }
      : {}),
  })
  return parts
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/** Lo que usa `drawMarker` de un contexto de canvas 2D (para poder probarlo sin navegador). */
export type MarkerCanvasContext = Pick<
  CanvasRenderingContext2D,
  | 'save'
  | 'restore'
  | 'scale'
  | 'translate'
  | 'fill'
  | 'stroke'
  | 'fillStyle'
  | 'strokeStyle'
  | 'lineWidth'
  | 'lineJoin'
  | 'shadowColor'
  | 'shadowBlur'
>

/**
 * Dibuja el marcador en un canvas del tamaño de su caja por `pixelRatio`
 * (para la imagen de MapLibre): el brillo si lo tiene, la forma con su borde
 * y el icono.
 *
 * @param context - Contexto 2D del canvas.
 * @param symbol - El marcador.
 * @param pixelRatio - Píxeles físicos por píxel CSS.
 * @param createPath - Cómo crear un `Path2D` (inyectable en los tests).
 */
export function drawMarker(
  context: MarkerCanvasContext,
  symbol: MarkerSymbol,
  pixelRatio: number,
  createPath: (d: string) => Path2D = (d) => new Path2D(d),
): void {
  const geometry = markerGeometry(symbol)
  const shape = geometry.shape ? createPath(geometry.shape) : null
  const icon = symbol.icon ? createPath(symbol.icon) : null
  context.scale(pixelRatio, pixelRatio)
  if (symbol.glow) drawGlow(context, symbol, geometry, shape, icon, pixelRatio)
  if (shape) {
    context.fillStyle = symbol.color
    context.fill(shape)
    if (symbol.strokeWidth > 0) {
      context.strokeStyle = symbol.strokeColor
      context.lineWidth = symbol.strokeWidth
      context.stroke(shape)
    }
  }
  if (icon) drawIcon(context, symbol, geometry, icon)
}

function drawIcon(
  context: MarkerCanvasContext,
  symbol: MarkerSymbol,
  geometry: MarkerGeometry,
  icon: Path2D,
): void {
  const { x, y, scale } = geometry.icon
  const isBare = symbol.shape === 'none'
  context.save()
  context.translate(x, y)
  context.scale(scale, scale)
  if (isBare && symbol.strokeWidth > 0) {
    // Primero el contorno y encima el relleno: el borde queda por fuera, como `paint-order`.
    context.strokeStyle = symbol.strokeColor
    context.lineWidth = symbol.strokeWidth / scale
    context.lineJoin = 'round'
    context.stroke(icon)
  }
  context.fillStyle = isBare ? symbol.color : symbol.iconColor
  context.fill(icon)
  context.restore()
}

/** Brillo de color y halo blanco bajo el marcador, como el `drop-shadow` de GBMap. */
function drawGlow(
  context: MarkerCanvasContext,
  symbol: MarkerSymbol,
  geometry: MarkerGeometry,
  shape: Path2D | null,
  icon: Path2D | null,
  pixelRatio: number,
): void {
  const layers: [string, number][] = [
    [symbol.glow, MARKER_GLOW.blur],
    [MARKER_GLOW.haloColor, MARKER_GLOW.haloBlur],
  ]
  for (const [color, blur] of layers) {
    context.save()
    // `shadowBlur` no sigue la escala del contexto: va en píxeles físicos.
    context.shadowColor = color
    context.shadowBlur = blur * pixelRatio
    context.fillStyle = symbol.color
    if (shape) {
      context.fill(shape)
    } else if (icon) {
      context.translate(geometry.icon.x, geometry.icon.y)
      context.scale(geometry.icon.scale, geometry.icon.scale)
      context.fill(icon)
    }
    context.restore()
  }
}

/**
 * Clave corta y estable de un trazado de icono, para el id de imagen de
 * MapLibre (el trazado entero no cabe bien en un id).
 *
 * @param icon - Trazado SVG; vacío, sin icono.
 * @returns `''` sin icono; si no, `i` y un hash del trazado.
 */
export function markerIconKey(icon: string): string {
  if (!icon) return ''
  let hash = 5381
  for (let index = 0; index < icon.length; index++) {
    hash = ((hash << 5) + hash + icon.charCodeAt(index)) >>> 0
  }
  return `i${hash.toString(36)}`
}

/**
 * Id de imagen de un marcador, con los campos de {@link MARKER_IMAGE_FIELDS}.
 *
 * @param values - Valor de cada campo (`icon` es la clave de `markerIconKey`).
 */
export function markerImageId(values: Record<MarkerImageField, string | number>): string {
  return [MARKER_IMAGE_PREFIX, ...MARKER_IMAGE_FIELDS.map((field) => String(values[field]))].join(
    MARKER_IMAGE_SEPARATOR,
  )
}

/**
 * Lee un id de imagen de marcador.
 *
 * @param id - Id que pide MapLibre.
 * @param iconOf - Trazado de cada clave de icono.
 * @returns El marcador, o `null` si el id no es de un marcador o no se entiende.
 */
export function parseMarkerImageId(
  id: string,
  iconOf: (key: string) => string | undefined,
): MarkerSymbol | null {
  const [prefix, ...values] = id.split(MARKER_IMAGE_SEPARATOR)
  if (prefix !== MARKER_IMAGE_PREFIX || values.length !== MARKER_IMAGE_FIELDS.length) return null
  const field = Object.fromEntries(
    MARKER_IMAGE_FIELDS.map((name, index) => [name, values[index] ?? '']),
  ) as Record<MarkerImageField, string>
  const size = Number(field.size)
  const strokeWidth = Number(field.strokeWidth)
  if (!SHAPES.includes(field.shape) || !ANCHORS.includes(field.anchor)) return null
  if (!(size > 0) || !(strokeWidth >= 0)) return null
  const icon = field.icon ? iconOf(field.icon) : ''
  if (icon === undefined) return null
  return {
    shape: field.shape as MarkerSymbolShape,
    size,
    color: field.color,
    strokeColor: field.strokeColor,
    strokeWidth,
    icon,
    iconColor: field.iconColor,
    anchor: field.anchor as MarkerAnchor,
    glow: field.glow,
  }
}

/**
 * Cómo convierte GBMap el icono de un estilo en un trazado: los trazados
 * pasan tal cual y los nombres (`'mdi:waves'`) van al resolvedor de
 * `provideIcons`. Un nombre que no da un trazado (desconocido, o un
 * componente o una fuente, que no se pueden convertir en imagen) se queda sin
 * icono y avisa una vez en consola.
 *
 * @param resolver - El resolvedor de `provideIcons`, si lo hay.
 * @returns La función que convierte cada icono en un trazado (o `''`).
 */
export function createIconPathResolver(resolver?: IconResolver): (icon: string) => string {
  const warned = new Set<string>()
  return (icon) => {
    if (!icon || isSvgPath(icon)) return icon
    const resolved = resolver?.(icon)
    if (resolved && 'path' in resolved) return resolved.path
    if (!warned.has(icon)) {
      warned.add(icon)
      console.warn(
        `[GeoBlocks] El icono "${icon}" del estilo de una capa no se ha podido convertir en un ` +
          'trazado SVG: los marcadores necesitan un trazado (p. ej. de @mdi/js) o un nombre que ' +
          'provideIcons traduzca a { path }.',
      )
    }
    return ''
  }
}

/**
 * Sin GBMap (leyenda fuera del mapa, tests...), solo los trazados: los
 * nombres se quedan sin icono, sin avisar.
 */
export function keepIconPath(icon: string): string {
  return isSvgPath(icon) ? icon : ''
}

/**
 * El marcador de una fila de leyenda: anclado al centro (sin el hueco bajo el
 * pin que deja el ancla abajo) y sin brillo.
 *
 * @param symbol - Símbolo de la fila.
 * @returns El marcador, o `undefined` si la fila no es de un marcador.
 */
export function legendMarker(symbol: LegendSymbol | undefined): MarkerSymbol | undefined {
  if (symbol?.type !== 'marker') return undefined
  return {
    shape: symbol.shape ?? 'circle',
    size: symbol.size,
    color: symbol.color,
    strokeColor: symbol.strokeColor ?? 'transparent',
    strokeWidth: symbol.strokeWidth ?? 0,
    icon: symbol.icon ?? '',
    iconColor: symbol.iconColor ?? '#ffffff',
    anchor: 'center',
    glow: '',
  }
}
