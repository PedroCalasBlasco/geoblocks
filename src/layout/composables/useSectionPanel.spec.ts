import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'
import { useSectionPanel } from './useSectionPanel'

const SWITCH_DELAY = 280

function setup(initial: string | null = null) {
  const activeSection = ref<string | null>(initial)
  const scope = effectScope()
  const panel = scope.run(() =>
    useSectionPanel({ activeSection: () => activeSection.value, switchDelay: () => SWITCH_DELAY }),
  )!
  return { activeSection, scope, ...panel }
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('useSectionPanel', () => {
  it('starts open on the initial section, or closed without one', () => {
    expect(setup('capas').isPanelOpen.value).toBe(true)
    expect(setup('capas').shownSection.value).toBe('capas')
    expect(setup().isPanelOpen.value).toBe(false)
  })

  it('opens the panel at once when a section is chosen', async () => {
    const { activeSection, shownSection, isPanelOpen } = setup()
    activeSection.value = 'capas'
    await nextTick()
    expect(isPanelOpen.value).toBe(true)
    expect(shownSection.value).toBe('capas')
  })

  it('keeps the content while the panel closes', async () => {
    const { activeSection, shownSection, isPanelOpen } = setup('capas')
    activeSection.value = null
    await nextTick()
    expect(isPanelOpen.value).toBe(false)
    expect(shownSection.value).toBe('capas')
  })

  it('closes and reopens with the new section after the switch delay', async () => {
    const { activeSection, shownSection, isPanelOpen } = setup('capas')
    activeSection.value = 'avisos'
    await nextTick()
    expect(isPanelOpen.value).toBe(false)
    expect(shownSection.value).toBe('capas')
    vi.advanceTimersByTime(SWITCH_DELAY)
    expect(isPanelOpen.value).toBe(true)
    expect(shownSection.value).toBe('avisos')
  })

  it('cancels a pending switch if the section is closed first', async () => {
    const { activeSection, isPanelOpen } = setup('capas')
    activeSection.value = 'avisos'
    await nextTick()
    activeSection.value = null
    await nextTick()
    vi.advanceTimersByTime(SWITCH_DELAY)
    expect(isPanelOpen.value).toBe(false)
  })

  it('cancels a pending switch when its scope is disposed', async () => {
    const { activeSection, isPanelOpen, scope } = setup('capas')
    activeSection.value = 'avisos'
    await nextTick()
    scope.stop()
    vi.advanceTimersByTime(SWITCH_DELAY)
    expect(isPanelOpen.value).toBe(false)
  })
})
