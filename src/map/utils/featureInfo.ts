import type { MeasureUnit } from '@/core/utils/format'
import type {
  FeatureInfoField,
  FeatureInfoFieldType,
  FeatureInfoRow,
} from '@/map/types/FeatureInfoProps'
import type { FeatureSelectedEvent, GeoJsonGeometry } from '@/map/types/layers'
import type { MapGraphic, MapGraphicGeometry, MapGraphicStyle } from '@/map/types/map'

/**
 * Lógica pura de `GBMapFeatureInfo`: qué atributos enseñar, el título, cómo
 * se escribe cada valor y los gráficos del resaltado.
 */

/** Atributos que hacen de título si no se dice cuál, por orden. */
export const DEFAULT_TITLE_KEYS = ['name', 'nombre', 'title', 'titulo', 'label']
/** Fecha ISO sin hora (`2026-10-18`). */
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/
/** Fecha ISO con hora (`2026-10-18T06:00`, con segundos y zona opcionales). */
const ISO_DATETIME = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?$/
/** Enlace web. */
const URL_PATTERN = /^https?:\/\/\S+$/i
/** Texto de un atributo sin valor. */
export const EMPTY_VALUE = '—'

/** Estilo del resaltado: un halo alrededor del punto, la línea más gruesa y el borde del polígono. */
const HIGHLIGHT_POINT_RADIUS = 11
const HIGHLIGHT_WEIGHT = 4
const HIGHLIGHT_POLYGON_FILL_OPACITY = 0.15
/**
 * Borde blanco bajo el resaltado, más ancho que él: lo separa del elemento
 * aunque la capa use el mismo color (el primario, por defecto, en las dos).
 */
const HIGHLIGHT_CASING_COLOR = '#ffffff'
const HIGHLIGHT_CASING_EXTRA = 4

/** Los formateadores del idioma activo (los de `useLocale`). */
export interface FeatureValueFormatters {
  formatNumber: (value: number, options?: { maximumFractionDigits?: number }) => string
  formatUnit: (
    value: number,
    unit: MeasureUnit | (string & {}),
    options?: { maximumFractionDigits?: number },
  ) => string
  formatDate: (date: Date, format: 'date' | 'datetime') => string
  /** «Sí» o «No». */
  formatBoolean: (value: boolean) => string
}

/**
 * Atributo que hace de título: `titleKey` si se da y, si no, el primero de
 * {@link DEFAULT_TITLE_KEYS} que tenga valor.
 *
 * @param properties - Atributos del elemento.
 * @param titleKey - Atributo elegido por el proyecto.
 * @returns La clave, o `undefined` si ninguno vale.
 */
export function titleKeyOf(
  properties: Record<string, unknown>,
  titleKey?: string,
): string | undefined {
  if (titleKey) return titleKey
  return DEFAULT_TITLE_KEYS.find((key) => hasValue(properties[key]))
}

/**
 * Qué atributos enseñar de un elemento: la lista de su capa (o la común) y,
 * sin lista, todos menos el que ya hace de título.
 *
 * @param event - El elemento seleccionado.
 * @param fields - La prop `fields`.
 * @param titleKey - Atributo del título, que no se repite en la lista automática.
 * @returns Los campos, en orden.
 */
export function fieldsFor(
  event: FeatureSelectedEvent,
  fields: FeatureInfoField[] | Record<string, FeatureInfoField[]> | undefined,
  titleKey: string | undefined,
): FeatureInfoField[] {
  const configured = Array.isArray(fields) ? fields : fields?.[event.layerId]
  if (configured) return configured
  return Object.keys(event.properties)
    .filter((key) => key !== titleKey)
    .map((key) => ({ key }))
}

/**
 * Los atributos de un elemento, resueltos y escritos para la tarjeta.
 *
 * @param event - El elemento seleccionado.
 * @param fields - Los campos que enseñar (de {@link fieldsFor}).
 * @param formatters - Los formateadores del idioma activo.
 * @returns Una fila por campo.
 */
export function featureRows(
  event: FeatureSelectedEvent,
  fields: FeatureInfoField[],
  formatters: FeatureValueFormatters,
): FeatureInfoRow[] {
  return fields.map((field) => {
    const value = event.properties[field.key]
    const type = resolveFieldType(field.type ?? 'auto', value)
    return {
      key: field.key,
      label: field.label ?? field.key,
      value,
      type,
      text: formatValue(value, type, field, formatters),
    }
  })
}

/**
 * El tipo con que se escribe un valor: el pedido o, con `'auto'`, el que
 * parece por su forma.
 *
 * @param type - El tipo del campo.
 * @param value - El valor.
 * @returns Un tipo concreto.
 */
export function resolveFieldType(
  type: FeatureInfoFieldType,
  value: unknown,
): Exclude<FeatureInfoFieldType, 'auto'> {
  if (type !== 'auto') return type
  if (typeof value === 'number') return 'number'
  if (value instanceof Date) return 'datetime'
  if (typeof value !== 'string') return 'text'
  if (ISO_DATE.test(value)) return 'date'
  if (ISO_DATETIME.test(value)) return 'datetime'
  if (URL_PATTERN.test(value)) return 'link'
  return 'text'
}

