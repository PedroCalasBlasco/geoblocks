import { describe, expect, it } from 'vitest'
import { defineComponent, h, shallowRef, type ComputedRef } from 'vue'
import { mount } from '@vue/test-utils'
import { provideMaplibreWorker, useMaplibreWorker } from './useMaplibreWorker'

/** Monta un hijo que resuelve la URL del worker, bajo un padre que puede proveer una. */
function resolveIn(provided: string | null, explicit: () => string | undefined) {
  let resolved: ComputedRef<string | undefined> | undefined
  const Child = defineComponent({
    setup() {
      resolved = useMaplibreWorker(explicit)
      return () => null
    },
  })
  const Parent = defineComponent({
    setup() {
      if (provided) provideMaplibreWorker(provided)
      return () => h(Child)
    },
  })
  mount(Parent)
  if (!resolved) throw new Error('El hijo no se montó')
  return resolved
}

describe('useMaplibreWorker', () => {
  it('prefers the URL passed by prop', () => {
    expect(resolveIn('/provided.js', () => '/prop.js').value).toBe('/prop.js')
  })

  it('falls back to the provided URL', () => {
    expect(resolveIn('/provided.js', () => undefined).value).toBe('/provided.js')
  })

  it('treats an empty prop as not given', () => {
    expect(resolveIn('/provided.js', () => '').value).toBe('/provided.js')
    expect(resolveIn(null, () => '').value).toBeUndefined()
  })

  it('is undefined when nobody gives one, so MapLibre uses its own', () => {
    expect(resolveIn(null, () => undefined).value).toBeUndefined()
  })

  it('follows changes of the prop', () => {
    const prop = shallowRef<string | undefined>(undefined)
    const resolved = resolveIn('/provided.js', () => prop.value)
    expect(resolved.value).toBe('/provided.js')
    prop.value = '/prop.js'
    expect(resolved.value).toBe('/prop.js')
  })
})
