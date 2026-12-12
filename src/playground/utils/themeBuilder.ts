import { contrastRatio } from '@/core/utils/contrast'
/** Tema ya resuelto: claro u oscuro. */
export type ResolvedThemeMode = 'light' | 'dark'

/** Lo que se elige en el editor de tema de la página "Tokens de diseño". */
export interface ThemeDraft {
  /** Color principal en tema claro, en hex. */
  primaryLight: string
  /** Color principal en tema oscuro, en hex. */
  primaryDark: string
  /** Radio de las esquinas, en px. */
  radius: number
  /** `font-family` de CSS; vacío, la de la librería. */
  fontFamily: string
}

/** Los valores de `tokens.css`: de partida, no hay nada que cambiar. */
export const DEFAULT_THEME_DRAFT: ThemeDraft = {
  primaryLight: '#2563eb',
  primaryDark: '#60a5fa',
  radius: 8,
  fontFamily: '',
}

/** Superficie de cada tema (`--gb-color-surface`), para medir el contraste del color principal. */
const SURFACES: Record<ResolvedThemeMode, string> = { light: '#ffffff', dark: '#1e293b' }
/** Texto que puede ir sobre el color principal (los dos valores de `--gb-color-primary-contrast`). */
const LIGHT_TEXT = '#ffffff'
const DARK_TEXT = '#0f172a'

/** Contraste mínimo de una marca o un icono contra su fondo (WCAG AA). */
export const MIN_MARK_CONTRAST = 3

/** El texto que mejor se lee sobre un color: blanco o casi negro. */
function textOver(color: string): string {
  return contrastRatio(LIGHT_TEXT, color) >= contrastRatio(DARK_TEXT, color)
    ? LIGHT_TEXT
    : DARK_TEXT
}

/**
 * Contraste del color principal contra la superficie de un tema.
 *
 * @param draft Lo elegido en el editor.
 * @param mode Tema en el que se mide.
 * @returns Razón de contraste WCAG (1 a 21).
 */
export function primaryContrast(draft: ThemeDraft, mode: ResolvedThemeMode): number {
  return contrastRatio(mode === 'dark' ? draft.primaryDark : draft.primaryLight, SURFACES[mode])
}

/**
 * Tokens que hay que sobreescribir para lo elegido: solo los que cambian
 * respecto a los de la librería.
 *
 * @param draft Lo elegido en el editor.
 * @returns Nombre del token → valor CSS.
 */
export function buildThemeTokens(draft: ThemeDraft): Record<string, string> {
  const { primaryLight, primaryDark, radius } = draft
  const base = DEFAULT_THEME_DRAFT
  const tokens: Record<string, string> = {}
  if (primaryLight !== base.primaryLight || primaryDark !== base.primaryDark) {
    tokens['--gb-color-primary'] = `light-dark(${primaryLight}, ${primaryDark})`
  }
  const [onLight, onDark] = [textOver(primaryLight), textOver(primaryDark)]
  if (onLight !== LIGHT_TEXT || onDark !== DARK_TEXT) {
    tokens['--gb-color-primary-contrast'] = `light-dark(${onLight}, ${onDark})`
  }
  if (radius !== base.radius) tokens['--gb-radius'] = `${radius}px`
  // Sin lo que cerraría la declaración: se copia tal cual a un archivo CSS.
  const fontFamily = draft.fontFamily.replace(/[;{}]/g, '').trim()
  if (fontFamily) tokens['--gb-font-family'] = fontFamily
  return tokens
}

/**
 * El `theme.css` listo para copiar.
 *
 * @param tokens Los de {@link buildThemeTokens}.
 * @returns Una regla `:root`, o un comentario si no hay nada que cambiar.
 */
export function buildThemeCss(tokens: Record<string, string>): string {
  const lines = Object.entries(tokens).map(([name, value]) => `  ${name}: ${value};`)
  if (lines.length === 0) return '/* Cambia algo en el editor y aquí saldrá el CSS. */'
  return `:root {\n${lines.join('\n')}\n}`
}
