import { describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, reactive } from 'vue'
import { useMobileSheet } from './useMobileSheet'

interface State {
  mobile: boolean
  activeSection: string | null
  bottomOpen: boolean
  /** El proyecto enlaza los `v-model`: los cierres pedidos se aplican. */
  bound: boolean
}

function setup(initial: Partial<State> = {}) {
  const state = reactive<State>({
    mobile: true,
    activeSection: null,
    bottomOpen: false,
    bound: true,
    ...initial,
  })
  const closeSection = vi.fn(() => {
    if (state.bound) state.activeSection = null
  })
  const closeBottom = vi.fn(() => {
    if (state.bound) state.bottomOpen = false
  })
  const scope = effectScope()
  const sheet = scope.run(() =>
    useMobileSheet({
      mobile: () => state.mobile,
      activeSection: () => state.activeSection,
      isSectionShown: () => state.activeSection !== null,
      bottomOpen: () => state.bottomOpen,
      closeSection,
      closeBottom,
    }),
  )!
  return { state, sheet, closeSection, closeBottom, scope }
}

describe('useMobileSheet', () => {
  describe('initial content', () => {
    it.each([
      [{}, null, false],
      [{ activeSection: 'capas' }, 'section', true],
      [{ bottomOpen: true }, 'bottom', true],
      [{ activeSection: 'capas', bottomOpen: true }, 'section', true],
    ] as const)('starts from %o with %s', (initial, content, isOpen) => {
      const { sheet } = setup(initial)
      expect(sheet.content.value).toBe(content)
      expect(sheet.isOpen.value).toBe(isOpen)
    })
  })

  describe('on mobile, the last one opened wins', () => {
    it('closes the section when the bottom panel opens', async () => {
      const { state, sheet, closeSection } = setup({ activeSection: 'capas' })
      state.bottomOpen = true
      await nextTick()
      expect(closeSection).toHaveBeenCalledOnce()
      expect(sheet.content.value).toBe('bottom')
      expect(sheet.isOpen.value).toBe(true)
    })

    it('closes the bottom panel when a section opens', async () => {
      const { state, sheet, closeBottom } = setup({ bottomOpen: true })
      state.activeSection = 'capas'
      await nextTick()
      expect(closeBottom).toHaveBeenCalledOnce()
      expect(sheet.content.value).toBe('section')
    })

    it('does not close the bottom panel when switching between sections', async () => {
      const { state, closeBottom } = setup({ activeSection: 'capas' })
      state.activeSection = 'avisos'
      await nextTick()
      expect(closeBottom).not.toHaveBeenCalled()
    })
  })

  describe('when both stay open', () => {
    it('shows the other one once the top one closes', async () => {
      const { state, sheet } = setup({ bound: false, activeSection: 'capas' })
      state.bottomOpen = true
      await nextTick()
      expect(sheet.content.value).toBe('bottom')

      state.bottomOpen = false
      await nextTick()
      expect(sheet.content.value).toBe('section')
      expect(sheet.isOpen.value).toBe(true)
    })

    it('keeps the content while the sheet closes', async () => {
      const { state, sheet } = setup({ bottomOpen: true })
      state.bottomOpen = false
      await nextTick()
      expect(sheet.content.value).toBe('bottom')
      expect(sheet.isOpen.value).toBe(false)
    })
  })

  describe('on desktop', () => {
    it('remembers the last one opened without closing the other', async () => {
      const { state, sheet, closeSection } = setup({ mobile: false, activeSection: 'capas' })
      state.bottomOpen = true
      await nextTick()
      expect(closeSection).not.toHaveBeenCalled()
      expect(sheet.content.value).toBe('bottom')
    })
  })

  describe('closeTop', () => {
    it('closes what the sheet shows', async () => {
      const { state, sheet, closeSection, closeBottom } = setup({ mobile: false })
      state.activeSection = 'capas'
      state.bottomOpen = true
      await nextTick()

      expect(sheet.closeTop()).toBe(true)
      expect(closeBottom).toHaveBeenCalledOnce()
      expect(closeSection).not.toHaveBeenCalled()
    })

    it('returns false when nothing is open', () => {
      const { sheet } = setup()
      expect(sheet.closeTop()).toBe(false)
    })
  })
})
