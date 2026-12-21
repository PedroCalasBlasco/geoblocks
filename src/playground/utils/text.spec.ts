import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, h, nextTick } from 'vue'
import { provideLocale, type LocaleContext } from '@/core/composables/useLocale'
import { localize, playgroundLanguage, usePlaygroundText } from './text'

const GREETING = { es: 'Hola', en: 'Hello' }

describe('playgroundLanguage', () => {
  it.each([
    ['es', 'es'],
    ['en', 'en'],
    ['en-US', 'en'],
    ['en-GB', 'en'],
    ['ca', 'es'],
    ['eu', 'es'],
  ])('reads %s texts in %s', (locale, expected) => {
    expect(playgroundLanguage(locale)).toBe(expected)
  })
})

describe('localize', () => {
  it('picks the text of the language', () => {
    expect(localize(GREETING, 'es')).toBe('Hola')
    expect(localize(GREETING, 'en')).toBe('Hello')
  })

  it('shows an untranslated text the same in both languages', () => {
    expect(localize('Leyenda', 'en')).toBe('Leyenda')
  })

  it('fills the {key} params of the chosen language', () => {
    const text = { es: 'Quitar la parada {n} de {label}', en: 'Remove {label} stop {n}' }
    expect(localize(text, 'es', { n: 2, label: 'Radio' })).toBe('Quitar la parada 2 de Radio')
    expect(localize(text, 'en', { n: 2, label: 'Radius' })).toBe('Remove Radius stop 2')
  })

  it('leaves a {key} without a value as it is', () => {
    expect(localize('Parada {n} de {total}', 'es', { n: 1 })).toBe('Parada 1 de {total}')
  })
})

describe('usePlaygroundText', () => {
  it('follows the provided locale and its changes', async () => {
    let context!: LocaleContext
    const Child = defineComponent({
      setup() {
        const { tx } = usePlaygroundText()
        return () => h('span', tx(GREETING))
      },
    })
    const wrapper = mount(
      defineComponent({
        setup() {
          context = provideLocale('es')
          return () => h(Child)
        },
      }),
    )
    expect(wrapper.text()).toBe('Hola')
    context.setLocale('en-US')
    await nextTick()
    expect(wrapper.text()).toBe('Hello')
  })
})
