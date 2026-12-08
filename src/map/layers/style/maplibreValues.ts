import type { ExpressionSpecification } from 'maplibre-gl'
import type { StyleValue } from '@/map/types/style'
import {
  isStyleInterpolate,
  isStyleMatch,
  isStyleSteps,
  isStyleZoom,
} from '@/map/utils/styleExpressions'

/**
 * Traducción de los valores del estilo (fijos, por dato o por zoom) a
 * expresiones de MapLibre, común a las capas de geometría y a las etiquetas.
 */

/**
 * Valor de una propiedad de `paint`: fijo o una expresión. Las capas se tipan
 * como `LayerSpecification` al final (`as unknown as`): sus expresiones se
 * construyen a partir del estilo y TypeScript no puede seguir qué tipo da
 * cada una; los tests comprueban la forma de cada traducción.
 */
export type PaintValue = number | string | ExpressionSpecification

/**
 * Traduce un valor del estilo a una expresión de MapLibre.
 *
 * `transform` envuelve el resultado (p. ej. para multiplicarlo por la
 * opacidad de la capa o agrandarlo si está seleccionado). MapLibre solo admite
 * `['zoom']` como entrada de un `interpolate` de primer nivel, así que en los
 * valores por zoom se aplica a cada parada en vez de a todo el valor.
 *
 * @param value - Valor del estilo, ya resuelto.
 * @param transform - Qué hacer con el resultado.
 */
export function toMaplibreValue<T extends number | string>(
  value: StyleValue<T>,
  transform: (value: PaintValue) => PaintValue = (output) => output,
): PaintValue {
  if (typeof value === 'object' && isStyleZoom(value)) {
    const stops = value.zoom.flatMap(([zoom, output]) => [zoom, transform(output)])
    return ['interpolate', ['linear'], ['zoom'], ...stops] as ExpressionSpecification
  }
  return transform(dataValue(value))
}

/**
 * Un valor que no depende del zoom, como expresión. `output` envuelve cada
 * resultado (p. ej. con `to-color`).
 */
export function dataValue<T extends number | string>(
  value: StyleValue<T>,
  output: (value: T) => unknown = (value) => value,
): PaintValue {
  if (typeof value !== 'object') return output(value) as PaintValue
  const fallback = output(
    isStyleInterpolate(value) ? firstStop(value.interpolate) : defaultOf(value),
  )
  if (isStyleMatch(value)) {
    const pairs = Object.entries(value.match).flatMap(([key, result]) => [key, output(result)])
    if (pairs.length === 0) return fallback as PaintValue
    return [
      'match',
      ['to-string', ['get', value.property]],
      ...pairs,
      fallback,
    ] as ExpressionSpecification
  }
  if (isStyleSteps(value)) {
    if (value.steps.length === 0) return fallback as PaintValue
    const stops = value.steps.flatMap(([threshold, result]) => [threshold, output(result)])
    const step = ['step', ['get', value.property], fallback, ...stops]
    return ifNumber(value.property, step as ExpressionSpecification, fallback as PaintValue)
  }
  if (isStyleInterpolate(value)) {
    const stops = value.interpolate.flatMap(([input, result]) => [input, output(result)])
    const ramp = ['interpolate', ['linear'], ['get', value.property], ...stops]
    return ifNumber(value.property, ramp as ExpressionSpecification, fallback as PaintValue)
  }
  throw new Error('Un valor por zoom solo puede ir en el primer nivel.')
}

function firstStop<T>(stops: [number, T][]): T {
  const [first] = stops
  if (!first) throw new Error('Una rampa del estilo necesita al menos una parada.')
  return first[1]
}

function defaultOf<T extends number | string>(value: StyleValue<T>): T {
  if (typeof value === 'object' && (isStyleMatch(value) || isStyleSteps(value))) {
    return value.default
  }
  throw new Error('Un valor por zoom solo puede ir en el primer nivel.')
}

/** El valor si la propiedad es un número; si falta o no lo es, `otherwise` (como en Leaflet). */
function ifNumber(
  property: string,
  expression: ExpressionSpecification,
  otherwise: PaintValue,
): ExpressionSpecification {
  return [
    'case',
    ['==', ['typeof', ['get', property]], 'number'],
    expression,
    otherwise,
  ] as ExpressionSpecification
}

/**
 * Un color como texto (`rgba(...)`), para el id de la imagen. En una rampa,
 * MapLibre solo interpola colores: cada parada se convierte antes con `to-color`.
 */
export function colorText(value: StyleValue<string>): ExpressionSpecification {
  return [
    'to-string',
    dataValue(value, (output) => ['to-color', output]),
  ] as ExpressionSpecification
}
