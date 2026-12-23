import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, h, nextTick, ref } from 'vue'
import { provideTheme } from '@/core/composables/useTheme'
import type { AppSection } from '@/layout/types/AppShellProps'
import GBAppShell from './GBAppShell.vue'

const sections: AppSection[] = [
  { id: 'capas', label: 'Capas', icon: 'M0 0' },
  { id: 'avisos', label: 'Avisos', icon: 'M0 0' },
  { id: 'oculta', label: 'Oculta', icon: 'M0 0', hidden: true },
  { id: 'mapasbase', label: 'Mapas base', icon: 'M0 0', position: 'bottom' },
]

/** Simula el ancho del layout (jsdom no mide): por debajo de 960 px, diseño móvil. */
function setWidth(width: number) {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(private callback: ResizeObserverCallback) {}
      observe() {
        this.callback([{ contentRect: { width } } as ResizeObserverEntry], this as never)
      }
      disconnect() {}
    },
  )
}

/** Shell con v-model de verdad (el padre devuelve lo que emite) y slots de prueba. */
function mountShell(initial: { activeSection?: string | null; detailOpen?: boolean } = {}) {
  const activeSection = ref<string | null>(initial.activeSection ?? null)
  const detailOpen = ref(initial.detailOpen ?? false)
  const wrapper = mount(
    defineComponent({
      setup: () => () =>
        h(
          GBAppShell,
          {
            sections,
            activeSection: activeSection.value,
            detailOpen: detailOpen.value,
            'onUpdate:activeSection': (value: string | null) => (activeSection.value = value),
            'onUpdate:detailOpen': (value: boolean) => (detailOpen.value = value),
          },
          {
            default: () => h('div', { class: 'mapa' }, 'Mapa'),
            brand: () => h('span', 'Marca'),
            search: () => h('input', { class: 'buscador' }),
            section: ({
              section,
              close,
              mobile,
            }: {
              section: AppSection
              close: () => void
              mobile: boolean
            }) =>
              h('div', { class: 'panel' }, [
                `${section.label}${mobile ? ' (móvil)' : ''}`,
                h('button', { class: 'cerrar', onClick: close }),
              ]),
            detail: () => h('p', { class: 'ficha' }, 'Ficha'),
          },
        ),
    }),
    { attachTo: document.body },
  )
  return { wrapper, activeSection, detailOpen }
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

describe('GBAppShell · escritorio', () => {
  it('muestra la barra, la barra de iconos (sin las ocultas) y el contenido principal', () => {
    const { wrapper } = mountShell()
    expect(wrapper.find('.gb-app-top-bar--top').text()).toContain('Marca')
    expect(wrapper.find('.buscador').exists()).toBe(true)
    expect(wrapper.findAll('.gb-app-rail__item').map((b) => b.attributes('aria-label'))).toEqual([
      'Capas',
      'Avisos',
      'Mapas base',
    ])
    expect(wrapper.find('.gb-app-shell__main .mapa').exists()).toBe(true)
    expect(wrapper.find('.gb-app-drawer').classes()).not.toContain('gb-app-drawer--open')
  })

  it('pulsar una sección abre su panel; pulsarla otra vez lo cierra', async () => {
    const { wrapper, activeSection } = mountShell()
    await wrapper.findAll('.gb-app-rail__item')[0]!.trigger('click')
    expect(activeSection.value).toBe('capas')
    expect(wrapper.find('.gb-app-drawer').classes()).toContain('gb-app-drawer--open')
    expect(wrapper.find('.panel').text()).toBe('Capas')
    expect(wrapper.findAll('.gb-app-rail__item')[0]!.attributes('aria-pressed')).toBe('true')

    await wrapper.findAll('.gb-app-rail__item')[0]!.trigger('click')
    expect(activeSection.value).toBeNull()
    expect(wrapper.find('.gb-app-drawer').classes()).not.toContain('gb-app-drawer--open')
    // El contenido se queda mientras el panel sale (no desaparece de golpe).
    expect(wrapper.find('.panel').exists()).toBe(true)
  })

  it('cambiar de sección cierra el panel y lo reabre con la nueva a los 280 ms', async () => {
    const { wrapper } = mountShell({ activeSection: 'capas' })
    await wrapper.findAll('.gb-app-rail__item')[1]!.trigger('click')
    const drawer = () => wrapper.find('.gb-app-drawer').classes()
    expect(drawer()).not.toContain('gb-app-drawer--open')
    expect(wrapper.find('.panel').text()).toBe('Capas')
    vi.advanceTimersByTime(279)
    await nextTick()
    expect(drawer()).not.toContain('gb-app-drawer--open')
    vi.advanceTimersByTime(1)
    await nextTick()
    expect(drawer()).toContain('gb-app-drawer--open')
    expect(wrapper.find('.panel').text()).toBe('Avisos')
  })

  it("el panel empuja el contenido por defecto; con drawerMode 'overlay' lo tapa", async () => {
    const pushed = mount(GBAppShell, { props: { sections } })
    expect(pushed.find('.gb-app-drawer').classes()).toContain('gb-app-drawer--push')
    const overlay = mount(GBAppShell, {
      props: { sections, drawerMode: 'overlay', activeSection: 'capas', detailOpen: true },
    })
    expect(overlay.find('.gb-app-drawer').classes()).toEqual(
      expect.arrayContaining(['gb-app-drawer--overlay', 'gb-app-drawer--open']),
    )
    // El detalle sigue empezando tras el panel, para no quedar debajo de él.
    expect(overlay.find('.gb-app-detail-panel').attributes('style')).toContain(
      '--gb-app-detail-offset: 376px',
    )
  })

  it('el detalle ocupa todo por defecto; detailWidth lo fija y el asa emite update:detailWidth', async () => {
    const plain = mount(GBAppShell, { props: { sections, detailOpen: true } })
    expect(plain.find('.gb-app-detail-panel').classes()).not.toContain('gb-app-detail-panel--sized')
    expect(plain.find('[role="separator"]').exists()).toBe(false)
    const sized = mount(GBAppShell, {
      props: { sections, detailOpen: true, detailWidth: 480, detailResizable: true },
    })
    expect(sized.find('.gb-app-detail-panel').attributes('style')).toContain(
      '--gb-app-detail-width: 480px',
    )
    await sized.find('[role="separator"]').trigger('keydown', { key: 'Home' })
    expect(sized.emitted('update:detailWidth')).toEqual([[undefined]])
  })

  it('el panel se cierra con el `close` del slot', async () => {
    const { wrapper, activeSection } = mountShell({ activeSection: 'capas' })
    await wrapper.find('.cerrar').trigger('click')
    expect(activeSection.value).toBeNull()
  })

  it('el detalle empieza tras los menús: con el panel abierto, tras los dos', async () => {
    const { wrapper } = mountShell({ detailOpen: true })
    const detail = () => wrapper.find('.gb-app-detail-panel')
    expect(detail().classes()).toContain('gb-app-detail-panel--open')
    expect(detail().attributes('style')).toContain('--gb-app-detail-offset: 56px')
    await wrapper.findAll('.gb-app-rail__item')[0]!.trigger('click')
    expect(detail().attributes('style')).toContain('--gb-app-detail-offset: 376px')
    // Abrir el panel no cierra el detalle.
    expect(detail().classes()).toContain('gb-app-detail-panel--open')
  })

  it('el detalle se cierra con su botón y los paneles cerrados son inertes', async () => {
    const { wrapper, detailOpen } = mountShell({ detailOpen: true })
    expect(wrapper.find('.gb-app-drawer__panel').attributes('inert')).toBeDefined()
    await wrapper.find('.gb-app-detail-panel__close').trigger('click')
    expect(detailOpen.value).toBe(false)
    expect(wrapper.find('.gb-app-detail-panel').attributes('inert')).toBeDefined()
  })

  it('Escape cierra primero el detalle y después el panel', async () => {
    const { wrapper, activeSection, detailOpen } = mountShell({
      activeSection: 'capas',
      detailOpen: true,
    })
    await wrapper.find('.gb-app-shell').trigger('keydown', { key: 'Escape' })
    expect(detailOpen.value).toBe(false)
    expect(activeSection.value).toBe('capas')
    await wrapper.find('.gb-app-shell').trigger('keydown', { key: 'Escape' })
    expect(activeSection.value).toBeNull()
  })
})

describe('GBAppShell · móvil', () => {
  beforeEach(() => setWidth(375))

  it('la barra va abajo, sin barra de iconos, y el buscador queda tras un botón', async () => {
    const { wrapper } = mountShell()
    await nextTick()
    expect(wrapper.find('.gb-app-shell').classes()).toContain('gb-app-shell--mobile')
    expect(wrapper.find('.gb-app-top-bar--bottom').exists()).toBe(true)
    expect(wrapper.find('.gb-app-rail').exists()).toBe(false)
    expect(wrapper.find('.buscador').exists()).toBe(false)
    await wrapper.find('[aria-label="Buscar"]').trigger('click')
    expect(wrapper.find('.gb-app-mobile-search .buscador').exists()).toBe(true)
  })

  it('el menú despliega las secciones; elegir una lo cierra y la abre desde abajo', async () => {
    const { wrapper, activeSection } = mountShell()
    await nextTick()
    const menuButton = wrapper.find('[aria-label="Menú"]')
    await menuButton.trigger('click')
    expect(menuButton.attributes('aria-expanded')).toBe('true')
    const items = wrapper.findAll('.gb-app-mobile-menu__item')
    expect(items.map((item) => item.text())).toEqual(['Capas', 'Avisos', 'Mapas base'])
    await items[0]!.trigger('click')
    expect(activeSection.value).toBe('capas')
    expect(wrapper.find('.gb-app-mobile-menu').classes()).not.toContain('gb-app-mobile-menu--open')
    expect(wrapper.find('.gb-app-bottom-sheet').classes()).toContain('gb-app-bottom-sheet--open')
    expect(wrapper.find('.panel').text()).toBe('Capas (móvil)')
  })

  it('el asa amplía y reduce el panel, y al cerrarlo vuelve a su tamaño', async () => {
    const { wrapper, activeSection } = mountShell({ activeSection: 'capas' })
    await nextTick()
    const handle = wrapper.find('.gb-app-bottom-sheet__handle')
    expect(handle.attributes('aria-label')).toBe('Ampliar panel')
    await handle.trigger('click')
    expect(wrapper.find('.gb-app-bottom-sheet').classes()).toContain(
      'gb-app-bottom-sheet--expanded',
    )
    expect(handle.attributes('aria-label')).toBe('Reducir panel')
    activeSection.value = null
    await nextTick()
    expect(wrapper.find('.gb-app-bottom-sheet').classes()).not.toContain(
      'gb-app-bottom-sheet--expanded',
    )
  })

  it('Escape cierra antes el menú; tocar fuera también', async () => {
    const { wrapper } = mountShell()
    await nextTick()
    await wrapper.find('[aria-label="Menú"]').trigger('click')
    await wrapper.find('.gb-app-shell').trigger('keydown', { key: 'Escape' })
    expect(wrapper.find('.gb-app-mobile-menu').classes()).not.toContain('gb-app-mobile-menu--open')
    await wrapper.find('[aria-label="Menú"]').trigger('click')
    await wrapper.find('.gb-app-mobile-menu__backdrop').trigger('click')
    expect(wrapper.find('.gb-app-mobile-menu').classes()).not.toContain('gb-app-mobile-menu--open')
  })

  it('el detalle ocupa toda la pantalla, siempre con su botón de cerrar', async () => {
    const { wrapper } = mountShell({ detailOpen: true })
    await nextTick()
    expect(wrapper.find('.gb-app-detail-panel').attributes('style')).toContain(
      '--gb-app-detail-offset: 0px',
    )
    expect(wrapper.find('.gb-app-detail-panel__close').exists()).toBe(true)
  })

  it('en móvil, el detalle ignora detailWidth y no tiene asa', async () => {
    const wrapper = mount(GBAppShell, {
      props: { sections, detailOpen: true, detailWidth: 480, detailResizable: true },
    })
    await nextTick()
    expect(wrapper.find('.gb-app-detail-panel').classes()).not.toContain(
      'gb-app-detail-panel--sized',
    )
    expect(wrapper.find('[role="separator"]').exists()).toBe(false)
  })
})

describe('GBAppShell · bottom panel', () => {
  afterEach(() => vi.restoreAllMocks())

  /** jsdom does not measure: every element measures 1200 × 600 px, so the handles have room. */
  function stubElementSize() {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1200)
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(600)
  }

  /** Shell with a real `v-model:bottom-open` and the `bottom` slot. */
  function mountWithBottom(props: Record<string, unknown> = {}) {
    const bottomOpen = ref(true)
    const detailOpen = ref(Boolean(props.detailOpen))
    const wrapper = mount(
      defineComponent({
        setup: () => () =>
          h(
            GBAppShell,
            {
              sections,
              ...props,
              bottomOpen: bottomOpen.value,
              detailOpen: detailOpen.value,
              'onUpdate:bottomOpen': (value: boolean) => (bottomOpen.value = value),
              'onUpdate:detailOpen': (value: boolean) => (detailOpen.value = value),
            },
            {
              default: () => h('div', { class: 'mapa' }, 'Mapa'),
              bottom: ({ collapsed }: { collapsed: boolean }) =>
                h('p', { class: 'tabla' }, collapsed ? 'Plegada' : 'Tabla'),
            },
          ),
      }),
      { attachTo: document.body },
    )
    const panel = () => wrapper.find('.gb-app-bottom-panel')
    return { wrapper, panel, bottomOpen, detailOpen }
  }

  it('is closed and inert by default, below the main content', () => {
    const wrapper = mount(GBAppShell, {
      props: { sections },
      slots: { default: () => 'Mapa', bottom: () => h('p', { class: 'tabla' }, 'Tabla') },
    })
    const center = wrapper.find('.gb-app-shell__center')
    expect(center.find('main').exists()).toBe(true)
    const panel = center.find('.gb-app-bottom-panel')
    expect(panel.attributes('inert')).toBeDefined()
    expect(panel.find('.tabla').exists()).toBe(true)
  })

  it('opens with bottomOpen and closes through v-model:bottom-open', async () => {
    const { wrapper, panel, bottomOpen } = mountWithBottom({ bottomLabel: 'Estaciones' })
    expect(panel().classes()).toContain('gb-app-bottom-panel--open')
    expect(panel().attributes('aria-label')).toBe('Estaciones')
    await wrapper.find('[aria-label="Cerrar panel inferior"]').trigger('click')
    expect(bottomOpen.value).toBe(false)
    expect(panel().attributes('inert')).toBeDefined()
  })

  it('passes mode, height limits and resizing to the panel', () => {
    const { panel } = mountWithBottom({
      bottomMode: 'overlay',
      bottomHeight: 300,
      bottomMaxHeight: 500,
      bottomResizable: true,
      bottomMinHeight: 160,
    })
    expect(panel().classes()).toContain('gb-app-bottom-panel--overlay')
    expect(panel().attributes('style')).toContain('--gb-app-bottom-height: 300px')
    expect(panel().attributes('style')).toContain('--gb-app-bottom-max: 500px')
    expect(panel().find('[role="separator"]').attributes('aria-valuemin')).toBe('160')
  })

  it('emits update:bottomCollapsed and update:bottomHeight, and the slots get collapsed', async () => {
    stubElementSize()
    const { wrapper, panel } = mountWithBottom({ bottomResizable: true })
    const shell = wrapper.findComponent(GBAppShell)
    await panel().find('[role="separator"]').trigger('keydown', { key: 'End' })
    expect(shell.emitted('update:bottomHeight')).toEqual([[120]])
    await panel().find('[aria-expanded]').trigger('click')
    expect(shell.emitted('update:bottomCollapsed')).toEqual([[true]])
    expect(panel().find('.tabla').text()).toBe('Plegada')
  })

  it('uses the bottom-header slot in place of the title', () => {
    const wrapper = mount(GBAppShell, {
      props: { sections, bottomOpen: true },
      slots: { 'bottom-header': () => h('span', { class: 'pestanas' }, 'Pestañas') },
    })
    expect(wrapper.find('.gb-app-bottom-panel .pestanas').exists()).toBe(true)
    expect(wrapper.find('.gb-app-bottom-panel h2').exists()).toBe(false)
  })

  it('stops at a detail with a fixed width, following its handle without v-model', async () => {
    stubElementSize()
    const { wrapper } = mountWithBottom({
      detailOpen: true,
      detailWidth: 480,
      detailResizable: true,
    })
    const center = () => wrapper.find('.gb-app-shell__center')
    expect(center().attributes('style')).toContain('--gb-app-bottom-right: 480px')
    await wrapper.find('.gb-app-detail-panel [role="separator"]').trigger('keydown', {
      key: 'End',
    })
    expect(center().attributes('style')).toContain('--gb-app-bottom-right: 320px')
  })

  it("with bottomSpan 'full', shortens the detail above the panel", async () => {
    const { wrapper, panel, bottomOpen } = mountWithBottom({
      bottomSpan: 'full',
      detailOpen: true,
      detailWidth: 480,
    })
    const body = () => wrapper.find('.gb-app-shell__body')
    expect(wrapper.find('.gb-app-shell__center').attributes('style')).toContain(
      '--gb-app-bottom-right: 0px',
    )
    expect(body().attributes('style')).toContain('--gb-app-detail-bottom: min(40%, 70%)')
    await panel().find('[aria-expanded]').trigger('click')
    expect(body().attributes('style')).toContain(
      '--gb-app-detail-bottom: var(--gb-app-bottom-header-height, 48px)',
    )
    bottomOpen.value = false
    await nextTick()
    expect(body().attributes('style')).toContain('--gb-app-detail-bottom: 0px')
  })

  it('Escape with the focus in the panel closes it, not the detail', async () => {
    const { wrapper, bottomOpen, detailOpen } = mountWithBottom({ detailOpen: true })
    await wrapper.find('.tabla').trigger('keydown', { key: 'Escape' })
    expect(bottomOpen.value).toBe(false)
    expect(detailOpen.value).toBe(true)
  })
})

