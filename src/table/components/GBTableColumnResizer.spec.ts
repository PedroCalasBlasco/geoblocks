import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import GBTableColumnResizer from './GBTableColumnResizer.vue'

function mountResizer(props: Partial<{ label: string; width: number; minWidth: number }> = {}) {
  return mount(GBTableColumnResizer, {
    props: { label: 'Caudal', width: 120, minWidth: 64, ...props },
    attachTo: document.body,
  })
}

function lastWidth(wrapper: ReturnType<typeof mountResizer>) {
  return wrapper.emitted('resize')?.at(-1)?.[0]
}

describe('GBTableColumnResizer', () => {
  it('is a focusable vertical separator named after its column, with its width', () => {
    expect(mountResizer().attributes()).toMatchObject({
      role: 'separator',
      'aria-orientation': 'vertical',
      tabindex: '0',
      'aria-label': 'Ancho de Caudal',
      'aria-valuenow': '120',
      'aria-valuemin': '64',
    })
  })

  describe('keyboard', () => {
    it.each([
      ['ArrowRight', false, 136],
      ['ArrowLeft', false, 104],
      ['ArrowRight', true, 184],
      ['Home', false, 64],
    ])('%s (Shift: %s) resizes to %d', async (key, shiftKey, width) => {
      const wrapper = mountResizer()
      await wrapper.trigger('keydown', { key, shiftKey })
      expect(lastWidth(wrapper)).toBe(width)
    })

    it('does not go below the minimum', async () => {
      const wrapper = mountResizer({ width: 70 })
      await wrapper.trigger('keydown', { key: 'ArrowLeft', shiftKey: true })
      expect(lastWidth(wrapper)).toBe(64)
    })

    it('keeps its arrows from reaching the grid', async () => {
      const wrapper = mountResizer()
      let reached = 0
      document.body.addEventListener('keydown', () => reached++)
      await wrapper.trigger('keydown', { key: 'ArrowRight' })
      expect(reached).toBe(0)
      await wrapper.trigger('keydown', { key: 'ArrowDown' })
      expect(reached).toBe(1)
      expect(wrapper.emitted('resize')).toHaveLength(1)
    })
  })

  describe('pointer', () => {
    it('resizes while dragging, and stops when released', async () => {
      const wrapper = mountResizer()
      await wrapper.trigger('pointerdown', { button: 0, clientX: 100, pointerId: 1 })
      expect(wrapper.classes()).toContain('gb-table-column-resizer--dragging')
      await wrapper.trigger('pointermove', { clientX: 150, pointerId: 1 })
      expect(lastWidth(wrapper)).toBe(170)
      await wrapper.trigger('pointermove', { clientX: 0, pointerId: 1 })
      expect(lastWidth(wrapper)).toBe(64)
      await wrapper.trigger('pointerup', { pointerId: 1 })
      await wrapper.trigger('pointermove', { clientX: 300, pointerId: 1 })
      expect(wrapper.emitted('resize')).toHaveLength(2)
    })

    it('ignores other buttons and moves without a press', async () => {
      const wrapper = mountResizer()
      await wrapper.trigger('pointerdown', { button: 2, clientX: 100 })
      await wrapper.trigger('pointermove', { clientX: 150 })
      expect(wrapper.emitted('resize')).toBeUndefined()
    })

    it('goes back to the automatic width on double click', async () => {
      const wrapper = mountResizer()
      await wrapper.trigger('dblclick')
      expect(wrapper.emitted('resize')).toEqual([[null]])
    })
  })
})
