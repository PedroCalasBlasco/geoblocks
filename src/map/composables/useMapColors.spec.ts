import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, h, nextTick, ref } from 'vue'
import { provideTheme, type ThemeContext } from '@/core/composables/useTheme'
import { useMapColors, type MapColors } from './useMapColors'

/** Lo que escucha cada `matchMedia` simulado. */
const mediaListeners = new Set<() => void>()

function mockMatchMedia() {
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({
      matches: false,
      addEventListener: (_type: string, listener: () => void) => mediaListeners.add(listener),
      removeEventListener: (_type: string, listener: () => void) => mediaListeners.delete(listener),
    })),
  )
}

/** Monta un componente que usa `useMapColors`, con o sin `provideTheme` encima. */
function mountColors(withTheme: boolean) {
  mockMatchMedia()
  const onThemeChange = vi.fn()
  const container = ref<HTMLElement | null>(null)
  let colors: MapColors | undefined
  let theme: ThemeContext | undefined
  const Child = defineComponent({
    setup() {
      colors = useMapColors(container, onThemeChange)
      return () => h('div', { ref: container })
    },
  })
  const Host = defineComponent({
    setup() {
      if (withTheme) theme = provideTheme('light')
      return () => h(Child)
    },
  })
  const wrapper = mount(Host)
  if (!colors) throw new Error('Sin colores')
  return { wrapper, colors, container, onThemeChange, theme }
}

afterEach(() => {
  mediaListeners.clear()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('useMapColors', () => {
  it('resolves the colors with the map container', () => {
    const { colors, container } = mountColors(false)
    vi.spyOn(window, 'getComputedStyle').mockReturnValue({
      color: 'rgb(1, 2, 3)',
    } as CSSStyleDeclaration)
    expect(container.value).not.toBeNull()
    expect(colors.resolveColor('red')).toBe('rgb(1, 2, 3)')
  })

  it('returns the colors as they are without a container', () => {
    const { colors, container } = mountColors(false)
    container.value = null
    expect(colors.resolveColor('var(--gb-data-cat-1)')).toBe('var(--gb-data-cat-1)')
  })

  it('tells when the theme of provideTheme changes, once it is applied', async () => {
    const { theme, onThemeChange } = mountColors(true)
    theme?.setMode('dark')
    await nextTick()
    expect(onThemeChange).not.toHaveBeenCalled()
    await nextTick()
    expect(onThemeChange).toHaveBeenCalledTimes(1)
  })

  it('tells when the system theme changes', () => {
    const { onThemeChange } = mountColors(false)
    mediaListeners.forEach((listener) => listener())
    expect(onThemeChange).toHaveBeenCalledTimes(1)
  })

  it('stops listening to the system theme once unmounted', () => {
    const { wrapper } = mountColors(false)
    wrapper.unmount()
    expect(mediaListeners.size).toBe(0)
  })
})
