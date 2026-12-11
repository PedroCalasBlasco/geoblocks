import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

/** Cada test carga el módulo de nuevo: el aviso es uno por página y no se debe arrastrar. */
async function loadModule() {
  vi.resetModules()
  return import('./engineCss')
}

/** Simula que la página cargó el CSS del motor con su regla de posición. */
function addEngineRule(className: string): void {
  const style = document.createElement('style')
  style.textContent = `.${className} { position: absolute; }`
  document.head.appendChild(style)
}

let container: HTMLDivElement

beforeEach(() => {
  container = document.createElement('div')
  document.body.appendChild(container)
})

afterEach(() => {
  document.head.innerHTML = ''
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

describe('hasEngineCss', () => {
  it.each(['leaflet', 'maplibre'] as const)('is false without the %s CSS', async (engine) => {
    const { hasEngineCss } = await loadModule()
    expect(hasEngineCss(container, engine)).toBe(false)
  })

  it.each([
    ['leaflet', 'leaflet-pane'],
    ['maplibre', 'maplibregl-canvas'],
  ] as const)('is true when the %s CSS positions .%s', async (engine, className) => {
    const { hasEngineCss } = await loadModule()
    addEngineRule(className)
    expect(hasEngineCss(container, engine)).toBe(true)
  })

  it('does not detect one engine with the CSS of the other', async () => {
    const { hasEngineCss } = await loadModule()
    addEngineRule('leaflet-pane')
    expect(hasEngineCss(container, 'maplibre')).toBe(false)
  })

  it('leaves the container as it was', async () => {
    const { hasEngineCss } = await loadModule()
    hasEngineCss(container, 'leaflet')
    expect(container.childElementCount).toBe(0)
  })
})

describe('warnIfEngineCssMissing', () => {
  it('warns once per engine with the import the project needs', async () => {
    const { warnIfEngineCssMissing } = await loadModule()
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    warnIfEngineCssMissing(container, 'leaflet')
    warnIfEngineCssMissing(container, 'leaflet')
    warnIfEngineCssMissing(container, 'maplibre')
    expect(warn).toHaveBeenCalledTimes(2)
    expect(warn.mock.calls[0]?.[0]).toContain("(main.ts): 'leaflet/dist/leaflet.css'")
    expect(warn.mock.calls[1]?.[0]).toContain("(main.ts): 'maplibre-gl/dist/maplibre-gl.css'")
  })

  it('stays quiet when the CSS is loaded', async () => {
    const { warnIfEngineCssMissing } = await loadModule()
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    addEngineRule('leaflet-pane')
    warnIfEngineCssMissing(container, 'leaflet')
    expect(warn).not.toHaveBeenCalled()
  })
})