/**
 * Escribe un valor según su tipo, en el idioma activo.
 *
 * @param value - El valor tal cual.
 * @param type - Su tipo (ya resuelto).
 * @param field - El campo, por la unidad y los decimales.
 * @param formatters - Los formateadores del idioma activo.
 * @returns El texto, o {@link EMPTY_VALUE} si no hay valor.
 */
export function formatValue(
  value: unknown,
  type: Exclude<FeatureInfoFieldType, 'auto'>,
  field: FeatureInfoField,
  formatters: FeatureValueFormatters,
): string {
  if (!hasValue(value)) return EMPTY_VALUE
  if (typeof value === 'boolean') return formatters.formatBoolean(value)
  if (type === 'number') return formatNumberValue(value, field, formatters)
  if (type === 'date' || type === 'datetime') return formatDateValue(value, type, formatters)
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}

/**
 * Gráficos del resaltado de una geometría GeoJSON: un halo en los puntos,
 * la línea más gruesa y el borde de los polígonos, cada uno sobre un borde
 * blanco más ancho. Las geometrías múltiples dan un par por parte.
 *
 * @param geometry - La geometría del elemento (puede faltar).
 * @param color - Color concreto del resaltado.
 * @returns Los gráficos para `MapAdapter.setGraphics` (vacío si no se sabe pintar).
 */
export function highlightGraphics(geometry: GeoJsonGeometry | null, color: string): MapGraphic[] {
  return geometryParts(geometry).flatMap((part, index) => [
    {
      id: `highlight-${index}-casing`,
      geometry: part,
      style: highlightStyle(part.type, HIGHLIGHT_CASING_COLOR, true),
    },
    { id: `highlight-${index}`, geometry: part, style: highlightStyle(part.type, color, false) },
  ])
}

/** Estilo del resaltado de una parte: el borde blanco (`casing`) va debajo, sin relleno. */
function highlightStyle(
  type: MapGraphicGeometry['type'],
  color: string,
  casing: boolean,
): MapGraphicStyle {
  const weight = HIGHLIGHT_WEIGHT + (casing ? HIGHLIGHT_CASING_EXTRA : 0)
  const isFilled = type === 'Polygon' && !casing
  const style: MapGraphicStyle = {
    color,
    weight,
    fillOpacity: isFilled ? HIGHLIGHT_POLYGON_FILL_OPACITY : 0,
  }
  if (type === 'Point') style.radius = HIGHLIGHT_POINT_RADIUS
  return style
}

/** Parte una geometría GeoJSON en las simples que saben pintar los motores. */
function geometryParts(geometry: GeoJsonGeometry | null): MapGraphicGeometry[] {
  if (!geometry) return []
  const { type, coordinates } = geometry
  switch (type) {
    case 'Point':
    case 'LineString':
    case 'Polygon':
      return [{ type, coordinates } as MapGraphicGeometry]
    case 'MultiPoint':
      return (coordinates as [number, number][]).map((point) => ({
        type: 'Point',
        coordinates: point,
      }))
    case 'MultiLineString':
      return (coordinates as [number, number][][]).map((line) => ({
        type: 'LineString',
        coordinates: line,
      }))
    case 'MultiPolygon':
      return (coordinates as [number, number][][][]).map((polygon) => ({
        type: 'Polygon',
        coordinates: polygon,
      }))
    default:
      return []
  }
}

/**
 * Si un texto se puede enlazar: solo `http(s)://`. Los datos vienen de la
 * capa, y un `javascript:` en un atributo no debe acabar en un `href`.
 *
 * @param text - El texto del atributo.
 * @returns `true` si es un enlace web.
 */
export function isWebLink(text: string): boolean {
  return URL_PATTERN.test(text)
}

function hasValue(value: unknown): boolean {
  return value !== null && value !== undefined && value !== ''
}

function formatNumberValue(
  value: unknown,
  field: FeatureInfoField,
  formatters: FeatureValueFormatters,
): string {
  const number = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(number)) return String(value)
  const options =
    field.maximumFractionDigits === undefined
      ? undefined
      : { maximumFractionDigits: field.maximumFractionDigits }
  return field.unit
    ? formatters.formatUnit(number, field.unit, options)
    : formatters.formatNumber(number, options)
}

function formatDateValue(
  value: unknown,
  type: 'date' | 'datetime',
  formatters: FeatureValueFormatters,
): string {
  const date = value instanceof Date ? value : parseDate(String(value))
  if (Number.isNaN(date.getTime())) return String(value)
  return formatters.formatDate(date, type)
}

/** Una fecha sin hora es de ese día en la zona local, no la medianoche UTC (que al oeste de Greenwich es la víspera). */
function parseDate(text: string): Date {
  if (!ISO_DATE.test(text)) return new Date(text)
  const [year, month, day] = text.split('-').map(Number)
  return new Date(year ?? 0, (month ?? 1) - 1, day ?? 1)
}
