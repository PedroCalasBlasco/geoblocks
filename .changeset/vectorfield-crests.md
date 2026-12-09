---
'@pedrocalasblasco/geoblocks': minor
---

Capa `'vectorfield'`: crestas de oleaje con `style.crests`, en lugar de partículas. Mar adentro las crestas van rectas según la dirección media; en la franja somera junto a `mask.coast` frenan, giran hacia la orilla, se juntan y rompen en espuma. Se pintan como textura, como líneas o las dos cosas (`mode`), con `color`, `height` y `period` (números o bandas), `spacing`, `speed`, `shallow` (metros), `foam` y `width`. Una capa pinta partículas o crestas, no las dos. Nuevos tipos `CrestsStyle` y `CrestsMode`. La leyenda de la capa usa el color y el grosor de las crestas.