describe('GBAppShell · bottom panel on mobile', () => {
  beforeEach(() => setWidth(375))

  /** Shell on mobile with real `v-model`s for the section and the bottom panel. */
  function mountMobile(
    initial: { activeSection?: string | null; bottomOpen?: boolean } = {},
    props: Record<string, unknown> = {},
    slots: Record<string, unknown> = {},
  ) {
    const activeSection = ref<string | null>(initial.activeSection ?? null)
    const bottomOpen = ref(initial.bottomOpen ?? false)
    const wrapper = mount(
      defineComponent({
        setup: () => () =>
          h(
            GBAppShell,
            {
              sections,
              ...props,
              activeSection: activeSection.value,
              bottomOpen: bottomOpen.value,
              'onUpdate:activeSection': (value: string | null) => (activeSection.value = value),
              'onUpdate:bottomOpen': (value: boolean) => (bottomOpen.value = value),
            },
            {
              default: () => h('div', { class: 'mapa' }, 'Mapa'),
              section: ({ section }: { section: AppSection }) =>
                h('div', { class: 'panel' }, section.label),
              bottom: ({ collapsed }: { collapsed: boolean }) =>
                h('p', { class: 'tabla' }, collapsed ? 'Plegada' : 'Tabla'),
              ...slots,
            },
          ),
      }),
      { attachTo: document.body },
    )
    const sheet = () => wrapper.find('.gb-app-bottom-sheet')
    return { wrapper, activeSection, bottomOpen, sheet }
  }

  it('rises in the shared sheet with its title and close button, never collapsed', async () => {
    const { wrapper, sheet } = mountMobile({ bottomOpen: true })
    await nextTick()
    expect(wrapper.find('.gb-app-bottom-panel').exists()).toBe(false)
    expect(sheet().classes()).toContain('gb-app-bottom-sheet--open')
    expect(sheet().attributes('aria-label')).toBe('Panel inferior')
    expect(sheet().find('h2').text()).toBe('Panel inferior')
    expect(sheet().find('.tabla').text()).toBe('Tabla')
    expect(sheet().find('.panel').exists()).toBe(false)
  })

  it('closes from its close button', async () => {
    const { wrapper, bottomOpen, sheet } = mountMobile({ bottomOpen: true })
    await nextTick()
    await wrapper.find('[aria-label="Cerrar panel inferior"]').trigger('click')
    expect(bottomOpen.value).toBe(false)
    expect(sheet().classes()).not.toContain('gb-app-bottom-sheet--open')
    // El contenido se queda mientras el panel sale.
    expect(sheet().find('.tabla').exists()).toBe(true)
  })

  it('opening the bottom panel closes the section, and the other way round', async () => {
    const { activeSection, bottomOpen, sheet } = mountMobile({ activeSection: 'capas' })
    await nextTick()
    expect(sheet().find('.panel').text()).toBe('Capas')

    bottomOpen.value = true
    await nextTick()
    await nextTick()
    expect(activeSection.value).toBeNull()
    expect(sheet().find('.tabla').exists()).toBe(true)

    activeSection.value = 'avisos'
    await nextTick()
    await nextTick()
    expect(bottomOpen.value).toBe(false)
    expect(sheet().find('.panel').text()).toBe('Avisos')
  })

  it('Escape closes the panel the sheet shows', async () => {
    const { wrapper, activeSection, bottomOpen } = mountMobile({ bottomOpen: true })
    await nextTick()
    await wrapper.find('.gb-app-shell').trigger('keydown', { key: 'Escape' })
    expect(bottomOpen.value).toBe(false)
    expect(activeSection.value).toBeNull()
  })

  it('uses bottomLabel and can hide the close button', async () => {
    const { wrapper, sheet } = mountMobile(
      { bottomOpen: true },
      { bottomLabel: 'Estaciones', bottomCloseButton: false },
    )
    await nextTick()
    expect(sheet().attributes('aria-label')).toBe('Estaciones')
    expect(sheet().find('h2').text()).toBe('Estaciones')
    expect(wrapper.find('[aria-label="Cerrar panel inferior"]').exists()).toBe(false)
  })

  it('renders the bottom-header slot, whose close closes the panel', async () => {
    const { wrapper, bottomOpen } = mountMobile(
      { bottomOpen: true },
      {},
      {
        'bottom-header': ({ close }: { close: () => void }) =>
          h('button', { class: 'pestanas', onClick: close }, 'Pestañas'),
      },
    )
    await nextTick()
    expect(wrapper.find('.gb-app-bottom-sheet h2').exists()).toBe(false)
    await wrapper.find('.pestanas').trigger('click')
    expect(bottomOpen.value).toBe(false)
  })
})

describe('GBAppShell · tema', () => {
  it('sin tema no fuerza ninguno; hereda provideTheme y la prop manda', () => {
    expect(mountShell().wrapper.find('.gb-app-shell').classes()).not.toContain('gb-dark')
    const inherited = mount(
      defineComponent({
        setup() {
          provideTheme('dark')
          return () => h(GBAppShell, { sections })
        },
      }),
    )
    expect(inherited.find('.gb-app-shell').classes()).toContain('gb-dark')
    expect(mount(GBAppShell, { props: { sections, theme: 'light' } }).classes()).toContain(
      'gb-light',
    )
  })
})
