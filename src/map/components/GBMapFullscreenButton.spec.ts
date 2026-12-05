import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, nextTick } from 'vue'
import { provideTheme } from '@/core/composables/useTheme'
import GBMapFullscreenButton from './GBMapFullscreenButton.vue'
import type { FullscreenButtonProps } from '@/map/types/FullscreenButtonProps'

const mounted: VueWrapper[] = []
let fullscreenElement: Element | null = null

/** Simula la API de pantalla completa de jsdom (que no la trae). */
function stubFullscreenApi(enabled: boolean) {
  Object.defineProperty(document, 'fullscreenEnabled', { configurable: true, value: enabled })
  Object.defineProperty(document, 'fullscreenElement', {
    configurable: true,
    get: () => fullscreenElement,
  })
  const exitFullscreen = vi.fn(async () => setFullscreenElement(null))
  Object.defineProperty(document, 'exitFullscreen', { configurable: true, value: exitFullscreen })
  return { exitFullscreen }
}

/** Lo que haría el navegador al entrar o salir: cambiar el elemento y avisar. */
function setFullscreenElement(element: Element | null) {
  fullscreenElement = element
  document.dispatchEvent(new Event('fullscreenchange'))
}

/** Monta el botón dentro de un contenedor como el de `GBMap`. */
function mountInMap(props: Partial<FullscreenButtonProps> = {}, onChanged = vi.fn()) {
  const wrapper = mount(
    defineComponent({
      setup: () => () =>
        h('div', { class: 'gb-map-container' }, [
          h(GBMapFullscreenButton, { ...props, onFullscreenChanged: onChanged }),
        ]),
    }),
    { attachTo: document.body },
  )
  mounted.push(wrapper)
  const container = wrapper.get<HTMLElement>('.gb-map-container').element
  const requestFullscreen = vi.fn(async () => setFullscreenElement(container))
  container.requestFullscreen = requestFullscreen
  const button = () => wrapper.get('button')
  return { wrapper, container, requestFullscreen, button, onChanged }
}

beforeEach(() => {
  fullscreenElement = null
})

afterEach(() => {
  mounted.splice(0).forEach((wrapper) => wrapper.unmount())
  document.body.innerHTML = ''
})

describe('GBMapFullscreenButton', () => {
  describe('render', () => {
    it('renders a labelled toggle button at the top-right', () => {
      stubFullscreenApi(true)
      const { button } = mountInMap()
      expect(button().attributes('aria-label')).toBe('Pantalla completa')
      expect(button().attributes('aria-pressed')).toBe('false')
      expect(button().classes()).toContain('gb-fullscreen--top-right')
    })

    it('applies iconColor, position and offset', () => {
      stubFullscreenApi(true)
      const { button } = mountInMap({ iconColor: '#16a34a', position: 'bottom-left', offset: 8 })
      const style = button().attributes('style')
      expect(style).toContain('--gb-fullscreen-icon: #16a34a')
      expect(style).toContain('bottom: 8px')
      expect(style).toContain('left: 8px')
    })

    it('is hidden without the browser API when windowFallback is false', () => {
      stubFullscreenApi(false)
      const { wrapper } = mountInMap({ windowFallback: false })
      expect(wrapper.find('button').exists()).toBe(false)
    })
  })

  describe('browser full screen', () => {
    it('puts the map container in full screen and back', async () => {
      const { exitFullscreen } = stubFullscreenApi(true)
      const { button, requestFullscreen, onChanged } = mountInMap()
      await button().trigger('click')
      await flushPromises()
      expect(requestFullscreen).toHaveBeenCalled()
      expect(onChanged).toHaveBeenLastCalledWith(true)
      expect(button().attributes('aria-label')).toBe('Salir de pantalla completa')
      expect(button().attributes('aria-pressed')).toBe('true')

      await button().trigger('click')
      await flushPromises()
      expect(exitFullscreen).toHaveBeenCalled()
      expect(onChanged).toHaveBeenLastCalledWith(false)
      expect(button().attributes('aria-label')).toBe('Pantalla completa')
    })

    it('follows the browser when it leaves full screen on its own', async () => {
      stubFullscreenApi(true)
      const { button, onChanged } = mountInMap()
      await button().trigger('click')
      await flushPromises()
      setFullscreenElement(null)
      await nextTick()
      expect(onChanged.mock.calls).toEqual([[true], [false]])
      expect(button().attributes('aria-pressed')).toBe('false')
    })

    it('ignores other elements going full screen', async () => {
      stubFullscreenApi(true)
      const { onChanged } = mountInMap()
      setFullscreenElement(document.body)
      await nextTick()
      expect(onChanged).not.toHaveBeenCalled()
    })

    it('uses the target prop as a selector', async () => {
      stubFullscreenApi(true)
      const page = document.createElement('section')
      page.id = 'page'
      page.requestFullscreen = vi.fn(async () => setFullscreenElement(page))
      document.body.append(page)
      const { button, requestFullscreen, onChanged } = mountInMap({ target: '#page' })
      await button().trigger('click')
      await flushPromises()
      expect(page.requestFullscreen).toHaveBeenCalled()
      expect(requestFullscreen).not.toHaveBeenCalled()
      expect(onChanged).toHaveBeenLastCalledWith(true)
    })

    it('emits fullscreen-error when the browser refuses', async () => {
      stubFullscreenApi(true)
      const error = new TypeError('not allowed')
      const onError = vi.fn()
      const { button, container, onChanged } = mountInMap({
        onFullscreenError: onError,
      } as Partial<FullscreenButtonProps>)
      container.requestFullscreen = vi.fn(async () => Promise.reject(error))
      await button().trigger('click')
      await flushPromises()
      expect(onError).toHaveBeenCalledWith(error)
      expect(onChanged).not.toHaveBeenCalled()
    })
  })

  describe('window fallback', () => {
    it('fills the window with CSS and restores the map on Escape', async () => {
      stubFullscreenApi(false)
      const { button, container, onChanged } = mountInMap()
      container.style.height = '400px'
      await button().trigger('click')
      expect(container.style.position).toBe('fixed')
      expect(document.documentElement.style.overflow).toBe('hidden')
      expect(onChanged).toHaveBeenLastCalledWith(true)
      expect(button().attributes('aria-pressed')).toBe('true')

      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
      await nextTick()
      expect(container.style.position).toBe('')
      expect(container.style.height).toBe('400px')
      expect(document.documentElement.style.overflow).toBe('')
      expect(onChanged).toHaveBeenLastCalledWith(false)
    })

    it('restores the map when unmounted in full screen', async () => {
      stubFullscreenApi(false)
      const { wrapper, button, container } = mountInMap()
      await button().trigger('click')
      wrapper.unmount()
      mounted.splice(0)
      expect(container.style.position).toBe('')
    })
  })

  describe('theme', () => {
    it('inherits provideTheme and lets the theme prop win', () => {
      stubFullscreenApi(true)
      const wrapper = mount(
        defineComponent({
          setup() {
            provideTheme('light')
            return () => h(GBMapFullscreenButton)
          },
        }),
      )
      mounted.push(wrapper)
      expect(wrapper.get('button').classes()).toContain('gb-fullscreen--light')
      expect(mountInMap({ theme: 'light' }).button().classes()).toContain('gb-fullscreen--light')
      expect(mountInMap().button().classes()).toContain('gb-fullscreen--dark')
    })
  })
})
