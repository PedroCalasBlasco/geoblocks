---
'@pedrocalasblasco/geoblocks': minor
---

Plurales en los textos con `Intl.PluralRules`, sin vue-i18n. Un mensaje puede ser un texto o un objeto con una forma por categoría plural (`{ one, few, other... }`, `other` siempre), y `t()` elige la del idioma activo cuando recibe `count`, que además sale formateado ("12.500 resultados"). Un texto fijo sigue valiendo en cualquier clave, así que los idiomas que ya define el proyecto (ca, eu, gl...) funcionan igual.

- Pasan a plural `search.results` (antes "1 resultados" según el idioma), `search.minChars`, `forms.moreSelected` y la clave nueva `detail.exceedance`.
- `search.oneResult`, `detail.exceedanceOne` y `detail.exceedanceMany` ya no se usan: quedan como obsoletas y se quitarán en la 2.0. Si las traducías, traduce `search.results` y `detail.exceedance` con sus formas plurales.
- Nuevo `createTranslator(messages, intl)`: la misma `t` sin Vue, para usar los textos de la librería fuera de un componente. Nuevos tipos `Message`, `PluralMessage`, `MessageParams` y `Translate`.
- El tipo `Messages` admite ahora `string | PluralMessage` en cada clave: si tu código leía sus valores como `string`, acota el tipo o usa `createTranslator`.
