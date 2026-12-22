import { afterEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import { provideLocale } from '@/core/composables/useLocale'
import type { AppBottomPanelSlotProps } from '@/layout/types/AppPanelsProps'
import GBAppBottomPanel from './GBAppBottomPanel.vue'

/** Contenedor de 1000 × 600 px (jsdom no mide): el panel queda al fondo. */
function mountPanel(props: Record<string, unknown> = {}, slots: Record<string, unknown> = {}) {
  const wrapper = mount(GBAppBottomPanel, {
    props: { open: true, ...props },
    slots: { default: () => h('p', { class: 'tabla' }, 'Tabla'), ...slots },
    attachTo: document.body,
  })
  const container = wrapper.element.parentElement!
  Object.defineProperty(container, 'clientHeight', { value: 600 })
  container.getBoundingClientRect = () => ({ top: 0, bottom: 600 }) as DOMRect
  return wrapper
}

/** Panel con `v-model:open` y `v-model:collapsed` de verdad: el padre devuelve lo que emite. */
function mountControlled() {
  const open = ref(true)
  const collapsed = ref(false)
  const wrapper = mount(
    defineComponent({
      setup: () => () =>
        h(GBAppBottomPanel, {
          open: open.value,
          collapsed: collapsed.value,
          'onUpdate:open': (value: boolean) => (open.value = value),
          'onUpdate:collapsed': (value: boolean) => (collapsed.value = value),
        }),
    }),
    { attachTo: document.body },
  )
  return { wrapper, open, collapsed }
}

const panelOf = (wrapper: ReturnType<typeof mount>) => wrapper.find('.gb-app-bottom-panel')
const collapseButton = (wrapper: ReturnType<typeof mount>) => wrapper.find('[aria-expanded]')

afterEach(() => {
  document.body.innerHTML = ''
})

describe('GBAppBottomPanel', () => {
  describe('render', () => {
    it('shows the title, the content and its header buttons, with Spanish defaults', () => {
      const wrapper = mountPanel()
      expect(wrapper.attributes('aria-label')).toBe('Panel inferior')
      expect(wrapper.find('h2').text()).toBe('Panel inferior')
      expect(wrapper.find('.tabla').exists()).toBe(true)
      expect(collapseButton(wrapper).attributes('aria-label')).toBe('Plegar panel inferior')
      expect(wrapper.find('[aria-label="Cerrar panel inferior"]').exists()).toBe(true)
      expect(wrapper.classes()).toEqual(
        expect.arrayContaining(['gb-app-bottom-panel--push', 'gb-app-bottom-panel--open']),
      )
    })

    it('uses label as the title and hides the buttons on request', () => {
      const wrapper = mountPanel({ label: 'Estaciones', closeButton: false, collapsible: false })
      expect(wrapper.find('h2').text()).toBe('Estaciones')
      expect(wrapper.attributes('aria-label')).toBe('Estaciones')
      expect(wrapper.findAll('button')).toHaveLength(0)
    })

    it('replaces the title with the header slot, which gets collapsed and close', async () => {
      let received: AppBottomPanelSlotProps | undefined
      const wrapper = mountPanel(
        {},
        {
          header: (props: AppBottomPanelSlotProps) => {
            received = props
            return h('button', { class: 'pestana', onClick: props.close }, 'Pestaña')
          },
        },
      )
      expect(wrapper.find('h2').exists()).toBe(false)
      expect(received?.collapsed).toBe(false)
      await wrapper.find('.pestana').trigger('click')
      expect(wrapper.emitted('update:open')).toEqual([[false]])
    })

    it("covers the content with mode 'overlay'", () => {
      expect(mountPanel({ mode: 'overlay' }).classes()).toContain('gb-app-bottom-panel--overlay')
    })

    it('is inert when closed, keeping its content', () => {
      const wrapper = mountPanel({ open: false })
      expect(wrapper.attributes('inert')).toBeDefined()
      expect(wrapper.classes()).not.toContain('gb-app-bottom-panel--open')
      expect(wrapper.find('.tabla').exists()).toBe(true)
    })

    it('follows the active language', () => {
      const wrapper = mount(
        defineComponent({
          setup() {
            provideLocale('en')
            return () => h(GBAppBottomPanel, { open: true })
          },
        }),
      )
      expect(panelOf(wrapper).attributes('aria-label')).toBe('Bottom panel')
      expect(collapseButton(wrapper).attributes('aria-label')).toBe('Collapse bottom panel')
    })
  })

  describe('open and collapsed', () => {
    it('closes with its button and v-model:open', async () => {
      const { wrapper, open } = mountControlled()
      await wrapper.find('[aria-label="Cerrar panel inferior"]').trigger('click')
      expect(open.value).toBe(false)
      expect(panelOf(wrapper).attributes('inert')).toBeDefined()
    })

    it('collapses to its header and expands again, with v-model:collapsed', async () => {
      const { wrapper, collapsed } = mountControlled()
      await collapseButton(wrapper).trigger('click')
      expect(collapsed.value).toBe(true)
      expect(panelOf(wrapper).classes()).toContain('gb-app-bottom-panel--collapsed')
      expect(collapseButton(wrapper).attributes()).toMatchObject({
        'aria-expanded': 'false',
        'aria-label': 'Desplegar panel inferior',
      })
      expect(wrapper.find('.gb-app-bottom-panel__content').attributes('inert')).toBeDefined()
      await collapseButton(wrapper).trigger('click')
      expect(collapsed.value).toBe(false)
    })

    it('collapses without v-model, and the prop wins when given', async () => {
      const wrapper = mountPanel()
      await collapseButton(wrapper).trigger('click')
      expect(wrapper.emitted('update:collapsed')).toEqual([[true]])
      expect(wrapper.classes()).toContain('gb-app-bottom-panel--collapsed')
      await wrapper.setProps({ collapsed: false })
      expect(wrapper.classes()).not.toContain('gb-app-bottom-panel--collapsed')
    })

    it('opens expanded again after being closed while collapsed', async () => {
      const { wrapper, open, collapsed } = mountControlled()
      await collapseButton(wrapper).trigger('click')
      open.value = false
      await wrapper.vm.$nextTick()
      expect(collapsed.value).toBe(false)
    })

    it('closes on Escape with the focus inside, without reaching its parent', async () => {
      const wrapper = mountPanel()
      const reachedParent: string[] = []
      wrapper.element.parentElement!.addEventListener('keydown', (event: KeyboardEvent) => {
        reachedParent.push(event.key)
      })
      await wrapper.find('.tabla').trigger('keydown', { key: 'Escape' })
      await wrapper.find('.tabla').trigger('keydown', { key: 'Enter' })
      expect(wrapper.emitted('update:open')).toEqual([[false]])
      expect(reachedParent).toEqual(['Enter'])
    })
  })

  describe('height', () => {
    it('is 40% by default, with a 70% maximum; height and maxHeight change them', async () => {
      const wrapper = mountPanel()
      expect(wrapper.attributes('style')).toContain('--gb-app-bottom-height: 40%')
      expect(wrapper.attributes('style')).toContain('--gb-app-bottom-max: 70%')
      await wrapper.setProps({ height: 300, maxHeight: 500 })
      expect(wrapper.attributes('style')).toContain('--gb-app-bottom-height: 300px')
      expect(wrapper.attributes('style')).toContain('--gb-app-bottom-max: 500px')
    })

    it('has no handle unless resizable, nor while collapsed', async () => {
      const wrapper = mountPanel()
      expect(wrapper.find('[role="separator"]').exists()).toBe(false)
      await wrapper.setProps({ resizable: true })
      expect(wrapper.find('[role="separator"]').attributes()).toMatchObject({
        'aria-orientation': 'horizontal',
        'aria-label': 'Cambiar la altura del panel inferior',
        'aria-valuemin': '120',
        tabindex: '0',
      })
      await wrapper.setProps({ collapsed: true })
      expect(wrapper.find('[role="separator"]').exists()).toBe(false)
    })

    it('dragging the handle changes the height, between minHeight and maxHeight', async () => {
      const wrapper = mountPanel({ resizable: true })
      const resizer = wrapper.find('[role="separator"]')
      await resizer.trigger('pointerdown', { button: 0 })
      expect(wrapper.classes()).toContain('gb-app-bottom-panel--resizing')
      await resizer.trigger('pointermove', { clientY: 350 })
      await resizer.trigger('pointermove', { clientY: 550 })
      await resizer.trigger('pointermove', { clientY: 0 })
      await resizer.trigger('pointerup')
      // 600 − 350; the minimum (120); 70% of 600.
      expect(wrapper.emitted('update:height')).toEqual([[250], [120], [420]])
      expect(wrapper.classes()).not.toContain('gb-app-bottom-panel--resizing')
      expect(wrapper.attributes('style')).toContain('--gb-app-bottom-height: 420px')
    })

    it('arrows (more with Shift), End to the minimum; Home and double-click back to the default', async () => {
      const wrapper = mountPanel({ resizable: true, height: 300 })
      const resizer = wrapper.find('[role="separator"]')
      await resizer.trigger('keydown', { key: 'ArrowUp' })
      await resizer.trigger('keydown', { key: 'ArrowDown', shiftKey: true })
      await resizer.trigger('keydown', { key: 'End' })
      await resizer.trigger('keydown', { key: 'Home' })
      await wrapper.setProps({ height: 200 })
      await resizer.trigger('dblclick')
      expect(wrapper.emitted('update:height')).toEqual([
        [316],
        [252],
        [120],
        [undefined],
        [undefined],
      ])
      expect(wrapper.attributes('style')).toContain('--gb-app-bottom-height: 40%')
    })
  })
})
